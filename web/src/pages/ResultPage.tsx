import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Printer,
  Edit3,
  ChevronDown,
  ChevronUp,
  BarChart2,
  AlertTriangle,
  Info,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { fetchConditions, predictCondition } from '../lib/api';
import { PredictResponse } from '../types/api';
import { ThresholdGauge } from '../components/ThresholdGauge';
import { ContributionsChart } from '../components/ContributionsChart';
import { DisclaimerNotice } from '../components/DisclaimerNotice';
import { ResultSkeleton } from '../components/LoadingSkeleton';
import { ErrorDisplay } from '../components/ErrorDisplay';

export const ResultPage: React.FC = () => {
  const { condition: conditionKey } = useParams<{ condition: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const [isModelDetailsExpanded, setIsModelDetailsExpanded] = useState(false);

  // Retrieve predict response from location state
  const stateResult = (location.state as { result?: PredictResponse; inputValues?: Record<string, any> })?.result;
  const inputValues = (location.state as { result?: PredictResponse; inputValues?: Record<string, any> })?.inputValues;

  // Query conditions for metadata if needed
  const conditionsQuery = useQuery({
    queryKey: ['conditions'],
    queryFn: fetchConditions,
  });

  if (!stateResult) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900 shadow-sm">
          <Info className="mx-auto h-10 w-10 text-teal-600 dark:text-teal-400" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-slate-100">
            No Assessment Result Available
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Please complete the clinical screening assessment form first.
          </p>
          <button
            onClick={() => navigate(`/assess/${conditionKey || 'diabetes'}`)}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            Start Assessment
          </button>
        </div>
      </div>
    );
  }

  const result = stateResult;

  const bandStyles = {
    low: {
      bg: 'bg-slate-900 dark:bg-slate-900',
      border: 'border-teal-800/60 dark:border-teal-700/50',
      text: 'text-teal-400 dark:text-teal-300',
      badge:
        'bg-teal-950/60 text-teal-300 border border-teal-700/50 dark:bg-teal-950/60 dark:text-teal-300',
      icon: <CheckCircle2 className="h-4 w-4 text-teal-400" />,
    },
    elevated: {
      bg: 'bg-slate-900 dark:bg-slate-900',
      border: 'border-amber-800/60 dark:border-amber-600/50',
      text: 'text-amber-400 dark:text-amber-300',
      badge:
        'bg-amber-950/60 text-amber-400 border border-amber-600/50 dark:bg-amber-950/60 dark:text-amber-400',
      icon: <AlertTriangle className="h-4 w-4 text-amber-400" />,
    },
    high: {
      bg: 'bg-slate-900 dark:bg-slate-900',
      border: 'border-rose-800/60 dark:border-rose-600/50',
      text: 'text-rose-400 dark:text-rose-300',
      badge:
        'bg-rose-950/60 text-rose-400 border border-rose-600/50 dark:bg-rose-950/60 dark:text-rose-400',
      icon: <ShieldAlert className="h-4 w-4 text-rose-400" />,
    },
  }[result.band || 'low'];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-8 print:p-0 print:m-0">
      {/* Printable Header & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800 print:hidden">
        <button
          onClick={() =>
            navigate(`/assess/${conditionKey}`, { state: { initialValues: inputValues } })
          }
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Adjust Inputs
        </button>

        <div className="flex items-center gap-2">
          <a
            href={`/model/${conditionKey}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <BarChart2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            Validation Metrics
          </a>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* ARIA Live Region announcing result */}
      <div
        aria-live="polite"
        className={`rounded-xl border ${bandStyles.border} ${bandStyles.bg} p-6 shadow-xl space-y-6`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Assessment Outcome
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider ${bandStyles.badge}`}
          >
            {bandStyles.icon}
            {result.band} Risk
          </span>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-light text-slate-900 dark:text-slate-100 tracking-tight">
              {result.headline}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Condition Evaluated: <span className="font-semibold text-slate-700 dark:text-slate-300">{result.condition_name}</span>
            </p>
          </div>

          <div className="flex items-baseline gap-2 font-mono">
            <span className="text-4xl sm:text-5xl font-light tabular-nums text-slate-900 dark:text-slate-100">
              {result.percent}<span className="text-2xl text-slate-500">%</span>
            </span>
            <span className="text-[10px] uppercase tracking-wider text-slate-500 leading-tight">
              calibrated<br />probability
            </span>
          </div>
        </div>

        {/* Guidance Text Box */}
        <div className="rounded-lg border border-slate-200/80 bg-white/80 p-4 dark:border-slate-800 dark:bg-slate-950/60 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <strong className="font-semibold text-slate-900 dark:text-slate-100 block mb-1 uppercase text-[10px] tracking-wider">
            Clinical Guidance:
          </strong>
          {result.guidance}
        </div>
      </div>

      {/* Signature Threshold Gauge */}
      <ThresholdGauge
        probability={result.probability}
        threshold={result.threshold}
        bands={result.bands}
        baselinePrevalence={result.baseline_prevalence}
        band={result.band}
      />

      {/* Contributions Chart */}
      <ContributionsChart
        contributions={result.contributions}
        explanationNote={result.explanation_note}
      />

      {/* Limitations (Expanded by default as required) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          Model Limitations & Cohort Constraints
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          These limitations outline population boundaries and source data gaps that must inform clinical interpretation:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {result.limitations.map((lim, idx) => (
            <li key={idx}>{lim}</li>
          ))}
        </ul>
      </div>

      {/* Collapsible Model Details */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setIsModelDetailsExpanded(!isModelDetailsExpanded)}
          className="flex w-full items-center justify-between p-4 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl transition-colors"
        >
          <span>Model Execution Details</span>
          {isModelDetailsExpanded ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>

        {isModelDetailsExpanded && (
          <div className="p-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-slate-500 block">Algorithm</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {result.model.name}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Calibration</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {result.model.calibration}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Evaluation Protocol</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {result.model.evaluation_protocol}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">ROC AUC / Sens / Spec</span>
              <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {result.model.roc_auc.toFixed(2)} / {result.model.sensitivity.toFixed(2)} / {result.model.specificity.toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Disclaimer Notice */}
      <DisclaimerNotice disclaimer={result.disclaimer} />
    </div>
  );
};
