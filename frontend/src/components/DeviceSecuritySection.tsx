"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export default function DeviceSecuritySection() {
  return (
    <section
      id="telemetry"
      className="w-full py-20 sm:py-28 px-6 sm:px-12 border-t theme-border select-none"
    >
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-[340px] card-obsidian card-obsidian-interactive rounded-lg p-5">
              <div className="flex items-center justify-between text-[11.5px] theme-text-muted pb-3 border-b theme-border">
                <span className="font-mono">6:00 PM → 7:00 PM</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-subtle" />
                  HIGH USAGE
                </span>
              </div>

              <div className="py-4">
                <span className="text-[11.5px] theme-text-muted block">
                  Estimated Next-Hour Power (±0.32 kW)
                </span>
                <div className="flex items-baseline gap-2 mt-1 num-tabular">
                  <span className="text-[34px] font-semibold theme-text-primary tracking-tight">1.58</span>
                  <span className="text-sm font-mono theme-text-secondary">kW</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-[11.5px] font-mono num-tabular">
                <div className="card-inset rounded-md p-2.5">
                  <span className="theme-text-muted block">Right Now</span>
                  <span className="theme-text-primary font-semibold">1.25 kW</span>
                </div>
                <div className="card-inset rounded-md p-2.5">
                  <span className="theme-text-muted block">24h Average</span>
                  <span className="theme-text-primary font-semibold">1.22 kW</span>
                </div>
                <div className="card-inset rounded-md p-2.5">
                  <span className="theme-text-muted block">Likely Range</span>
                  <span className="theme-text-primary font-semibold">1.25–1.90 kW</span>
                </div>
                <div className="card-inset rounded-md p-2.5">
                  <span className="theme-text-muted block">Window</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Next Hour</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <h3 className="theme-text-primary font-semibold text-2xl sm:text-[32px] tracking-tight mb-4">
              Avoid High Electricity Spikes Before They Start
            </h3>
            <p className="theme-text-secondary text-[15px] sm:text-[16px] leading-[1.65] mb-6 font-normal max-w-xl">
              See whether the next hour is likely to jump above your current usage so you can delay
              heavy appliances like washing machines or water heaters.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/intelligence"
                className="group btn-primary-pill inline-flex items-center gap-2 text-[13px] font-medium pl-4 pr-1.5 py-1.5 rounded-md"
              >
                <span>Try Predictor</span>
                <span className="w-6 h-6 rounded btn-primary-chip flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                  <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
                </span>
              </Link>

              <Link
                href="/telemetry"
                className="text-[13.5px] font-medium theme-text-secondary hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Browse 4 years of hourly readings →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
