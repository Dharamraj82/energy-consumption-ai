"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { ChevronRight, Check, Activity, Layers } from "lucide-react";

const BENCHMARK_ROWS = [
  {
    name: "Smart Tree AI (Best)",
    meta: "Balanced trees · fast & accurate",
    mae: "±0.32 kW off on avg",
    delta: "13.1% closer",
    highlight: true,
    iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    symbol: "AI",
  },
  {
    name: "Untuned Tree Model",
    meta: "Overreacts to spikes · large file",
    mae: "±0.33 kW off on avg",
    delta: "11.9% closer",
    highlight: false,
    iconBg: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
    symbol: "T0",
  },
  {
    name: "Simple Trend Line",
    meta: "Basic straight-line formula",
    mae: "±0.36 kW off on avg",
    delta: "3.5% closer",
    highlight: false,
    iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    symbol: "LN",
  },
  {
    name: "\"Same as Now\" Guess",
    meta: "Assumes next hour matches right now",
    mae: "±0.37 kW off on avg",
    delta: "Baseline",
    highlight: false,
    iconBg: "bg-slate-500/15 theme-text-secondary border-slate-500/20",
    symbol: "B0",
  },
];

export default function IntelligenceStickySection() {
  const [activeTab, setActiveTab] = useState<"forecast" | "evaluation">("forecast");
  const forecastRef = useRef<HTMLDivElement>(null);
  const evaluationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        if (evaluationRef.current) {
          const evalRect = evaluationRef.current.getBoundingClientRect();
          setActiveTab(evalRect.top <= window.innerHeight * 0.5 ? "evaluation" : "forecast");
        }
        ticking = false;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <section
      id="intelligence"
      className="relative w-full py-24 sm:py-32 px-6 sm:px-12 select-none"
    >
      <div className="max-w-4xl mx-auto text-center mb-20 sm:mb-24">
        <h2
          className="theme-text-primary font-semibold tracking-[-0.025em] leading-[1.12]"
          style={{ fontSize: "clamp(32px, 4.5vw, 52px)" }}
        >
          Smart Hourly Electricity Estimates
        </h2>
        <p className="mt-4 theme-text-secondary text-[15.5px] sm:text-[17px] leading-[1.6] max-w-2xl mx-auto font-normal">
          Uses the last 24 hours of home meter readings and the time of day to estimate power usage
          for the next hour.
        </p>
      </div>

      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-16 items-start">
          {/* Left Column */}
          <div className="lg:col-span-5 flex flex-col gap-8 sm:gap-10 lg:gap-40 py-2 lg:py-4">
            <div
              ref={forecastRef}
              onClick={() => setActiveTab("forecast")}
              className={`cursor-pointer transition-opacity duration-300 ${
                activeTab === "forecast" ? "opacity-100" : "opacity-45 hover:opacity-75"
              }`}
            >
              <Link href="/intelligence" className="inline-flex items-center gap-2 mb-3 group">
                <h3 className="theme-text-primary font-semibold text-2xl sm:text-[28px] tracking-tight">
                  Easy Usage Predictor
                </h3>
                <ChevronRight className="w-5 h-5 theme-text-secondary stroke-[2.2] group-hover:translate-x-1 transition-transform" />
              </Link>
              <p className="theme-text-secondary text-[15px] leading-[1.65] font-normal max-w-sm">
                Pick a real past day or move a few simple sliders to see if the next hour will be
                quiet, normal, or busy.
              </p>
              <Link
                href="/intelligence"
                className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium theme-text-primary hover:opacity-75 transition-opacity"
              >
                <span>Try the predictor</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div
              ref={evaluationRef}
              onClick={() => setActiveTab("evaluation")}
              className={`cursor-pointer transition-opacity duration-300 ${
                activeTab === "evaluation" ? "opacity-100" : "opacity-45 hover:opacity-75"
              }`}
            >
              <Link href="/evaluations" className="inline-flex items-center gap-2 mb-3 group">
                <h3 className="theme-text-primary font-semibold text-2xl sm:text-[28px] tracking-tight">
                  Proven on Real Homes
                </h3>
                <ChevronRight className="w-5 h-5 theme-text-secondary stroke-[2.2] group-hover:translate-x-1 transition-transform" />
              </Link>
              <p className="theme-text-secondary text-[15px] leading-[1.65] font-normal max-w-sm">
                Tested on 5,185 real hours it never trained on — staying 13.1% closer than simply
                guessing &ldquo;same as right now&rdquo;.
              </p>
              <Link
                href="/evaluations"
                className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium theme-text-primary hover:opacity-75 transition-opacity"
              >
                <span>See accuracy charts</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Right Column: Sticky 3D Matte Card on desktop */}
          <div className="lg:col-span-7 lg:sticky lg:top-28 xl:top-32 z-20">
            <div className="relative w-full max-w-[520px] mx-auto">
              <div className="isometric-card">
                {activeTab === "forecast" && (
                  <div className="card-obsidian rounded-lg p-5 sm:p-6">
                    <div className="flex items-center justify-between pb-3.5 mb-4 border-b theme-border text-[12px] font-medium theme-text-secondary">
                      <span className="inline-flex items-center gap-2">
                        <Activity className="w-3.5 h-3.5 text-emerald-500" />
                        Accuracy Test (5,185 Real Hours)
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold num-tabular">
                        13.1% smaller error
                      </span>
                    </div>

                    <div className="space-y-2">
                      {BENCHMARK_ROWS.map((row) => (
                        <div
                          key={row.name}
                          className={`rounded-md px-3.5 py-2.5 flex items-center justify-between border transition-colors ${
                            row.highlight
                              ? "card-inset border-emerald-500/35"
                              : "card-inset opacity-90"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-7 h-7 rounded border flex items-center justify-center text-[10.5px] font-semibold tracking-tight ${row.iconBg}`}
                            >
                              {row.symbol}
                            </div>
                            <div>
                              <span className="block text-[13.5px] font-semibold theme-text-primary">
                                {row.name}
                              </span>
                              <span className="block text-[11px] theme-text-muted">{row.meta}</span>
                            </div>
                          </div>

                          <div className="text-right num-tabular">
                            <span className="block text-[13px] font-semibold theme-text-primary">
                              {row.mae}
                            </span>
                            <span
                              className={`block text-[11px] font-medium ${
                                row.highlight
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "theme-text-muted"
                              }`}
                            >
                              {row.delta}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === "evaluation" && (
                  <div className="card-obsidian rounded-lg p-5 sm:p-6">
                    <div className="pb-3.5 mb-4 border-b theme-border">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold theme-text-primary tracking-tight">
                          <Layers className="w-3.5 h-3.5 text-sky-500" />
                          Accuracy &amp; Reliability Check
                        </span>
                        <span className="text-[11px] theme-text-muted font-mono">
                          Best Model
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-2.5 py-0.5 rounded border border-emerald-500/30 font-medium">
                          No Future Peeking
                        </span>
                        <span className="card-inset px-2.5 py-0.5 rounded theme-text-secondary">
                          4 Years Checked
                        </span>
                        <span className="card-inset px-2.5 py-0.5 rounded theme-text-secondary">
                          8 Simple Clues
                        </span>
                      </div>
                    </div>

                    <div className="card-inset rounded-md p-3.5 mb-3 grid grid-cols-3 gap-3 num-tabular">
                      <div>
                        <span className="block text-[11px] theme-text-muted">Avg Error</span>
                        <span className="text-[15px] font-semibold theme-text-primary">±0.32 kW</span>
                      </div>
                      <div>
                        <span className="block text-[11px] theme-text-muted">Spike Error</span>
                        <span className="text-[15px] font-semibold theme-text-primary">±0.47 kW</span>
                      </div>
                      <div>
                        <span className="block text-[11px] theme-text-muted">Routine Match</span>
                        <span className="text-[15px] font-semibold theme-text-primary">55.6%</span>
                      </div>
                    </div>

                    <div className="bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-[12px] font-medium px-3.5 py-2 rounded-md flex items-center justify-between mb-3">
                      <span>Tuned not to overreact to random spikes</span>
                      <Check className="w-4 h-4 shrink-0" />
                    </div>

                    <div className="card-inset rounded-md px-3.5 py-2 flex items-center justify-between text-[11px] theme-text-secondary font-mono num-tabular">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        All 48 safety checks passed
                      </span>
                      <span>88% smaller &amp; faster</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
