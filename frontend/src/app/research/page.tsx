"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Maximize2, X } from "lucide-react";
import PageShell from "@/components/PageShell";
import { mlApi, ModelInfoResponse } from "@/lib/api";

interface ReportFigure {
  id: string;
  title: string;
  src: string;
  caption: string;
  lightFrame?: boolean;
}

const REPORT_FIGURES: ReportFigure[] = [
  {
    id: "arch",
    title: "1. How the System Fits Together",
    src: "/figures/figure_3_1_system_architecture.svg",
    caption:
      "Shows the full journey from raw smart-meter readings to time-ordered testing, tuning, and saved model output.",
    lightFrame: true,
  },
  {
    id: "workflow",
    title: "2. Step-by-Step Data Cleaning",
    src: "/figures/figure_3_2_workflow.svg",
    caption:
      "Turns 2 million minute readings into clean hourly averages, fills short gaps smoothly, and builds 8 simple clues.",
    lightFrame: true,
  },
  {
    id: "mae",
    title: "3. Which Method Was Most Accurate",
    src: "/figures/model_mae_comparison_all_models.png",
    caption:
      "Our Smart Tree AI gets the lowest error (±0.32 kW) across 5,185 real unseen hours — 13.1% closer than simple guessing.",
    lightFrame: true,
  },
  {
    id: "tracking",
    title: "4. Real Usage vs. AI Prediction (1 Week)",
    src: "/figures/model_comparison_actual_vs_predicted.png",
    caption:
      "Follows morning and evening electricity peaks closely across a full test week and a zoomed-in 48-hour view.",
    lightFrame: true,
  },
  {
    id: "tuning",
    title: "5. Why Tuning Made It Smarter",
    src: "/figures/model_tuning_comparison.png",
    caption:
      "Limiting tree depth stopped the AI from chasing random noise — lowering error and shrinking the saved file by 88%.",
    lightFrame: true,
  },
  {
    id: "importance",
    title: "6. Which Clues Matter Most",
    src: "/figures/feature_importance.png",
    caption:
      "What the home is using right now counts for ~61% of the prediction, followed by time of day (~8%) and yesterday's same hour (~8%).",
    lightFrame: true,
  },
  {
    id: "error",
    title: "7. How Big Are Typical Errors?",
    src: "/figures/error_summary.png",
    caption:
      "Most errors sit tightly around zero, meaning guesses are well balanced without drifting too high or too low.",
    lightFrame: true,
  },
  {
    id: "scatter",
    title: "8. Real vs. Predicted Match Across 5,185 Hours",
    src: "/figures/actual_vs_predicted.png",
    caption:
      "Each dot compares a real hour against what the AI guessed — dots closer to the center line are better matches.",
    lightFrame: true,
  },
  {
    id: "residuals",
    title: "9. Error Stability Over Seasons",
    src: "/figures/residuals_plot.png",
    caption:
      "Checks that accuracy stays steady across different months and power levels without suddenly breaking down.",
    lightFrame: true,
  },
];

const BENCHMARK_SUMMARY = [
  { model: "Smart Tree AI (Best Pick)", valMae: "±0.37 kW", testMae: "±0.32 kW", testRmse: "±0.47 kW", r2: "55.6%", mape: "44.2%", size: "23.8 MB (−88%)" },
  { model: "Untuned Tree Model", valMae: "±0.37 kW", testMae: "±0.33 kW", testRmse: "±0.47 kW", r2: "54.5%", mape: "44.8%", size: "201.7 MB" },
  { model: "Simple Trend Line", valMae: "±0.44 kW", testMae: "±0.36 kW", testRmse: "±0.51 kW", r2: "48.1%", mape: "50.1%", size: "< 0.1 MB" },
  { model: "\"Same as Now\" Guess", valMae: "±0.46 kW", testMae: "±0.37 kW", testRmse: "±0.58 kW", r2: "32.9%", mape: "44.8%", size: "—" },
];

