import React from 'react';

export const ConditionCardSkeleton: React.FC = () => {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <div className="h-10 w-10 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-5 w-16 rounded bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="mt-4 h-6 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-2 space-y-2">
        <div className="h-3.5 w-full rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-3.5 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="h-4 w-24 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-8 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  );
};

export const FormSkeleton: React.FC = () => {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-6 w-48 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-10 w-full rounded-lg bg-slate-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>
    </div>
  );
};

export const ResultSkeleton: React.FC = () => {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-10 w-2/3 rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="h-28 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-48 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
};
