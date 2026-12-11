"use client";

import React from "react";
import Link from "next/link";
import { Clock, SlidersHorizontal, Zap, ChevronRight } from "lucide-react";

const CARDS = [
  {
    icon: Clock,
    title: "Learns Daily Habits",
    description:
      "Looks at your recent meter readings, yesterday at the same hour, and the time of day to spot everyday routines.",
    label: "Data Checked",
    value: "4 Years Hourly",
    valueColor: "theme-text-primary",
    href: "/telemetry",
  },
  {
    icon: SlidersHorizontal,
    title: "Steady & Reliable",
    description:
      "Tested on 20 different settings so one short spike from a kettle or oven won't throw off the next-hour estimate.",
    label: "Typical Error",
    value: "±0.32 kW",
    valueColor: "text-emerald-600 dark:text-emerald-400",
    href: "/evaluations",
  },
  {
    icon: Zap,
    title: "Fast & Simple to Use",
    description:
      "Works right away in your browser — no account, signup, or complicated setup required.",
    label: "Model Size",
    value: "Fast & Compact",
    valueColor: "text-sky-600 dark:text-sky-400",
    href: "/intelligence",
  },
];

export default function KeyFeaturesSection() {
  return (
    <section
      id="benchmarks"
      className="w-full py-20 sm:py-28 px-6 sm:px-12 border-t theme-border select-none"
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-14 sm:mb-16">
          <h2 className="theme-text-primary font-semibold text-3xl sm:text-4xl tracking-tight">
            Built on Real Home Meter Readings
          </h2>
          <p className="mt-3 theme-text-secondary text-[15px] max-w-lg mx-auto font-normal">
            Over 2 million minute-by-minute readings cleaned into 34,589 hourly snapshots.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className="card-obsidian card-obsidian-interactive rounded-lg p-6 flex flex-col justify-between group"
              >
                <div>
                  <div className="w-9 h-9 rounded-md card-inset flex items-center justify-center theme-text-primary mb-5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="theme-text-primary font-semibold text-[18px] tracking-tight mb-2 flex items-center justify-between">
                    <span>{card.title}</span>
                    <ChevronRight className="w-4 h-4 theme-text-muted group-hover:translate-x-0.5 transition-transform" />
                  </h3>
                  <p className="theme-text-secondary text-[14px] leading-[1.6]">
                    {card.description}
                  </p>
                </div>

                <div className="pt-5 border-t theme-border mt-6 flex justify-between items-center text-[12px] font-mono theme-text-muted num-tabular">
                  <span>{card.label}</span>
                  <span className={`${card.valueColor} font-semibold`}>{card.value}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