const PLAIN_FEATURE_INFO: Record<string, { title: string; simpleDesc: string }> = {
  lag_1: { title: "Using Right Now", simpleDesc: "Average electricity used during the current hour" },
  lag_2: { title: "1 Hour Ago", simpleDesc: "Electricity used 1 hour before now" },
  lag_3: { title: "2 Hours Ago", simpleDesc: "Electricity used 2 hours before now" },
  lag_24: { title: "Same Hour Yesterday", simpleDesc: "How much power the home used at this time yesterday" },
  rolling_mean_3h: { title: "Last 3-Hour Average", simpleDesc: "Short-term trend over the past 3 hours" },
  rolling_mean_24h: { title: "Last 24-Hour Average", simpleDesc: "Overall daily baseline over the past 24 hours" },
  hour: { title: "Time of Day", simpleDesc: "Hour from 0–23 (captures morning & evening habits)" },
  day_of_week: { title: "Day of Week", simpleDesc: "Monday through Sunday (weekday vs. weekend habits)" },
};

const PLAIN_LIMITS = [
  "Learned from one real home in France — exact kW numbers vary depending on house size and appliances.",
  "Does not include outdoor weather (temperature, rain, or sunlight) yet.",
  "Predicts strictly 1 hour ahead at a time using recent meter readings.",
  "Percentage error looks bigger at night when standby usage is near zero, so kW error (±0.32 kW) is the clearest measure.",
];

