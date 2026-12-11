"use client";

import React from "react";
import Link from "next/link";
import { Home, LineChart, ChevronRight } from "lucide-react";

export default function BenefitSection() {
  return (
    <section
      id="benefits"
      className="w-full py-20 sm:py-28 px-6 sm:px-12 border-t theme-border select-none"
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-14 sm:mb-16">
          <h2 className="theme-text-primary font-semibold text-3xl sm:text-4xl tracking-tight">
            What You Can Do Here
          </h2>
          <p className="mt-3 theme-text-secondary text-[15px] max-w-lg mx-auto font-normal">
            Simple tools to plan everyday home electricity and view clear accuracy charts.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="card-obsidian card-obsidian-interactive rounded-lg p-7 flex flex-col justify-between min-h-[250px]">
            <div>
              <div className="w-9 h-9 rounded-md card-inset flex items-center justify-center theme-text-primary mb-5">
                <Home className="w-4 h-4" />
              </div>
              <h3 className="theme-text-primary font-semibold text-xl tracking-tight mb-2">
                For Everyday Home Planning
              </h3>
              <p className="theme-text-secondary text-[14.5px] leading-[1.65]">
                Pick a real past day or move simple sliders to see if the next hour will be Quiet,
                Normal, Busy, or Peak usage.
              </p>
            </div>
            <div className="pt-6">
              <Link
                href="/intelligence"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium theme-text-primary hover:opacity-75 transition-opacity"
              >
                <span>Try the Predictor</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="card-obsidian card-obsidian-interactive rounded-lg p-7 flex flex-col justify-between min-h-[250px]">
            <div>
              <div className="w-9 h-9 rounded-md card-inset flex items-center justify-center theme-text-primary mb-5">
                <LineChart className="w-4 h-4" />
              </div>
              <h3 className="theme-text-primary font-semibold text-xl tracking-tight mb-2">
                Check Past Data &amp; Accuracy
              </h3>
              <p className="theme-text-secondary text-[14.5px] leading-[1.65]">
                Explore 4 years of hourly readings, see which hours of the day use the most power,
                and inspect how close our predictions were to real readings.
              </p>
            </div>
            <div className="pt-6 flex items-center gap-5">
              <Link
                href="/telemetry"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium theme-text-primary hover:opacity-75 transition-opacity"
              >
                <span>Browse Past Data</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/evaluations"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium theme-text-secondary hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                <span>See Accuracy</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
