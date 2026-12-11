"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

const FOOTER_NAV = [
  { label: "Predict", href: "/intelligence" },
  { label: "Past Data", href: "/telemetry" },
  { label: "Accuracy", href: "/evaluations" },
  { label: "About", href: "/research" },
];

export default function CTAFooterSection() {
  return (
    <section className="w-full px-6 sm:px-12 pt-10 pb-12 border-t theme-border select-none">
      <div className="max-w-6xl mx-auto flex flex-col gap-10">
        <div className="card-obsidian rounded-lg p-8 sm:p-14 text-center overflow-hidden">
          <h2 className="theme-text-primary font-semibold text-2xl sm:text-4xl tracking-tight mb-3">
            Ready to See It in Action?
          </h2>
          <p className="theme-text-secondary text-[15px] max-w-md mx-auto mb-7">
            Pick a real past day or move a few sliders to see next-hour electricity usage in seconds.
          </p>
          <Link
            href="/intelligence"
            className="group btn-primary-pill inline-flex items-center gap-2.5 text-[13.5px] font-medium pl-4 pr-1.5 py-1.5 rounded-md"
          >
            <span>Start Predicting</span>
            <span className="w-6 h-6 rounded btn-primary-chip flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
          </Link>
        </div>

        <footer className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 text-[12.5px] theme-text-muted">
          <div className="flex items-center gap-2.5">
            <Link href="/" className="theme-text-primary font-semibold text-base">
              next-hour.
            </Link>
            <span>· Home Electricity Consumption Predictor</span>
          </div>

          <nav className="flex flex-wrap items-center gap-6">
            {FOOTER_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </footer>
      </div>
    </section>
  );
}
