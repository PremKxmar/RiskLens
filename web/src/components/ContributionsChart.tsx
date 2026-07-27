import React from 'react';
import { Contribution } from '../types/api';

interface ContributionsChartProps {
  contributions: Contribution[];
  explanationNote: string;
}

export const ContributionsChart: React.FC<ContributionsChartProps> = ({
  contributions,
  explanationNote,
}) => {
  if (!contributions || contributions.length === 0) return null;

  // Find maximum absolute delta for scaling
  const maxDelta = Math.max(
    0.1,
    ...contributions.map((c) => Math.abs(c.delta))
  );

  return (
    <div
      role="region"
      aria-label="Feature Risk Contributions Chart"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between mb-6 border-b border-slate-100 pb-3 dark:border-slate-800 gap-2">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Model Interpretation
          </h3>
          <p className="text-lg font-light text-slate-900 dark:text-slate-100 mt-0.5">
            Feature Risk Contributions
          </p>
        </div>
        <div className="flex items-center gap-4 text-[11px] font-medium">
          <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
            Increases Risk
          </span>
          <span className="flex items-center gap-1.5 text-teal-600 dark:text-teal-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal-500" />
            Decreases Risk
          </span>
        </div>
      </div>

      {/* Diverging Horizontal Bars */}
      <div className="space-y-4 py-1">
        {contributions.map((c, idx) => {
          const absVal = Math.abs(c.delta);
          const barWidthPercent = Math.min(100, (absVal / maxDelta) * 100);
          const isIncreases = c.direction === 'increases';
          const isDecreases = c.direction === 'decreases';

          return (
            <div key={idx} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {c.label}
                </span>
                <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Patient: <strong className="text-slate-800 dark:text-slate-200">{c.value}{c.unit ? ' ' + c.unit : ''}</strong>{' '}
                  <span className="opacity-60">(vs {c.reference_value}{c.unit ? ' ' + c.unit : ''} typical)</span>
                </span>
              </div>

              {/* Zero-centered diverging track */}
              <div className="relative flex h-5 w-full items-center rounded bg-slate-100 dark:bg-slate-950/80 border border-slate-200/50 dark:border-slate-800/80">
                {/* Center Zero Line */}
                <div className="absolute left-1/2 top-0 bottom-0 z-10 w-px bg-slate-400 dark:bg-slate-700" />

                {/* Left Side: Decreases Risk (Teal) */}
                <div className="relative flex h-full w-1/2 justify-end pr-0.5">
                  {isDecreases && (
                    <div
                      style={{ width: `${barWidthPercent}%` }}
                      className="h-full rounded-l bg-teal-500 dark:bg-teal-600 transition-all duration-500 flex items-center justify-start pl-1.5"
                    >
                      <span className="text-[10px] font-bold font-mono text-white tabular-nums">
                        {(c.delta * 100).toFixed(1)}%
                      </span>
                    </div>
                  )}
                </div>

                {/* Right Side: Increases Risk (Amber) */}
                <div className="relative flex h-full w-1/2 justify-start pl-0.5">
                  {isIncreases && (
                    <div
                      style={{ width: `${barWidthPercent}%` }}
                      className="h-full rounded-r bg-amber-500 transition-all duration-500 flex items-center justify-end pr-1.5"
                    >
                      <span className="text-[10px] font-bold font-mono text-slate-950 tabular-nums">
                        +{(c.delta * 100).toFixed(1)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Explanation Note Directly Beneath */}
      {explanationNote && (
        <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 italic">
            <strong>Methodological Note:</strong> {explanationNote}
          </p>
        </div>
      )}
    </div>
  );
};
