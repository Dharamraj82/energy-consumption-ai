"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import MountainHeroBackground from "./MountainHeroBackground";

export default function HeroSection() {
  return (
    <section
      id="overview"
      className="relative w-full min-h-screen flex flex-col items-center justify-center px-6 sm:px-10 overflow-hidden bg-transparent select-none"
    >
      <MountainHeroBackground />

      <div className="relative z-10 max-w-4xl mx-auto w-full flex flex-col items-center text-center py-24 sm:py-20">
        <h1 className="font-semibold text-slate-900 dark:text-white tracking-[-0.025em] text-[32px] sm:text-5xl lg:text-[62px] leading-[1.12] text-center dark:drop-shadow-[0_6px_28px_rgba(0,0,0,0.55)]">
          <span className="block">Predict Next Hour&apos;s</span>
          <span className="block">Home Electricity Usage</span>
        </h1>

        <p className="mt-5 text-slate-700 dark:text-white/80 text-[15.5px] sm:text-[17px] max-w-xl leading-[1.6] font-normal">
          Pick a real past day or enter your recent meter readings to see how much power a home will
          use next hour.
        </p>

        <div className="mt-8 sm:mt-9 w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-3.5">
          <Link
            href="/intelligence"
            className="group btn-primary-pill inline-flex items-center justify-center gap-2.5 text-[13.5px] font-medium pl-4 pr-2 py-2.5 sm:py-2 rounded-md"
          >
            <span>Try Predictor</span>
            <span className="w-6 h-6 rounded btn-primary-chip flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
          </Link>

          <Link
            href="/evaluations"
            className="inline-flex items-center justify-center gap-1.5 text-[13.5px] font-medium text-slate-800 dark:text-white/85 hover:text-slate-950 dark:hover:text-white px-4 py-2.5 sm:py-2 rounded-md border border-slate-900/15 dark:border-white/20 bg-white/75 dark:bg-black/30 hover:bg-white dark:hover:border-white/40 hover:-translate-y-0.5 transition-all duration-200"
          >
            <span>See Accuracy</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
