"use client";

import React from "react";

export default function MountainHeroBackground() {
  return (
    <div
      className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none z-0"
      style={{
        maskImage:
          "linear-gradient(to bottom, black 0%, black 48%, rgba(0, 0, 0, 0.55) 76%, transparent 100%)",
        WebkitMaskImage:
          "linear-gradient(to bottom, black 0%, black 48%, rgba(0, 0, 0, 0.55) 76%, transparent 100%)",
      }}
      aria-hidden="true"
    >
      {/* ── LIGHT MODE SKY: Soft Smoky Morning Mist ── */}
      <div
        className="absolute inset-0 w-full h-full dark:hidden"
        style={{
          background: `
            radial-gradient(ellipse 95% 65% at 50% 38%, rgba(255, 255, 255, 0.72) 0%, rgba(226, 232, 240, 0.45) 55%, rgba(203, 213, 225, 0.25) 100%),
            linear-gradient(180deg, #dbe2ec 0%, #e4e9f0 32%, #d5dde8 60%, #e6eaf0 82%, #eef0f4 100%)
          `,
        }}
      />

      {/* ── DARK MODE SKY: Atmospheric Twilight Dusk ── */}
      <div
        className="hidden dark:block absolute inset-0 w-full h-full"
        style={{
          background: `
            radial-gradient(ellipse 100% 70% at 50% 45%, rgba(142, 120, 116, 0.4) 0%, rgba(98, 83, 86, 0.25) 50%, rgba(35, 30, 34, 0.1) 80%, rgba(10, 10, 12, 0.8) 100%),
            linear-gradient(180deg, #534c4f 0%, #63585b 25%, #7a6b6d 45%, #504246 65%, #181418 80%, #07080b 100%)
          `,
        }}
      />

      {/* Subtle ambient texture */}
      <div className="hidden dark:block absolute inset-0 opacity-[0.03] bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />

      {/* ── LIGHT MODE MOUNTAINS: Soft Matte Slate Ridges ── */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full object-cover dark:hidden"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="lightDistant" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b9c4d4" />
            <stop offset="100%" stopColor="#dde3ec" />
          </linearGradient>
          <linearGradient id="lightMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#cfd8e4" />
          </linearGradient>
          <linearGradient id="lightFore" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="55%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#eef0f4" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="lightHillFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cbd5e1" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#eef0f4" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M0,580 L110,555 L240,568 L380,530 L490,545 L620,510 L730,525 L880,490 L980,515 L1090,485 L1210,510 L1340,490 L1440,515 L1440,900 L0,900 Z"
          fill="url(#lightDistant)"
          opacity="0.7"
        />
        <path
          d="M0,640 L80,615 L170,630 L280,590 L390,620 L480,570 L510,560 L570,595 L680,550 L710,520 L760,545 L840,580 L920,535 L1020,570 L1130,530 L1240,575 L1350,540 L1440,585 L1440,900 L0,900 Z"
          fill="url(#lightMid)"
          opacity="0.72"
        />
        <path
          d="M0,690 L60,670 L130,685 L210,650 L270,665 L350,620 L420,645 L490,590 L520,545 L545,550 L580,610 L630,635 L700,595 L750,620 L830,580 L880,605 L950,570 L1040,610 L1120,580 L1210,625 L1290,590 L1380,635 L1440,615 L1440,900 L0,900 Z"
          fill="url(#lightFore)"
          opacity="0.75"
        />
        <path
          d="M0,745 Q320,705 680,725 Q1080,745 1440,715 L1440,900 L0,900 Z"
          fill="url(#lightHillFade)"
        />
      </svg>

      {/* ── DARK MODE MOUNTAINS: Obsidian Dusk Ridges ── */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMax slice"
        className="hidden dark:block absolute inset-0 w-full h-full object-cover"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="skyHaze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8d6e68" stopOpacity="0" />
            <stop offset="45%" stopColor="#8d6e68" stopOpacity="0.28" />
            <stop offset="75%" stopColor="#4e3e42" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#0a0a0d" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="distantRidge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3d3337" />
            <stop offset="60%" stopColor="#251f24" />
            <stop offset="100%" stopColor="#120f14" />
          </linearGradient>
          <linearGradient id="midRidge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#282227" />
            <stop offset="50%" stopColor="#1a161b" />
            <stop offset="100%" stopColor="#0a090b" />
          </linearGradient>
          <linearGradient id="foregroundRidge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d191d" />
            <stop offset="40%" stopColor="#110f13" />
            <stop offset="100%" stopColor="#07080b" />
          </linearGradient>
          <linearGradient id="cragHighlight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(195, 160, 150, 0.22)" />
            <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
          </linearGradient>
          <linearGradient id="darkHillFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0e0d12" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#07080b" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect x="0" y="240" width="1440" height="360" fill="url(#skyHaze)" />
        <path
          d="M0,580 L110,555 L240,568 L380,530 L490,545 L620,510 L730,525 L880,490 L980,515 L1090,485 L1210,510 L1340,490 L1440,515 L1440,900 L0,900 Z"
          fill="url(#distantRidge)"
          opacity="0.65"
        />
        <path
          d="M0,610 Q360,570 720,600 T1440,580 L1440,680 L0,680 Z"
          fill="#47393d"
          opacity="0.18"
        />
        <path
          d="M0,640 L80,615 L170,630 L280,590 L390,620 L480,570 L510,560 L570,595 L680,550 L710,520 L760,545 L840,580 L920,535 L1020,570 L1130,530 L1240,575 L1350,540 L1440,585 L1440,900 L0,900 Z"
          fill="url(#midRidge)"
          opacity="0.85"
        />
        <path
          d="M340,680 L410,630 L470,610 L515,550 L535,530 L555,548 L580,575 L640,620 L710,650 L780,680 Z"
          fill="url(#cragHighlight)"
        />
        <path
          d="M0,690 L60,670 L130,685 L210,650 L270,665 L350,620 L420,645 L490,590 L520,545 L545,550 L580,610 L630,635 L700,595 L750,620 L830,580 L880,605 L950,570 L1040,610 L1120,580 L1210,625 L1290,590 L1380,635 L1440,615 L1440,900 L0,900 Z"
          fill="url(#foregroundRidge)"
        />
        <path
          d="M0,740 Q320,700 680,720 Q1080,740 1440,710 L1440,900 L0,900 Z"
          fill="url(#darkHillFade)"
        />
      </svg>

      {/* Bottom seamlessly masked into page .smoky-backdrop via container maskImage */}
    </div>
  );
}
