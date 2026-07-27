import React, { useEffect, useState } from 'react';
import { RiskBands } from '../types/api';

interface ThresholdGaugeProps {
  probability: number; // 0..1
  threshold: number; // e.g. 0.2537
  bands: RiskBands;
  baselinePrevalence: number; // e.g. 0.349
  band: 'low' | 'elevated' | 'high';
}

export const ThresholdGauge: React.FC<ThresholdGaugeProps> = ({
  probability,
  threshold,
  bands,
  baselinePrevalence,
  band,
}) => {
  const [markerPos, setMarkerPos] = useState(0);

  // Animate marker on load
  useEffect(() => {
    const timer = setTimeout(() => {
      setMarkerPos(Math.max(0, Math.min(100, probability * 100)));
    }, 100);
    return () => clearTimeout(timer);
  }, [probability]);

  const probPercent = (probability * 100).toFixed(1);
  const thresholdPercent = (threshold * 100).toFixed(1);
  const prevPercent = (baselinePrevalence * 100).toFixed(1);

  const elevatedPercent = (bands.elevated_from * 100).toFixed(1);
  const highPercent = (bands.high_from * 100).toFixed(1);

  const markerColorClass =
    band === 'high'
      ? 'bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.6)]'
      : band === 'elevated'
      ? 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.6)]'
      : 'bg-teal-400 shadow-[0_0_12px_rgba(45,212,191,0.6)]';

  return (
    <div
      role="region"
      aria-label="Clinical Decision Threshold Gauge"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Calibrated Score vs Decision Threshold
        </h3>
        <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          Patient Probability: <strong className="text-slate-900 dark:text-slate-100 font-bold">{probPercent}%</strong>
        </span>
      </div>

      {/* Main Gauge Track Container */}
      <div className="relative pt-6 pb-2 my-2">
        {/* Background Track with Color Bands */}
        <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800/90 rounded-full flex overflow-hidden relative">
          {/* Low Risk Zone */}
          <div
            style={{ width: `${bands.elevated_from * 100}%` }}
            className="h-full bg-teal-100 dark:bg-teal-900/40 border-r border-teal-300 dark:border-teal-700/40"
            title={`Low Risk Zone (0% - ${elevatedPercent}%)`}
          />
          {/* Elevated Risk Zone */}
          <div
            style={{
              width: `${(bands.high_from - bands.elevated_from) * 100}%`,
            }}
            className="h-full bg-amber-100 dark:bg-amber-900/40 border-r border-amber-300 dark:border-amber-600/40"
            title={`Elevated Risk Zone (${elevatedPercent}% - ${highPercent}%)`}
          />
          {/* High Risk Zone */}
          <div
            style={{ width: `${(1 - bands.high_from) * 100}%` }}
            className="h-full bg-rose-100 dark:bg-rose-900/40"
            title={`High Risk Zone (${highPercent}% - 100%)`}
          />
        </div>

        {/* Screening Decision Threshold Vertical Line */}
        <div
          style={{ left: `${threshold * 100}%` }}
          className="absolute top-3 bottom-1 z-10 w-px bg-slate-900 dark:bg-white"
        >
          <span className="absolute -top-5 left-0 -translate-x-1/2 text-[9px] uppercase font-bold text-slate-900 dark:text-slate-200 whitespace-nowrap bg-white/90 dark:bg-slate-900/90 px-1 rounded border border-slate-200 dark:border-slate-800">
            Threshold {thresholdPercent}%
          </span>
        </div>

        {/* Cohort Baseline Prevalence Line */}
        <div
          style={{ left: `${baselinePrevalence * 100}%` }}
          className="absolute top-3 bottom-1 z-10 w-px border-l border-dashed border-slate-400 dark:border-slate-500"
        >
          <span className="absolute -top-5 left-0 -translate-x-1/2 text-[9px] uppercase text-slate-500 whitespace-nowrap bg-white/90 dark:bg-slate-900/90 px-1 rounded">
            Cohort Avg {prevPercent}%
          </span>
        </div>

        {/* Animated Patient Probability Marker */}
        <div
          style={{
            left: `${markerPos}%`,
            transition: 'left 800ms cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
          className="absolute top-3.5 z-20 -ml-1 flex flex-col items-center"
        >
          <div className={`h-4 w-2 rounded-sm ${markerColorClass}`} />
          <div className="mt-1 whitespace-nowrap rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white dark:bg-slate-100 dark:text-slate-900 shadow-md">
            {probPercent}%
          </div>
        </div>
      </div>

      {/* Legend & Band Range Key */}
      <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 mt-4 text-center text-[10px] uppercase tracking-wider font-mono dark:border-slate-800">
        <div className="flex flex-col items-center">
          <span className="font-bold text-teal-600 dark:text-teal-400">
            Low Risk
          </span>
          <span className="text-slate-500">&lt; {elevatedPercent}%</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="font-bold text-amber-600 dark:text-amber-400">
            Elevated Risk
          </span>
          <span className="text-slate-500">
            {elevatedPercent}% - {highPercent}%
          </span>
        </div>
        <div className="flex flex-col items-center">
          <span className="font-bold text-rose-600 dark:text-rose-400">
            High Risk
          </span>
          <span className="text-slate-500">&gt; {highPercent}%</span>
        </div>
      </div>
    </div>
  );
};
