"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Copy,
  HelpCircle,
  Info,
  Play,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import PageShell from "@/components/PageShell";
import { HistoryForecastChart } from "@/components/Charts";
import {
  ApiError,
  mlApi,
  PredictionFeatures,
  PredictionResponse,
  SampleWindowResponse,
} from "@/lib/api";

type Mode = "replay" | "manual" | "history";

interface ForecastLogEntry {
  id: number;
  mode: string;
  contextLabel: string;
  currentKw: number;
  prediction: PredictionResponse;
  actualKw?: number | null;
  endpointUsed: string;
  requestPayload: Record<string, unknown>;
}

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const JS_WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function formatClockTime(hour: number, minute = 0): string {
  const h = ((hour % 24) + 24) % 24;
  const period = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(minute).padStart(2, "0")} ${period}`;
}

function formatHumanDateTime(iso: string, addHours = 0): {
  day: string;
  date: string;
  time: string;
  full: string;
} {
  const [datePart, timePart = "00:00"] = iso.split("T");
  const [yStr, mStr, dStr] = datePart.split("-");
  const [hStr, minStr = "00"] = timePart.split(":");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const h = Number(hStr);
  const min = Number(minStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d) || !Number.isFinite(h)) {
    return { day: "", date: iso, time: "", full: iso.replace("T", " ") };
  }
  const dt = new Date(y, m - 1, d, h + addHours, min);
  const day = JS_WEEKDAYS[dt.getDay()] ?? "";
  const date = `${MONTH_SHORT[dt.getMonth()] ?? mStr} ${dt.getDate()}, ${dt.getFullYear()}`;
  const time = formatClockTime(dt.getHours(), dt.getMinutes());
  return { day, date, time, full: `${day}, ${date} · ${time}` };
}

const FEATURE_GUIDE: Record<string, { simple: string; weightPct: string }> = {
  lag_1: { simple: "Electricity used in the current hour", weightPct: "61.1%" },
  hour: { simple: "Time of day (morning / evening routine)", weightPct: "8.2%" },
  lag_24: { simple: "Same hour usage yesterday", weightPct: "7.8%" },
  rolling_mean_24h: { simple: "Average usage over the last 24 hours", weightPct: "5.9%" },
  lag_2: { simple: "Usage 1 hour before current", weightPct: "5.4%" },
  lag_3: { simple: "Usage 2 hours before current", weightPct: "4.7%" },
  rolling_mean_3h: { simple: "Short 3-hour trend average", weightPct: "4.1%" },
  day_of_week: { simple: "Weekday vs weekend pattern (0=Mon..6=Sun)", weightPct: "2.7%" },
};

const QUICK_SCENARIOS: Array<{
  id: string;
  label: string;
  hint: string;
  features: PredictionFeatures;
}> = [
  {
    id: "quiet",
    label: "Quiet Night",
    hint: "Sleeping · ~0.4 kW",
    features: {
      lag_1: 0.42,
      lag_2: 0.48,
      lag_3: 0.56,
      lag_24: 0.44,
      rolling_mean_3h: 0.49,
      rolling_mean_24h: 0.85,
      hour: 2,
      day_of_week: 2,
    },
  },
  {
    id: "normal",
    label: "Normal Day",
    hint: "Everyday · ~1.1 kW",
    features: {
      lag_1: 1.15,
      lag_2: 1.08,
      lag_3: 1.02,
      lag_24: 1.18,
      rolling_mean_3h: 1.08,
      rolling_mean_24h: 1.12,
      hour: 15,
      day_of_week: 3,
    },
  },
  {
    id: "busy",
    label: "Busy Evening",
    hint: "Cooking · ~2.2 kW",
    features: {
      lag_1: 2.25,
      lag_2: 1.85,
      lag_3: 1.42,
      lag_24: 2.1,
      rolling_mean_3h: 1.84,
      rolling_mean_24h: 1.38,
      hour: 19,
      day_of_week: 4,
    },
  },
];

const PRESET_HISTORIES: Record<string, { label: string; timestamp: string; values: number[] }> = {
  evening: {
    label: "Evening Cooking",
    timestamp: "2010-11-26T18:00:00",
    values: [
      1.15, 0.92, 0.78, 0.64, 0.58, 0.55, 0.62, 0.89, 1.34, 1.48, 1.41, 1.29,
      1.38, 1.22, 1.11, 1.05, 1.18, 1.27, 1.35, 1.42, 1.28, 1.05, 1.1, 1.25,
    ],
  },
  overnight: {
    label: "Quiet Night",
    timestamp: "2010-11-26T02:00:00",
    values: [
      0.52, 0.48, 0.44, 0.41, 0.39, 0.38, 0.42, 0.56, 0.72, 0.85, 0.81, 0.74,
      0.77, 0.79, 0.84, 0.92, 1.15, 1.45, 1.62, 1.54, 1.28, 0.85, 0.58, 0.45,
    ],
  },
  weekendPeak: {
    label: "Weekend Peak",
    timestamp: "2010-11-27T12:00:00",
    values: [
      0.62, 0.55, 0.51, 0.48, 0.49, 0.52, 0.68, 0.95, 1.42, 1.88, 2.15, 2.34,
      2.18, 1.95, 1.72, 1.64, 1.85, 2.02, 2.12, 1.78, 1.65, 1.89, 2.21, 2.48,
    ],
  },
};

const LOAD_META: Record<
  PredictionResponse["load_level"],
  { badge: string; pill: string; headline: string; advice: string }
> = {
  low: {
    badge: "Quiet Usage",
    pill: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
    headline: "Light background electricity only",
    advice: "Mainly fridge, router, and standby devices. Ideal time to run dishwasher or laundry.",
  },
  moderate: {
    badge: "Normal Usage",
    pill: "bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30",
    headline: "Everyday home routine",
    advice: "Typical lights, screens, and steady home appliances within comfortable normal demand.",
  },
  high: {
    badge: "Busy Hour",
    pill: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
    headline: "Active appliances running",
    advice: "Cooking, kettle, or laundry likely running. Try not to start extra heaters at once.",
  },
  peak: {
    badge: "Peak Load",
    pill: "bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/40",
    headline: "Heavy multi-appliance hour",
    advice: "High combined power expected. Delaying dryer or water heater by an hour can help balance load.",
  },
};

function formatHourOption(h: number): string {
  const hh = String(h).padStart(2, "0");
  const period = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:00 (${h12} ${period})`;
}

