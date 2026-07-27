import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorDisplayProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({
  title = 'Failed to load clinical data',
  message = 'An error occurred while communicating with the RiskLens API. Please verify your backend server connection.',
  onRetry,
}) => {
  return (
    <div
      role="alert"
      className="my-6 rounded-xl border border-rose-200 bg-rose-50/70 p-6 text-slate-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-slate-200"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400" />
        <div className="space-y-1">
          <h3 className="font-semibold text-rose-900 dark:text-rose-200">
            {title}
          </h3>
          <p className="text-sm text-rose-800 dark:text-rose-300/90">{message}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Request
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
