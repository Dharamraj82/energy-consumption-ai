"use client";

import React, { useEffect, useState } from "react";
import PageShell from "@/components/PageShell";
import { MultiSeriesLineChart } from "@/components/Charts";
import {
  FeatureImportanceResponse,
  mlApi,
  ModelComparisonResponse,
  TestPredictionsResponse,
  TuningResultsResponse,
} from "@/lib/api";

const FEATURE_NAMES: Record<string, string> = {
  lag_1: "Using Right Now",
  hour: "Time of Day",
  lag_24: "Same Hour Yesterday",
  rolling_mean_24h: "Last 24-Hour Average",
  lag_2: "1 Hour Ago",
  lag_3: "2 Hours Ago",
  rolling_mean_3h: "Last 3-Hour Average",
  day_of_week: "Day of Week",
};

const MODEL_NAMES: Record<string, string> = {
  random_forest_tuned: "Smart Tree AI (Tuned Random Forest)",
  random_forest_default: "Untuned Tree Model",
  linear_regression: "Simple Trend Line",
  persistence_baseline: "\"Same as Now\" Guess",
};

export default function EvaluationsPage() {
  const [comparison, setComparison] = useState<ModelComparisonResponse | null>(null);
  const [tuning, setTuning] = useState<TuningResultsResponse | null>(null);
  const [predictions, setPredictions] = useState<TestPredictionsResponse | null>(null);
  const [importance, setImportance] = useState<FeatureImportanceResponse | null>(null);
  const [offset, setOffset] = useState(0);
  const [showPersistence, setShowPersistence] = useState(true);
  const [showLinear, setShowLinear] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      mlApi.getModelComparison(),
      mlApi.getTuningResults(),
      mlApi.getFeatureImportance().catch(() => null),
    ])
      .then(([comp, tune, fi]) => {
        setComparison(comp);
        setTuning(tune);
        setImportance(fi);
      })
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : "Failed to load metrics."));
  }, []);

  useEffect(() => {
    mlApi
      .getTestPredictions(offset, 168, 1)
      .then(setPredictions)
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : "Failed to load predictions."));
  }, [offset]);

  return (
    <PageShell
      title="Model Accuracy & Results"
      subtitle="See how closely our AI matched real home electricity usage across 5,185 unseen hours."
    >
      {errorMsg && (
        <div className="mb-6 rounded-lg bg-red-500/12 border border-red-500/35 p-4 text-[13px] text-red-700 dark:text-red-200">
          {errorMsg}
        </div>
      )}

      {comparison && (
        <div className="card-obsidian rounded-lg p-6 mb-8 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-[17px] font-semibold theme-text-primary">How Accurate Is Each Method?</h2>
              <p className="text-[13px] theme-text-secondary">
                Selected the approach with the lowest average error during tuning checks.
              </p>
            </div>
            <span className="text-[12px] font-mono theme-text-muted">
              Checked on {(comparison.evaluation_samples.test_samples ?? 5185).toLocaleString()} unseen hours
            </span>
          </div>

          <table className="w-full min-w-[640px] text-left border-collapse text-[13.5px] num-tabular">
            <thead>
              <tr className="border-b theme-border theme-text-muted text-[12px]">
                <th className="py-3 pr-4 font-medium">Method</th>
                <th className="py-3 px-3 font-medium">Tuning Error</th>
                <th className="py-3 px-3 font-medium">Real Test Error</th>
                <th className="py-3 px-3 font-medium">Spike Error</th>
                <th className="py-3 px-3 font-medium">Routine Match</th>
                <th className="py-3 px-3 font-medium">Improvement</th>
                <th className="py-3 pl-3 font-medium">File Size</th>
              </tr>
            </thead>
            <tbody>
              {comparison.models.map((m) => (
                <tr
                  key={m.model_key}
                  className={`border-b theme-border ${
                    m.is_selected ? "bg-emerald-500/[0.08]" : ""
                  }`}
                >
                  <td className="py-3.5 pr-4 font-semibold theme-text-primary">
                    {MODEL_NAMES[m.model_key] ?? m.display_name}
                    {m.is_selected && (
                      <span className="ml-2 text-[10.5px] px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                        Best Pick
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-3 font-mono theme-text-secondary">
                    ±{m.validation_mae_kw?.toFixed(2)} kW
                  </td>
                  <td className="py-3.5 px-3 font-mono font-semibold theme-text-primary">
                    ±{m.test_mae_kw.toFixed(2)} kW
                  </td>
                  <td className="py-3.5 px-3 font-mono theme-text-secondary">
                    ±{m.test_rmse_kw.toFixed(2)} kW
                  </td>
                  <td className="py-3.5 px-3 font-mono theme-text-secondary">
                    {(m.test_r2 * 100).toFixed(1)}%
                  </td>
                  <td className="py-3.5 px-3 font-mono text-emerald-600 dark:text-emerald-400">
                    {m.mae_reduction_vs_persistence_pct > 0
                      ? `${m.mae_reduction_vs_persistence_pct.toFixed(1)}% closer`
                      : "Starting point"}
                  </td>
                  <td className="py-3.5 pl-3 font-mono theme-text-muted">
                    {m.model_size_mb ? `${m.model_size_mb} MB` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {predictions && (
        <div className="card-obsidian rounded-lg p-6 mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-[17px] font-semibold theme-text-primary">
                AI Guess vs. Real Usage (1-Week View)
              </h2>
              <p className="text-[13px] theme-text-secondary">
                Hover the chart to compare predictions hour by hour · Avg error this week: ±
                {Number(predictions.summary.mae_kw).toFixed(2)} kW
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[12.5px]">
              <label className="inline-flex items-center gap-1.5 theme-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPersistence}
                  onChange={(e) => setShowPersistence(e.target.checked)}
                  className="accent-sky-500"
                />
                Same-as-Now Guess
              </label>
              <label className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showLinear}
                  onChange={(e) => setShowLinear(e.target.checked)}
                  className="accent-amber-500"
                />
                Simple Trend Line
              </label>
            </div>
          </div>

          <MultiSeriesLineChart
            data={predictions.records.map((r) => ({
              label: r.timestamp,
              actual: r.actual_kw,
              tunedRf: r.pred_tuned_rf_kw,
              persistence: r.pred_persistence_kw ?? undefined,
              linear: r.pred_linear_regression_kw ?? undefined,
            }))}
            showTuned={true}
            showPersistence={showPersistence}
            showLinear={showLinear}
          />

          <div className="mt-5 pt-4 border-t theme-border flex items-center justify-between text-[12.5px] theme-text-secondary num-tabular">
            <span>
              Week offset {offset} ({predictions.returned} of{" "}
              {predictions.total_samples.toLocaleString()} test hours)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - 168))}
                className="px-3 py-1.5 rounded-lg card-inset theme-text-primary disabled:opacity-35 cursor-pointer"
              >
                Prev Week
              </button>
              <button
                type="button"
                disabled={offset + predictions.returned >= predictions.total_samples}
                onClick={() => setOffset(offset + 168)}
                className="px-3 py-1.5 rounded-lg card-inset theme-text-primary disabled:opacity-35 cursor-pointer"
              >
                Next Week
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {importance && (
          <div className="lg:col-span-5 card-obsidian rounded-lg p-6">
            <h2 className="text-[17px] font-semibold theme-text-primary mb-1">
              Which Clues Matter Most
            </h2>
            <p className="text-[13px] theme-text-secondary mb-5">
              How strongly each of the 8 inputs shapes the next-hour forecast.
            </p>
            <div className="space-y-3.5 num-tabular">
              {importance.features.map((f) => (
                <div key={f.feature}>
                  <div className="flex justify-between text-[12.5px] mb-1">
                    <span className="theme-text-primary font-medium">
                      {FEATURE_NAMES[f.feature] ?? f.feature}
                    </span>
                    <span className="font-mono theme-text-secondary">
                      {f.importance_pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full card-inset overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-500"
                      style={{ width: `${Math.min(100, f.importance_pct * 1.4)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tuning && (
          <div className="lg:col-span-7 card-obsidian rounded-lg p-6 overflow-x-auto">
            <h2 className="text-[17px] font-semibold theme-text-primary mb-1">
              20 Settings We Tested
            </h2>
            <p className="text-[13px] theme-text-secondary mb-4">
              Setting #{tuning.best_candidate_id} won with the lowest error (staying steady without
              overreacting to short spikes).
            </p>
            <div className="max-h-[340px] overflow-y-auto pr-1">
              <table className="w-full min-w-[460px] text-left border-collapse text-[12.5px] font-mono num-tabular">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] theme-text-muted">
                  <tr className="border-b theme-border">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 px-2">Trees</th>
                    <th className="py-2 px-2">Max Depth</th>
                    <th className="py-2 px-2">Min Group</th>
                    <th className="py-2 px-2">Avg Error</th>
                    <th className="py-2 pl-2">Match</th>
                  </tr>
                </thead>
                <tbody>
                  {tuning.trials.map((t) => (
                    <tr
                      key={t.candidate_id}
                      className={`border-b theme-border ${
                        t.is_best
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                          : "theme-text-secondary"
                      }`}
                    >
                      <td className="py-2 pr-2">{t.candidate_id}</td>
                      <td className="py-2 px-2">{t.n_estimators}</td>
                      <td className="py-2 px-2">{t.max_depth}</td>
                      <td className="py-2 px-2">{t.min_samples_leaf}</td>
                      <td className="py-2 px-2">±{t.val_mae.toFixed(2)} kW</td>
                      <td className="py-2 pl-2">{(t.val_r2 * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