export default function PredictionStudioPage() {
  const [mode, setMode] = useState<Mode>("replay");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResponse | null>(null);

  // Tab 1: Real Past Hours
  const [split, setSplit] = useState<"test" | "validation">("test");
  const [sampleIndex, setSampleIndex] = useState(0);
  const [sampleWindow, setSampleWindow] = useState<SampleWindowResponse | null>(null);

  // Tab 2: Quick Sliders
  const [manual, setManual] = useState<PredictionFeatures>(QUICK_SCENARIOS[1].features);

  // Tab 3: Paste 24h Readings
  const [histTimestamp, setHistTimestamp] = useState(PRESET_HISTORIES.evening.timestamp);
  const [histValuesText, setHistValuesText] = useState(
    PRESET_HISTORIES.evening.values.map((v) => v.toFixed(2)).join(", ")
  );

  // History, Technical Drawer & Popups
  const [historyLog, setHistoryLog] = useState<ForecastLogEntry[]>([]);
  const [activeLogEntry, setActiveLogEntry] = useState<ForecastLogEntry | null>(null);
  const [showTechnical, setShowTechnical] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 2600);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExplainOpen(false);
        setApiModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const pushLog = (entry: Omit<ForecastLogEntry, "id">) => {
    const fullEntry: ForecastLogEntry = { ...entry, id: Date.now() + Math.random() };
    setActiveLogEntry(fullEntry);
    setHistoryLog((prev) => [fullEntry, ...prev].slice(0, 6));
  };

  const loadSampleAndPredict = useCallback(
    async (targetSplit: "test" | "validation", idx: number) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const win = await mlApi.getSampleWindow(targetSplit, idx);
        setSampleWindow(win);
        const pred = await mlApi.predict(win.features);
        setResult(pred);
        pushLog({
          mode: "Real Past Hour",
          contextLabel: formatHumanDateTime(win.target_timestamp).full,
          currentKw: win.features.lag_1,
          prediction: pred,
          actualKw: win.actual_next_hour_kw,
          endpointUsed: "POST /predict",
          requestPayload: win.features as unknown as Record<string, unknown>,
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 503) {
          setErrorMsg("Prediction service unavailable right now (model not loaded).");
        } else if (err instanceof Error) {
          setErrorMsg(err.message);
        } else {
          setErrorMsg("Unable to fetch sample or forecast.");
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (mode !== "replay") return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadSampleAndPredict(split, sampleIndex);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, split, sampleIndex, loadSampleAndPredict]);

  const runManualPrediction = async (featuresToRun: PredictionFeatures, label?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const pred = await mlApi.predict(featuresToRun);
      setResult(pred);
      setSampleWindow(null);
      pushLog({
        mode: label ?? "Custom Sliders",
        contextLabel: `${DAY_NAMES[
          featuresToRun.hour === 23 ? (featuresToRun.day_of_week + 1) % 7 : featuresToRun.day_of_week
        ]?.slice(0, 3) ?? "Day"} · ${formatClockTime((featuresToRun.hour + 1) % 24)}`,
        currentKw: featuresToRun.lag_1,
        prediction: pred,
        actualKw: null,
        endpointUsed: "POST /predict",
        requestPayload: featuresToRun as unknown as Record<string, unknown>,
      });
      showToast(`Forecast: ${pred.prediction_kw.toFixed(2)} kW (${LOAD_META[pred.load_level].badge})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleManualChange = (key: keyof PredictionFeatures, val: number) => {
    setManual((prev) => {
      const next = { ...prev, [key]: val };
      if (key === "lag_1" || key === "lag_2" || key === "lag_3") {
        next.rolling_mean_3h = Number(
          (((next.lag_1 || 0) + (next.lag_2 || 0) + (next.lag_3 || 0)) / 3).toFixed(4)
        );
      }
      return next;
    });
  };

  const parsedHistValues = histValuesText
    .split(/[\s,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 0);

  const runHistoryPrediction = async (ts: string, values: number[], presetName?: string) => {
    if (values.length < 24) {
      setErrorMsg(`Please enter 24 numbers (currently ${values.length}).`);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const pred = await mlApi.predictFromHistory(ts, values);
      setResult(pred);
      setSampleWindow(null);
      pushLog({
        mode: presetName ? `24h · ${presetName}` : "24h Readings",
        contextLabel: pred.target_timestamp
          ? formatHumanDateTime(pred.target_timestamp).full
          : formatHumanDateTime(ts, 1).full,
        currentKw: pred.persistence_baseline_kw,
        prediction: pred,
        actualKw: null,
        endpointUsed: "POST /predict/from-history",
        requestPayload: {
          observation_timestamp: ts,
          hourly_power_kw: values,
        },
      });
      showToast(`Forecast: ${pred.prediction_kw.toFixed(2)} kW (${LOAD_META[pred.load_level].badge})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  const chartHistory =
    mode === "replay" && sampleWindow
      ? sampleWindow.history_24h.map((pt) => ({
          label: pt.timestamp.slice(11, 16),
          value: pt.global_active_power_kw,
        }))
      : mode === "history"
      ? parsedHistValues.slice(-24).map((v, i) => ({ label: `-${23 - i}h`, value: v }))
      : [
          { label: "Yesterday", value: manual.lag_24 },
          { label: "24h avg", value: manual.rolling_mean_24h },
          { label: "2h ago", value: manual.lag_3 },
          { label: "1h ago", value: manual.lag_2 },
          { label: "Now", value: manual.lag_1 },
        ];

  const activeFeatures = result?.input_features ?? null;
  const loadInfo = result ? LOAD_META[result.load_level] : null;
  const maxIdx = (sampleWindow?.total_in_split ?? 5185) - 1;

  // Clear human-readable Reading Time & Forecast Target Time regardless of mode
  const timeContext = (() => {
    if (result?.observation_timestamp && result?.target_timestamp) {
      const from = formatHumanDateTime(result.observation_timestamp);
      const to = formatHumanDateTime(result.target_timestamp);
      return {
        fromLabel: from.full,
        toLabel: to.full,
        dayUsed: to.day,
        hourUsed: to.time,
        dateLabel: to.date,
      };
    }
    if (mode === "history") {
      const from = formatHumanDateTime(histTimestamp);
      const to = formatHumanDateTime(histTimestamp, 1);
      return {
        fromLabel: from.full,
        toLabel: to.full,
        dayUsed: to.day,
        hourUsed: to.time,
        dateLabel: to.date,
      };
    }
    const featHour = activeFeatures?.hour ?? manual.hour;
    const featDayIdx = activeFeatures?.day_of_week ?? manual.day_of_week;
    const targetHour = (featHour + 1) % 24;
    const targetDayIdx = featHour === 23 ? (featDayIdx + 1) % 7 : featDayIdx;
    const fromDay = DAY_NAMES[featDayIdx] ?? "Weekday";
    const toDay = DAY_NAMES[targetDayIdx] ?? "Weekday";
    const fromTime = formatClockTime(featHour);
    const toTime = formatClockTime(targetHour);
    return {
      fromLabel: `${fromDay} · ${fromTime}`,
      toLabel: `${toDay} · ${toTime}`,
      dayUsed: toDay,
      hourUsed: toTime,
      dateLabel: "Custom test schedule",
    };
  })();

  const histFromHuman = formatHumanDateTime(histTimestamp);
  const histToHuman = formatHumanDateTime(histTimestamp, 1);
  const replayFromHuman = sampleWindow
    ? formatHumanDateTime(sampleWindow.observation_timestamp)
    : null;
  const replayToHuman = sampleWindow
    ? formatHumanDateTime(sampleWindow.target_timestamp)
    : null;

  const comparisonBars = result
    ? [
        {
          label: "AI Next-Hour Forecast",
          value: result.prediction_kw,
          color: "bg-emerald-500",
        },
        ...(mode === "replay" && sampleWindow
          ? [
              {
                label: "What Actually Happened",
                value: sampleWindow.actual_next_hour_kw,
                color: "bg-slate-900 dark:bg-white",
              },
            ]
          : []),
        {
          label: "Current Hour Usage",
          value: result.persistence_baseline_kw,
          color: "bg-amber-500",
        },
        {
          label: "Same Time Yesterday",
          value: activeFeatures?.lag_24 ?? result.persistence_baseline_kw,
          color: "bg-sky-500",
        },
        {
          label: "Last 24-Hour Average",
          value: activeFeatures?.rolling_mean_24h ?? result.persistence_baseline_kw,
          color: "bg-slate-400 dark:bg-white/40",
        },
      ]
    : [];
  const barMax = Math.max(1.5, ...comparisonBars.map((b) => b.value), 0.1);

  const handleCopyJson = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      setCopiedJson(true);
      showToast("Response JSON copied");
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      showToast("Clipboard copy blocked by browser");
    }
  };

  return (
    <PageShell
      title="Next-Hour Usage Predictor"
      subtitle="See how much electricity a home will use in the next hour — pick a real date and time or test your own numbers."
    >
      {/* Quick 3-Step Visual Guide */}
      <div className="card-inset rounded-lg px-4 py-3 mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] theme-text-secondary">
        <span className="font-semibold theme-text-primary">How it works:</span>
        <span>
          <strong className="theme-text-primary">1.</strong> Choose how to test below
        </span>
        <span>
          <strong className="theme-text-primary">2.</strong> Set the <strong className="theme-text-primary">day, time &amp; meter readings</strong>
        </span>
        <span>
          <strong className="theme-text-primary">3.</strong> Read the next-hour forecast &amp; graph on the right
        </span>
      </div>

      {/* 1. Simple Mode Tabs */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full lg:w-auto">
            {[
              {
                id: "replay" as const,
                title: "1. Real Past Hours",
                sub: "Browse recorded home hours & check accuracy",
              },
              {
                id: "manual" as const,
                title: "2. Quick Sliders",
                sub: "Test your own kW numbers & time of day",
              },
              {
                id: "history" as const,
                title: "3. 24-Hour Readings",
                sub: "Pick a routine preset or paste 24 numbers",
              },
            ].map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode(tab.id);
                    if (tab.id === "manual") {
                      runManualPrediction(manual, "Custom Sliders");
                    } else if (tab.id === "history") {
                      runHistoryPrediction(histTimestamp, parsedHistValues);
                    }
                  }}
                  className={`text-left px-4 py-3 rounded-lg border transition-all cursor-pointer ${
                    active
                      ? "card-obsidian border-sky-500/50 ring-1 ring-sky-500/25 shadow-sm"
                      : "card-inset opacity-80 hover:opacity-100"
                  }`}
                >
                  <span className="block text-[13.5px] font-semibold theme-text-primary">
                    {tab.title}
                  </span>
                  <span className="block text-[11.5px] theme-text-muted mt-0.5 leading-snug">
                    {tab.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-6 rounded-lg bg-red-500/12 border border-red-500/35 p-4 flex items-center gap-3 text-[13.5px] text-red-700 dark:text-red-200">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 2. Main Interactive Workspace: Step 1 (Left) -> Step 2 (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start mb-8">
        {/* LEFT COLUMN: SIMPLE INPUTS */}
        <div className="lg:col-span-5 card-obsidian rounded-lg p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b theme-border">
            <span className="text-[12px] font-semibold text-sky-600 dark:text-sky-400">
              Step 1 · Choose Input
            </span>
            <span className="text-[11.5px] theme-text-muted">
              {mode === "replay"
                ? "Real household meter archive"
                : mode === "manual"
                ? "Adjust & press Predict"
                : "24 hourly kW readings"}
            </span>
          </div>

          {mode === "replay" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-[17px] font-semibold theme-text-primary">
                  Pick a Real Hour from the Home
                </h2>
                <p className="text-[13px] theme-text-secondary mt-1">
                  See the home&apos;s past 24 hours, what our AI guessed for the next hour, and what
                  actually happened on the meter.
                </p>
              </div>

              {/* Clean Dataset Period Selector */}
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "test", label: "Held-Out Test Set" },
                    { id: "validation", label: "Validation Period" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSplit(s.id);
                      setSampleIndex(0);
                    }}
                    className={`py-2 px-3 rounded-md text-[12.5px] font-medium border cursor-pointer transition-colors ${
                      split === s.id
                        ? "btn-primary-pill border-transparent font-semibold"
                        : "card-inset theme-text-secondary hover:text-slate-950 dark:hover:text-white"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {/* Easy Step Navigation Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loading || sampleIndex <= 0}
                  onClick={() => setSampleIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-md card-inset theme-text-primary text-[12.5px] font-medium hover:opacity-80 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSampleIndex(Math.floor(Math.random() * maxIdx))
                  }
                  disabled={loading}
                  className="flex-1 btn-primary-pill inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Random Hour</span>
                </button>

                <button
                  type="button"
                  disabled={loading || sampleIndex >= maxIdx}
                  onClick={() => setSampleIndex((i) => Math.min(maxIdx, i + 1))}
                  className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-md card-inset theme-text-primary text-[12.5px] font-medium hover:opacity-80 disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Timeline Scrubber */}
              <div>
                <div className="flex justify-between text-[12px] theme-text-secondary mb-1.5 num-tabular">
                  <span>Browse timeline</span>
                  <span className="font-mono theme-text-primary font-medium">
                    Hour #{sampleIndex.toLocaleString()} of {maxIdx.toLocaleString()}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={maxIdx}
                  value={sampleIndex}
                  onChange={(e) => setSampleIndex(Number(e.target.value))}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>

              {/* Plain-English Context Box */}
              {sampleWindow && replayFromHuman && replayToHuman && (
                <div className="card-inset rounded-md p-4 space-y-2.5 text-[12.5px] num-tabular">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="theme-text-muted inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" /> Date &amp; Day
                    </span>
                    <span className="font-medium theme-text-primary">
                      {replayFromHuman.day}, {replayFromHuman.date}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="theme-text-muted inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /> Reading Time
                    </span>
                    <span className="font-mono theme-text-primary">
                      {replayFromHuman.time} (using {sampleWindow.features.lag_1.toFixed(2)} kW)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="theme-text-muted">Predicting Next Hour</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                      {replayToHuman.day} · {replayToHuman.time}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t theme-border">
                    <span className="theme-text-secondary font-medium">Actual meter reading</span>
                    <span className="font-mono font-semibold theme-text-primary">
                      {sampleWindow.actual_next_hour_kw.toFixed(2)} kW
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === "manual" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runManualPrediction(manual, "Custom Sliders");
              }}
              className="space-y-4"
            >
              <div>
                <h2 className="text-[17px] font-semibold theme-text-primary">
                  Test Your Own Electricity Usage
                </h2>
                <p className="text-[13px] theme-text-secondary mt-1">
                  Start with a quick preset or drag the sliders to see how the next-hour forecast reacts.
                </p>
              </div>

              {/* Instant One-Click Presets */}
              <div className="grid grid-cols-3 gap-2">
                {QUICK_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setManual(sc.features);
                      runManualPrediction(sc.features, sc.label);
                    }}
                    className="p-2.5 rounded-md card-inset text-left hover:border-sky-500/40 transition-colors cursor-pointer"
                  >
                    <span className="block text-[12px] font-semibold theme-text-primary">
                      {sc.label}
                    </span>
                    <span className="block text-[11px] theme-text-muted mt-0.5">{sc.hint}</span>
                  </button>
                ))}
              </div>

              {/* Primary Slider: Current Hour Usage */}
              <div className="card-inset rounded-md p-3.5">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[12.5px] font-medium theme-text-primary">
                    Using right now (kW)
                  </label>
                  <span className="font-mono text-[13px] font-semibold text-sky-600 dark:text-sky-400 num-tabular">
                    {manual.lag_1.toFixed(2)} kW
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={6.0}
                  step={0.05}
                  value={manual.lag_1}
                  onChange={(e) => handleManualChange("lag_1", Number(e.target.value))}
                  className="w-full accent-sky-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10.5px] theme-text-muted mt-1">
                  <span>0.1 kW (Quiet)</span>
                  <span>1.5 kW (Normal)</span>
                  <span>6.0 kW (Heavy)</span>
                </div>
              </div>

              {/* Supporting Plain-English Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] theme-text-muted mb-1">1 hour ago (kW)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="10"
                    value={manual.lag_2}
                    onChange={(e) => handleManualChange("lag_2", Number(e.target.value))}
                    className="w-full rounded-md card-inset px-3 py-2 text-[13px] font-mono theme-text-primary num-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[12px] theme-text-muted mb-1">2 hours ago (kW)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="10"
                    value={manual.lag_3}
                    onChange={(e) => handleManualChange("lag_3", Number(e.target.value))}
                    className="w-full rounded-md card-inset px-3 py-2 text-[13px] font-mono theme-text-primary num-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[12px] theme-text-muted mb-1">
                    Same hour yesterday (kW)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="10"
                    value={manual.lag_24}
                    onChange={(e) => handleManualChange("lag_24", Number(e.target.value))}
                    className="w-full rounded-md card-inset px-3 py-2 text-[13px] font-mono theme-text-primary num-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[12px] theme-text-muted mb-1">
                    Last 24h average (kW)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="10"
                    value={manual.rolling_mean_24h}
                    onChange={(e) => handleManualChange("rolling_mean_24h", Number(e.target.value))}
                    className="w-full rounded-md card-inset px-3 py-2 text-[13px] font-mono theme-text-primary num-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[12px] theme-text-muted mb-1">Current time of day</label>
                  <select
                    value={manual.hour}
                    onChange={(e) => handleManualChange("hour", Number(e.target.value))}
                    className="w-full rounded-md card-inset px-3 py-2 text-[13px] theme-text-primary"
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option
                        key={h}
                        value={h}
                        className="bg-white dark:bg-[#111318] text-slate-900 dark:text-white"
                      >
                        {formatHourOption(h)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] theme-text-muted mb-1">Day of week</label>
                  <select
                    value={manual.day_of_week}
                    onChange={(e) => handleManualChange("day_of_week", Number(e.target.value))}
                    className="w-full rounded-md card-inset px-3 py-2 text-[13px] theme-text-primary"
                  >
                    {DAY_NAMES.map((d, i) => (
                      <option
                        key={d}
                        value={i}
                        className="bg-white dark:bg-[#111318] text-slate-900 dark:text-white"
                      >
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Clear Day + Time Helper */}
              <div className="card-inset rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="theme-text-muted">Forecasting for:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {DAY_NAMES[manual.hour === 23 ? (manual.day_of_week + 1) % 7 : manual.day_of_week]} ·{" "}
                  {formatClockTime((manual.hour + 1) % 24)}
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary-pill inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md text-[13.5px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{loading ? "Calculating…" : "Predict Next Hour"}</span>
              </button>
            </form>
          )}

          {mode === "history" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runHistoryPrediction(histTimestamp, parsedHistValues);
              }}
              className="space-y-4"
            >
              <div>
                <h2 className="text-[17px] font-semibold theme-text-primary">
                  Predict from 24 Hourly Readings
                </h2>
                <p className="text-[13px] theme-text-secondary mt-1">
                  Click a home routine preset below or paste 24 hourly kW numbers (oldest to newest).
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {Object.entries(PRESET_HISTORIES).map(([key, preset]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setHistTimestamp(preset.timestamp);
                      setHistValuesText(preset.values.map((v) => v.toFixed(2)).join(", "));
                      runHistoryPrediction(preset.timestamp, preset.values, preset.label);
                    }}
                    className="px-3 py-1.5 rounded-md card-inset text-[12px] font-medium theme-text-primary hover:border-sky-500/40 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[12px] theme-text-muted mb-1">
                  Date &amp; time of the latest reading
                </label>
                <input
                  type="datetime-local"
                  value={histTimestamp.slice(0, 16)}
                  onChange={(e) => setHistTimestamp(`${e.target.value}:00`)}
                  className="w-full rounded-md card-inset px-3.5 py-2 text-[13px] theme-text-primary font-mono"
                />
                <p className="mt-1.5 text-[11.5px] theme-text-secondary">
                  Selected: <strong className="theme-text-primary">{histFromHuman.full}</strong> →
                  predicting{" "}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {histToHuman.day}, {histToHuman.time}
                  </strong>
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[12px] theme-text-muted">24 hourly numbers (kW)</label>
                  <span
                    className={`text-[11px] font-medium num-tabular ${
                      parsedHistValues.length >= 24
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {parsedHistValues.length >= 24
                      ? `${parsedHistValues.length} readings ready`
                      : `${parsedHistValues.length} / 24 needed`}
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={histValuesText}
                  onChange={(e) => setHistValuesText(e.target.value)}
                  className="w-full rounded-md card-inset px-3.5 py-2.5 text-[12.5px] theme-text-primary font-mono leading-relaxed"
                />
              </div>

              {/* Clear Day + Time Helper */}
              <div className="card-inset rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="theme-text-muted">Forecasting for:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {DAY_NAMES[manual.hour === 23 ? (manual.day_of_week + 1) % 7 : manual.day_of_week]} ·{" "}
                  {formatClockTime((manual.hour + 1) % 24)}
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary-pill inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md text-[13.5px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{loading ? "Calculating…" : "Predict Next Hour"}</span>
              </button>
            </form>
          )}
        </div>

        {/* RIGHT COLUMN: CLEAR FORECAST RESULT & CHART */}
        <div className="lg:col-span-7 space-y-6">
          <div className="card-obsidian rounded-lg p-5 sm:p-7">
            <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b theme-border">
              <span className="text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">
                Step 2 · Next-Hour Forecast
              </span>
              {result && loadInfo && (
                <span
                  className={`px-2.5 py-0.5 rounded border text-[11px] font-semibold ${loadInfo.pill}`}
                >
                  {loadInfo.badge}
                </span>
              )}
            </div>

            <div className="pb-5 border-b theme-border">
              {/* Clear Time / Date / Day Strip */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] theme-text-secondary mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-sky-500" />
                  <span>
                    Target: <strong className="theme-text-primary">{timeContext.toLabel}</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 theme-text-muted">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Based on reading at {timeContext.fromLabel}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-4 mt-1.5">
                <div className="flex items-baseline gap-2.5 num-tabular">
                  <span className="text-4xl sm:text-5xl font-semibold theme-text-primary tracking-tight">
                    {result ? result.prediction_kw.toFixed(2) : "—"}
                  </span>
                  <span className="text-lg font-mono theme-text-secondary">kW</span>
                </div>

                {result && (
                  <button
                    type="button"
                    onClick={() => setExplainOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md card-inset text-[12px] font-medium theme-text-primary hover:opacity-85 transition-opacity cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Why did AI predict this?</span>
                  </button>
                )}
              </div>

              {loadInfo && (
                <p className="mt-2.5 text-[13.5px] theme-text-secondary leading-relaxed">
                  <span className="font-semibold theme-text-primary">{loadInfo.headline}.</span>{" "}
                  {loadInfo.advice}
                </p>
              )}

              {/* Plain-English "What Was Used" Summary */}
              {result && activeFeatures && (
                <div className="mt-4 pt-3.5 border-t theme-border">
                  <span className="block text-[11.5px] font-medium theme-text-muted mb-2">
                    What the AI used for this prediction:
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px] num-tabular">
                    <div className="card-inset rounded px-2.5 py-2">
                      <span className="block text-[10.5px] theme-text-muted">Day &amp; Next Hour</span>
                      <span className="font-medium theme-text-primary">
                        {timeContext.dayUsed.slice(0, 3)} · {timeContext.hourUsed}
                      </span>
                    </div>
                    <div className="card-inset rounded px-2.5 py-2">
                      <span className="block text-[10.5px] theme-text-muted">Using Now</span>
                      <span className="font-mono font-medium theme-text-primary">
                        {activeFeatures.lag_1?.toFixed(2)} kW
                      </span>
                    </div>
                    <div className="card-inset rounded px-2.5 py-2">
                      <span className="block text-[10.5px] theme-text-muted">Yesterday Same Hr</span>
                      <span className="font-mono font-medium theme-text-primary">
                        {activeFeatures.lag_24?.toFixed(2)} kW
                      </span>
                    </div>
                    <div className="card-inset rounded px-2.5 py-2">
                      <span className="block text-[10.5px] theme-text-muted">24-Hr Average</span>
                      <span className="font-mono font-medium theme-text-primary">
                        {activeFeatures.rolling_mean_24h?.toFixed(2)} kW
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 3 Plain-English Result Cards */}
            {result && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 num-tabular">
                <div className="card-inset rounded-md p-3.5">
                  <span className="text-[11.5px] theme-text-muted block">Compared to Now</span>
                  <span
                    className={`text-[15px] font-semibold font-mono mt-0.5 inline-flex items-center gap-1 ${
                      result.delta_from_current_kw >= 0
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {result.delta_from_current_kw >= 0 ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : (
                      <ArrowDownRight className="w-4 h-4" />
                    )}
                    {Math.abs(result.delta_from_current_kw) < 0.02
                      ? "About the same"
                      : `${result.delta_from_current_kw >= 0 ? "+" : ""}${result.delta_from_current_kw.toFixed(
                          2
                        )} kW`}
                  </span>
                </div>

                <div className="card-inset rounded-md p-3.5">
                  <span className="text-[11.5px] theme-text-muted block">Likely Range (±0.32)</span>
                  <span className="text-[15px] font-semibold font-mono theme-text-primary mt-0.5 block">
                    {result.confidence_band.lower_kw.toFixed(2)} –{" "}
                    {result.confidence_band.upper_kw.toFixed(2)} kW
                  </span>
                </div>

                <div className="card-inset rounded-md p-3.5">
                  <span className="text-[11.5px] theme-text-muted block">
                    {mode === "replay" && sampleWindow
                      ? "How Close Was AI?"
                      : "1-Hour Energy Used"}
                  </span>
                  {mode === "replay" && sampleWindow ? (
                    (() => {
                      const errKw = Math.abs(
                        sampleWindow.actual_next_hour_kw - result.prediction_kw
                      );
                      return (
                        <span
                          className={`text-[15px] font-semibold font-mono mt-0.5 block ${
                            errKw <= 0.35
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "theme-text-primary"
                          }`}
                        >
                          Off by {errKw.toFixed(2)} kW
                        </span>
                      );
                    })()
                  ) : (
                    <span className="text-[15px] font-semibold font-mono theme-text-primary mt-0.5 block">
                      {result.prediction_kw.toFixed(2)} kWh
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Chart */}
            {result && (
              <div className="mt-6 pt-5 border-t theme-border">
                <p className="text-[12px] theme-text-muted mb-3">
                  Blue line shows recent readings; green dot shows what the AI predicts for the next
                  hour.
                </p>
                <HistoryForecastChart
                  history={chartHistory}
                  predictionKw={result.prediction_kw}
                  lowerKw={result.confidence_band.lower_kw}
                  upperKw={result.confidence_band.upper_kw}
                  persistenceKw={result.persistence_baseline_kw}
                  actualNextKw={
                    mode === "replay" && sampleWindow ? sampleWindow.actual_next_hour_kw : null
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Simple Comparison Bars */}
      {result && activeFeatures && (
        <div className="card-obsidian rounded-lg p-5 sm:p-6 mb-6">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-[16px] font-semibold theme-text-primary">
              How This Forecast Compares
            </h3>
            <Sparkles className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-[12.5px] theme-text-secondary mb-5">
            Side-by-side view against current usage, yesterday at the same hour, and the 24-hour
            average.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 num-tabular">
            {comparisonBars.map((bar) => (
              <div key={bar.label}>
                <div className="flex justify-between text-[12.5px] mb-1.5">
                  <span className="theme-text-secondary font-medium">{bar.label}</span>
                  <span className="font-mono font-semibold theme-text-primary">
                    {bar.value.toFixed(2)} kW
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full card-inset overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${bar.color}`}
                    style={{ width: `${Math.min(100, (bar.value / barMax) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Compact Recent Checks (only shown when > 1 check logged) */}
      {historyLog.length > 1 && (
        <div className="card-obsidian rounded-lg p-5 sm:p-6 mb-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-[15.5px] font-semibold theme-text-primary">
              Recent Forecasts You Checked
            </h3>
            <button
              type="button"
              onClick={() => setHistoryLog([])}
              className="text-[12px] theme-text-muted hover:text-slate-950 dark:hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 num-tabular">
            {historyLog.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setActiveLogEntry(entry);
                  setExplainOpen(true);
                }}
                className="text-left card-inset rounded-md p-3.5 hover:border-sky-500/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11.5px] font-medium theme-text-muted">{entry.mode}</span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                      LOAD_META[entry.prediction.load_level].pill
                    }`}
                  >
                    {LOAD_META[entry.prediction.load_level].badge}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[16px] font-semibold font-mono theme-text-primary">
                    {entry.prediction.prediction_kw.toFixed(2)} kW
                  </span>
                  <span className="text-[11.5px] font-mono theme-text-secondary">
                    {entry.contextLabel}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 5. Optional Collapsible Technical Details (keeps default UI ultra clean) */}
      {result && activeFeatures && (
        <div className="card-obsidian rounded-lg overflow-hidden mb-6">
          <button
            type="button"
            onClick={() => setShowTechnical((v) => !v)}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
          >
            <span className="inline-flex items-center gap-2 text-[14px] font-semibold theme-text-primary">
              <SlidersHorizontal className="w-4 h-4 text-sky-500" />
              <span>Technical Model Inputs &amp; API JSON (Optional)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 theme-text-secondary transition-transform duration-300 ${
                showTechnical ? "rotate-180" : ""
              }`}
            />
          </button>

          {showTechnical && (
            <div className="px-5 sm:px-6 pb-6 pt-2 border-t theme-border space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12.5px] theme-text-secondary">
                  Under the hood, the Tuned Random Forest (250 trees, max depth 10) uses strictly
                  these 8 leak-free numbers:
                </p>
                <button
                  type="button"
                  onClick={() => setApiModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md card-inset text-[12px] font-medium theme-text-primary hover:opacity-85 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-sky-500" />
                  <span>Inspect Raw API JSON</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left border-collapse text-[12.5px] num-tabular">
                  <thead>
                    <tr className="border-b theme-border theme-text-muted text-[11.5px]">
                      <th className="py-2 pr-3 font-medium">Input Variable</th>
                      <th className="py-2 px-3 font-medium">Plain Meaning</th>
                      <th className="py-2 px-3 font-medium">Value Used</th>
                      <th className="py-2 pl-3 font-medium">Importance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(FEATURE_GUIDE).map(([key, info]) => {
                      const val = activeFeatures[key];
                      const displayVal =
                        key === "hour"
                          ? formatHourOption(val)
                          : key === "day_of_week"
                          ? `${DAY_NAMES[val] ?? val}`
                          : `${Number(val).toFixed(4)} kW`;

                      return (
                        <tr key={key} className="border-b theme-border">
                          <td className="py-2.5 pr-3 font-mono font-semibold theme-text-primary">
                            {key}
                          </td>
                          <td className="py-2.5 px-3 theme-text-secondary">{info.simple}</td>
                          <td className="py-2.5 px-3 font-mono font-semibold theme-text-primary">
                            {displayVal}
                          </td>
                          <td className="py-2.5 pl-3 font-mono text-sky-600 dark:text-sky-400">
                            {info.weightPct}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Honest Scope Note */}
      <div className="card-inset rounded-lg p-4 flex items-start gap-3 text-[12.5px] theme-text-secondary">
        <Info className="w-4 h-4 theme-text-muted shrink-0 mt-0.5" />
        <p>
          Trained on 4 years of real readings from one household in Sceaux, France.{" "}
          <Link href="/research" className="underline font-medium theme-text-primary">
            Read the full project report →
          </Link>
        </p>
      </div>

      {/* Modal 1: Plain-English Breakdown */}
      {explainOpen && (activeLogEntry?.prediction ?? result) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          onClick={() => setExplainOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Prediction Explanation Breakdown"
        >
          {(() => {
            const p = activeLogEntry?.prediction ?? result!;
            const feats = p.input_features;
            const meta = LOAD_META[p.load_level];

            return (
              <div
                className="w-full max-w-xl rounded-lg border theme-border p-6 shadow-2xl animate-modal-in"
                style={{ background: "var(--bg-modal)" }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-4 pb-4 border-b theme-border">
                  <h3 className="text-lg sm:text-xl font-semibold theme-text-primary">
                    Why the AI Predicted {p.prediction_kw.toFixed(2)} kW
                  </h3>
                  <button
                    type="button"
                    onClick={() => setExplainOpen(false)}
                    className="p-1.5 rounded-lg card-inset theme-text-muted hover:text-slate-950 dark:hover:text-white cursor-pointer"
                    aria-label="Close popup"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 my-5 text-[13.5px] theme-text-secondary leading-relaxed">
                  <div className="card-inset rounded-md p-3.5">
                    <span className="font-semibold theme-text-primary block mb-0.5">
                      1. Starting from Current Usage
                    </span>
                    The home is currently using <strong>{feats.lag_1?.toFixed(2)} kW</strong>.
                    Based on recent trends, the AI adjusts by{" "}
                    <strong>
                      {p.delta_from_current_kw >= 0 ? "+" : ""}
                      {p.delta_from_current_kw.toFixed(2)} kW
                    </strong>{" "}
                    for the next hour.
                  </div>

                  <div className="card-inset rounded-md p-3.5">
                    <span className="font-semibold theme-text-primary block mb-0.5">
                      2. Time of Day &amp; Yesterday&apos;s Pattern
                    </span>
                    At <strong>{formatHourOption(feats.hour)}</strong> on{" "}
                    <strong>{DAY_NAMES[feats.day_of_week] ?? "this day"}</strong>, yesterday&apos;s
                    same hour used <strong>{feats.lag_24?.toFixed(2)} kW</strong> and the 24-hour
                    average was <strong>{feats.rolling_mean_24h?.toFixed(2)} kW</strong>.
                  </div>

                  <div className="card-inset rounded-md p-3.5">
                    <span className="font-semibold theme-text-primary block mb-0.5">
                      3. What to Expect ({meta.badge})
                    </span>
                    {meta.advice} Actual usage usually lands between{" "}
                    <strong>
                      {p.confidence_band.lower_kw.toFixed(2)} –{" "}
                      {p.confidence_band.upper_kw.toFixed(2)} kW
                    </strong>
                    .
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setExplainOpen(false)}
                    className="btn-primary-pill px-5 py-2 rounded-md text-[13px] font-semibold cursor-pointer"
                  >
                    Got It
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Modal 2: API Request & Response Inspector */}
      {apiModalOpen && (activeLogEntry?.prediction ?? result) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          onClick={() => setApiModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="API Request and Response Inspector"
        >
          <div
            className="w-full max-w-3xl rounded-lg border theme-border p-6 shadow-2xl animate-modal-in max-h-[88vh] flex flex-col"
            style={{ background: "var(--bg-modal)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b theme-border">
              <h3 className="text-lg font-semibold theme-text-primary">
                API Request &amp; Response ({activeLogEntry?.endpointUsed ?? "POST /predict"})
              </h3>
              <button
                type="button"
                onClick={() => setApiModalOpen(false)}
                className="p-1.5 rounded-lg card-inset theme-text-muted hover:text-slate-950 dark:hover:text-white cursor-pointer"
                aria-label="Close popup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 my-4 pr-1 text-[12px]">
              {activeLogEntry && (
                <div>
                  <span className="block font-semibold theme-text-muted mb-1.5">
                    Request Payload Sent to FastAPI
                  </span>
                  <pre className="card-inset rounded-md p-3.5 font-mono theme-text-primary overflow-x-auto">
                    {JSON.stringify(activeLogEntry.requestPayload, null, 2)}
                  </pre>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold theme-text-muted">JSON Response</span>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg card-inset theme-text-primary hover:opacity-80 cursor-pointer"
                  >
                    {copiedJson ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedJson ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <pre className="card-inset rounded-md p-3.5 font-mono text-emerald-700 dark:text-emerald-300 overflow-x-auto">
                  {JSON.stringify(activeLogEntry?.prediction ?? result, null, 2)}
                </pre>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t theme-border">
              <button
                type="button"
                onClick={() => setApiModalOpen(false)}
                className="btn-primary-pill px-5 py-2 rounded-md text-[13px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smooth Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 glass-panel rounded-md px-4 py-2.5 text-[13px] font-medium theme-text-primary shadow-xl flex items-center gap-2 animate-toast-in">
          <Check className="w-4 h-4 text-emerald-500" />
          <span>{toastMsg}</span>
        </div>
      )}
    </PageShell>
  );
}
