import React from 'react';
import { ShieldAlert } from 'lucide-react';

interface DisclaimerNoticeProps {
  disclaimer: string;
  className?: string;
}

export const DisclaimerNotice: React.FC<DisclaimerNoticeProps> = ({
  disclaimer,
  className = '',
}) => {
  return (
    <footer
      role="note"
      aria-label="Clinical disclaimer"
      className={`flex items-start sm:items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/90 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400 ${className}`}
    >
      <ShieldAlert className="mt-0.5 sm:mt-0 h-5 w-5 shrink-0 text-amber-500" />
      <div className="leading-snug font-normal">
        <strong className="font-semibold text-slate-800 dark:text-slate-200 mr-1.5">
          Research Demonstration:
        </strong>
        {disclaimer}
      </div>
    </footer>
  );
};