export default function ResearchPage() {
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [activeFigure, setActiveFigure] = useState<ReportFigure | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);

  useEffect(() => {
    mlApi.getModelInfo().then(setModelInfo).catch(() => null);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveFigure(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const features = modelInfo?.features ?? [
    { name: "lag_1", data_type: "float", unit: "kW", description: "Current observed hourly mean power (hour t)", importance: 0.6113 },
    { name: "lag_2", data_type: "float", unit: "kW", description: "Hourly mean power 1 hour earlier (t−1)", importance: 0.0543 },
    { name: "lag_3", data_type: "float", unit: "kW", description: "Hourly mean power 2 hours earlier (t−2)", importance: 0.0474 },
    { name: "lag_24", data_type: "float", unit: "kW", description: "Same hour yesterday relative to target (t−23)", importance: 0.0778 },
    { name: "rolling_mean_3h", data_type: "float", unit: "kW", description: "Rolling 3-hour average up to hour t", importance: 0.0407 },
    { name: "rolling_mean_24h", data_type: "float", unit: "kW", description: "Rolling 24-hour average up to hour t", importance: 0.0594 },
    { name: "hour", data_type: "integer", unit: "0–23", description: "Observation hour of the day", importance: 0.0822 },
    { name: "day_of_week", data_type: "integer", unit: "0–6", description: "Day of week (0=Monday .. 6=Sunday)", importance: 0.0270 },
  ];

  return (
    <PageShell
      title="About This Project & Visual Report"
      subtitle="A clear, plain-English guide to how the predictor works, what it tells you, real test charts, and what to keep in mind."
    >
      {/* 1. Key Report Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 num-tabular">
        <div className="card-obsidian card-obsidian-interactive rounded-lg p-5">
          <span className="text-[12px] theme-text-muted block">Real Home Readings</span>
          <span className="text-2xl font-semibold theme-text-primary mt-1 block">4 Years</span>
          <span className="text-[11.5px] theme-text-muted mt-1 block">
            2M minute rows → 34,589 hours
          </span>
        </div>
        <div className="card-obsidian card-obsidian-interactive rounded-lg p-5">
          <span className="text-[12px] theme-text-muted block">Chosen Method</span>
          <span className="text-2xl font-semibold theme-text-primary mt-1 block">Smart Tree AI</span>
          <span className="text-[11.5px] theme-text-muted mt-1 block">
            250 balanced trees · fast file
          </span>
        </div>
        <div className="card-obsidian card-obsidian-interactive rounded-lg p-5">
          <span className="text-[12px] theme-text-muted block">Average Test Error</span>
          <span className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 block">
            ±0.32 kW
          </span>
          <span className="text-[11.5px] theme-text-muted mt-1 block">
            13.1% closer than simple guesses
          </span>
        </div>
        <div className="card-obsidian card-obsidian-interactive rounded-lg p-5">
          <span className="text-[12px] theme-text-muted block">Reliability Checks</span>
          <span className="text-2xl font-semibold text-sky-600 dark:text-sky-400 mt-1 block">
            48 / 48 Passed
          </span>
          <span className="text-[11.5px] theme-text-muted mt-1 block">
            Tested fairly in time order
          </span>
        </div>
      </div>

      {/* 2. What You Get Back & Clear Example */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
        <div className="lg:col-span-6 card-obsidian rounded-lg p-6">
          <h2 className="text-[17px] font-semibold theme-text-primary mb-2">
            What the Predictor Tells You
          </h2>
          <p className="text-[13.5px] theme-text-secondary leading-relaxed mb-4">
            Using the last 24 hours and the clock time, the tool gives you four practical answers
            instead of one bare number:
          </p>
          <ul className="space-y-2.5 text-[13px] theme-text-secondary">
            <li className="card-inset rounded-md p-3">
              <strong className="theme-text-primary">1. Expected Next-Hour Usage:</strong> A clear
              kilowatt estimate for the next 60 minutes (for example, <strong>1.58 kW</strong>).
            </li>
            <li className="card-inset rounded-md p-3">
              <strong className="theme-text-primary">2. Simple Usage Level:</strong> Labels the hour
              as <strong>Quiet</strong> (&lt;0.65), <strong>Normal</strong> (0.65–1.40),{" "}
              <strong>Busy</strong> (1.40–2.40), or <strong>Peak</strong> (2.40+ kW).
            </li>
            <li className="card-inset rounded-md p-3">
              <strong className="theme-text-primary">3. Up/Down &amp; Realistic Range:</strong>{" "}
              Shows whether usage is rising or falling compared to right now, plus a realistic{" "}
              <strong>±0.32 kW</strong> window.
            </li>
          </ul>
        </div>

        <div className="lg:col-span-6 card-obsidian rounded-lg p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h2 className="text-[17px] font-semibold theme-text-primary">
                Example Evening Result (6:00 PM → 7:00 PM)
              </h2>
              <button
                type="button"
                onClick={() => setShowRawJson((v) => !v)}
                className="text-[12px] font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                {showRawJson ? "Hide raw JSON" : "View raw developer JSON"}
              </button>
            </div>
            <p className="text-[13px] theme-text-secondary mb-4">
              If a home is using <strong>1.25 kW</strong> on Wednesday evening at 6:00 PM:
            </p>

            {showRawJson ? (
              <pre className="card-inset rounded-md p-4 text-[12px] font-mono text-emerald-700 dark:text-emerald-300 overflow-x-auto leading-relaxed">
{`{
  "prediction_kw": 1.5753,
  "unit": "kW",
  "horizon": "next_1_hour",
  "model_name": "RandomForestRegressor_Tuned",
  "load_level": "high",
  "persistence_baseline_kw": 1.25,
  "delta_from_current_kw": 0.3253,
  "confidence_band": {
    "lower_kw": 1.2514,
    "upper_kw": 1.8992,
    "mae_margin_kw": 0.3239
  }
}`}
              </pre>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] num-tabular">
                <div className="card-inset rounded-md p-3.5">
                  <span className="block text-[11.5px] theme-text-muted">Predicted for 7:00 PM</span>
                  <span className="text-xl font-semibold text-emerald-600 dark:text-emerald-400">
                    1.58 kW
                  </span>
                </div>
                <div className="card-inset rounded-md p-3.5">
                  <span className="block text-[11.5px] theme-text-muted">Usage Tier</span>
                  <span className="text-xl font-semibold theme-text-primary">Busy Hour</span>
                </div>
                <div className="card-inset rounded-md p-3.5">
                  <span className="block text-[11.5px] theme-text-muted">Change vs 6:00 PM</span>
                  <span className="text-[15px] font-semibold text-amber-600 dark:text-amber-400">
                    +0.33 kW higher
                  </span>
                </div>
                <div className="card-inset rounded-md p-3.5">
                  <span className="block text-[11.5px] theme-text-muted">Likely Range</span>
                  <span className="text-[15px] font-semibold theme-text-primary">
                    1.25 – 1.90 kW
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Full Experimental Benchmark Table */}
      <div className="card-obsidian rounded-lg p-6 mb-8 overflow-x-auto">
        <h2 className="text-[17px] font-semibold theme-text-primary mb-1">
          How Different Methods Compared
        </h2>
        <p className="text-[13px] theme-text-secondary mb-4">
          All four methods were tested on the exact same 5,185 tuning hours and 5,185 final test
          hours.
        </p>
        <table className="w-full min-w-[640px] text-left border-collapse text-[13px] num-tabular">
          <thead>
            <tr className="border-b theme-border theme-text-muted text-[12px]">
              <th className="py-2.5 pr-3 font-medium">Method</th>
              <th className="py-2.5 px-3 font-medium">Tuning Error</th>
              <th className="py-2.5 px-3 font-medium">Final Test Error</th>
              <th className="py-2.5 px-3 font-medium">Spike Error</th>
              <th className="py-2.5 px-3 font-medium">Routine Match</th>
              <th className="py-2.5 px-3 font-medium">Night-Low % Gap</th>
              <th className="py-2.5 pl-3 font-medium">File Size</th>
            </tr>
          </thead>
          <tbody>
            {BENCHMARK_SUMMARY.map((row, idx) => (
              <tr
                key={row.model}
                className={`border-b theme-border ${
                  idx === 0 ? "bg-emerald-500/[0.08] font-semibold" : ""
                }`}
              >
                <td className="py-3 pr-3 theme-text-primary">{row.model}</td>
                <td className="py-3 px-3 font-mono theme-text-secondary">{row.valMae}</td>
                <td className="py-3 px-3 font-mono theme-text-primary">{row.testMae}</td>
                <td className="py-3 px-3 font-mono theme-text-secondary">{row.testRmse}</td>
                <td className="py-3 px-3 font-mono theme-text-secondary">{row.r2}</td>
                <td className="py-3 px-3 font-mono theme-text-secondary">{row.mape}</td>
                <td className="py-3 pl-3 font-mono theme-text-muted">{row.size}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 4. Visual Report Gallery — All 9 Figures & Diagrams */}
      <div className="mb-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="text-2xl font-semibold theme-text-primary tracking-tight">
              Charts &amp; Diagrams
            </h2>
            <p className="text-[13.5px] theme-text-secondary mt-1">
              Click any picture to zoom in full screen.
            </p>
          </div>
          <Link
            href="/evaluations"
            className="text-[13px] font-medium theme-text-primary hover:opacity-75 transition-opacity inline-flex items-center gap-1"
          >
            <span>See interactive accuracy charts</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {REPORT_FIGURES.map((fig) => (
            <div
              key={fig.id}
              onClick={() => setActiveFigure(fig)}
              className="card-obsidian card-obsidian-interactive rounded-lg p-5 flex flex-col justify-between cursor-pointer group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-[15px] font-semibold theme-text-primary">{fig.title}</h3>
                  <span className="inline-flex items-center gap-1 text-[11.5px] theme-text-muted group-hover:text-sky-500 transition-colors">
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Zoom</span>
                  </span>
                </div>

                <div className="report-figure-frame rounded-md overflow-hidden p-2 mb-3">
                  <img
                    src={fig.src}
                    alt={fig.title}
                    loading="lazy"
                    className="report-figure-img w-full h-auto max-h-[280px] object-contain mx-auto"
                  />
                </div>
              </div>

              <p className="text-[13px] theme-text-secondary leading-relaxed">{fig.caption}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 5. 8 Simple Inputs + Limitations + Team */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-obsidian rounded-lg p-6">
          <h2 className="text-[17px] font-semibold theme-text-primary mb-1">The 8 Clues Used</h2>
          <p className="text-[12.5px] theme-text-secondary mb-4">
            Only past readings and clock info are used — never future data.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left border-collapse text-[13px] num-tabular">
              <thead>
                <tr className="border-b theme-border theme-text-muted text-[12px]">
                  <th className="py-2.5 pr-3 font-medium">Clue</th>
                  <th className="py-2.5 px-3 font-medium">Unit</th>
                  <th className="py-2.5 px-3 font-medium">What It Means</th>
                  <th className="py-2.5 pl-3 font-medium">Weight</th>
                </tr>
              </thead>
              <tbody>
                {features.map((f) => {
                  const plain = PLAIN_FEATURE_INFO[f.name];
                  return (
                    <tr key={f.name} className="border-b theme-border">
                      <td className="py-3 pr-3 font-semibold theme-text-primary">
                        {plain ? plain.title : f.name}
                        <span className="block text-[11px] font-mono font-normal theme-text-muted">
                          {f.name}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono theme-text-muted">{f.unit}</td>
                      <td className="py-3 px-3 theme-text-secondary">
                        {plain ? plain.simpleDesc : f.description}
                      </td>
                      <td className="py-3 pl-3 font-mono text-sky-600 dark:text-sky-400 font-medium">
                        {f.importance !== null && f.importance !== undefined
                          ? `${(f.importance * 100).toFixed(1)}%`
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="card-obsidian rounded-lg p-6">
            <h2 className="text-[17px] font-semibold theme-text-primary mb-3">Good to Know (Limits)</h2>
            <ul className="space-y-2.5 text-[13.5px] theme-text-secondary leading-[1.6]">
              {PLAIN_LIMITS.map((item) => (
                <li key={item} className="card-inset rounded-md p-3">
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="card-obsidian rounded-lg p-6">
            <h2 className="text-[16px] font-semibold theme-text-primary mb-2">Research Team</h2>
            <p className="text-[13.5px] theme-text-secondary leading-[1.6]">
              Dharamraj Prasad Yadav, Yash Kumar, and Saurabh Kumar — MCA (2025–27), School of
              Computer Applications &amp; Technology, Galgotias University, supervised by Dr. Amit
              Kumar Pandey.
            </p>
            <div className="mt-4 flex flex-wrap gap-4 text-[13px] font-medium">
              <Link
                href="/intelligence"
                className="inline-flex items-center gap-1 theme-text-primary hover:opacity-75 transition-opacity"
              >
                <span>Open Prediction Studio</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/telemetry"
                className="inline-flex items-center gap-1 theme-text-secondary hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                <span>Explore Past Data</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen Figure Lightbox Popup */}
      {activeFigure && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          onClick={() => setActiveFigure(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeFigure.title}
        >
          <div
            className="w-full max-w-5xl rounded-lg border theme-border p-5 sm:p-6 shadow-2xl animate-modal-in max-h-[92vh] flex flex-col"
            style={{ background: "var(--bg-modal)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b theme-border">
              <div>
                <h3 className="text-lg font-semibold theme-text-primary">{activeFigure.title}</h3>
                <p className="text-[13px] theme-text-secondary mt-0.5">{activeFigure.caption}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveFigure(null)}
                className="p-1.5 rounded-md card-inset theme-text-muted hover:text-slate-950 dark:hover:text-white cursor-pointer"
                aria-label="Close figure"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 overflow-auto rounded-md report-figure-frame p-3">
              <img
                src={activeFigure.src}
                alt={activeFigure.title}
                className="report-figure-img w-full h-auto max-h-[70vh] object-contain mx-auto"
              />
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
