"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import Header from "./Header";
import { HealthResponse, mlApi } from "@/lib/api";

interface PageShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export default function PageShell({
  title,
  subtitle,
  children,
}: PageShellProps) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [apiOffline, setApiOffline] = useState(false);
  const [checking, setChecking] = useState(true);

  const checkHealth = async () => {
    setChecking(true);
    try {
      const res = await mlApi.getHealth();
      setHealth(res);
      setApiOffline(false);
    } catch {
      setHealth(null);
      setApiOffline(true);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    mlApi
      .getHealth()
      .then((res) => {
        if (cancelled) return;
        setHealth(res);
        setApiOffline(false);
      })
      .catch(() => {
        if (cancelled) return;
        setHealth(null);
        setApiOffline(true);
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen theme-canvas smoky-backdrop flex flex-col">
      <Header variant="page" />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 sm:px-10 py-10 sm:py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 mb-8 border-b theme-border">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold theme-text-primary tracking-tight">
              {title}
            </h1>
            <p className="mt-2 theme-text-secondary text-[15px] max-w-2xl leading-[1.6]">
              {subtitle}
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-2.5">
            {checking ? (
              <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md card-inset text-[12px] theme-text-secondary">
                Checking ML API…
              </span>
            ) : apiOffline ? (
              <button
                type="button"
                onClick={checkHealth}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[12px] font-medium hover:bg-amber-500/20 transition-colors cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>ML API Offline</span>
                <RefreshCw className="w-3 h-3 opacity-75" />
              </button>
            ) : health?.model_loaded ? (
              <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-[12px] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Tuned RF Model Ready</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[12px] font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Model Unavailable (503 Mode)</span>
              </span>
            )}
          </div>
        </div>

        {apiOffline && (
          <div className="mb-8 card-obsidian border-amber-500/35 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-[14.5px] font-semibold theme-text-primary">
                  FastAPI ML Service is not running on port 8000
                </h2>
                <p className="text-[13px] theme-text-secondary mt-1">
                  Start it inside <code className="font-mono theme-text-primary">ml-service/</code> to enable live predictions and data charts:
                </p>
                <pre className="mt-2 text-[12px] font-mono text-emerald-700 dark:text-emerald-400 card-inset rounded-lg px-3 py-1.5 overflow-x-auto">
                  python start.py --serve
                </pre>
              </div>
            </div>
            <button
              type="button"
              onClick={checkHealth}
              className="shrink-0 btn-primary-pill px-4 py-2 rounded-md text-[13px] font-semibold cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        )}

        {children}
      </main>

      <footer className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 py-8 border-t theme-border flex flex-col sm:flex-row items-center justify-between gap-4 text-[12.5px] theme-text-muted">
        <div className="flex items-center gap-2">
          <Link href="/" className="theme-text-primary font-semibold text-[15px]">
            next-hour.
          </Link>
          <span>· Tuned Random Forest STLF</span>
        </div>
        <nav className="flex flex-wrap items-center gap-6">
          <Link href="/intelligence" className="hover:text-slate-950 dark:hover:text-white transition-colors">
            Predict
          </Link>
          <Link href="/telemetry" className="hover:text-slate-950 dark:hover:text-white transition-colors">
            Past Data
          </Link>
          <Link href="/evaluations" className="hover:text-slate-950 dark:hover:text-white transition-colors">
            Accuracy
          </Link>
          <Link href="/research" className="hover:text-slate-950 dark:hover:text-white transition-colors">
            About
          </Link>
        </nav>
      </footer>
    </div>
  );
}
