import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Droplet,
  Heart,
  Activity,
  ArrowRight,
  BarChart2,
  HelpCircle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { fetchConditions, fetchConditionMetrics } from '../lib/api';
import { DisclaimerNotice } from '../components/DisclaimerNotice';
import { ConditionCardSkeleton } from '../components/LoadingSkeleton';
import { ErrorDisplay } from '../components/ErrorDisplay';

export const HomePage: React.FC = () => {
  const {
    data: conditionsData,
    isLoading: isConditionsLoading,
    isError: isConditionsError,
    refetch,
  } = useQuery({
    queryKey: ['conditions'],
    queryFn: fetchConditions,
  });

  // Query metrics for each condition to show ROC AUC on cards
  const diabetesMetrics = useQuery({
    queryKey: ['metrics', 'diabetes'],
    queryFn: () => fetchConditionMetrics('diabetes'),
    enabled: !!conditionsData,
  });

  const heartMetrics = useQuery({
    queryKey: ['metrics', 'heart'],
    queryFn: () => fetchConditionMetrics('heart'),
    enabled: !!conditionsData,
  });

  const parkinsonsMetrics = useQuery({
    queryKey: ['metrics', 'parkinsons'],
    queryFn: () => fetchConditionMetrics('parkinsons'),
    enabled: !!conditionsData,
  });

  const getMetricRocAuc = (key: string): number | null => {
    if (key === 'diabetes' && diabetesMetrics.data) {
      return diabetesMetrics.data.evaluation.roc_auc;
    }
    if (key === 'heart' && heartMetrics.data) {
      return heartMetrics.data.evaluation.roc_auc;
    }
    if (key === 'parkinsons' && parkinsonsMetrics.data) {
      return parkinsonsMetrics.data.evaluation.roc_auc;
    }
    return null;
  };

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'droplet':
        return <Droplet className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />;
      case 'heart':
        return <Heart className="h-5 w-5 text-rose-600 dark:text-rose-400" />;
      case 'activity':
      default:
        return <Activity className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />;
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-10">
      {/* Hero Header */}
      <div className="max-w-3xl space-y-3">
        <h1 className="text-3xl sm:text-5xl font-light tracking-tight text-slate-900 dark:text-slate-100">
          RiskLens
        </h1>
        <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed font-normal">
          Calibrated machine-learning screening interface for type 2 diabetes, coronary artery disease, and Parkinsonian vocal dysphonia.
        </p>
      </div>

      {/* Disclaimer Notice */}
      <DisclaimerNotice
        disclaimer={
          conditionsData?.disclaimer ||
          'This is a research demonstration, not a medical device. It must not be used for primary diagnosis or direct clinical decision-making without independent medical verification.'
        }
      />

      {/* Conditions Selection Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Screening Conditions
          </h2>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Select a condition to evaluate
          </span>
        </div>

        {isConditionsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
            <ConditionCardSkeleton />
            <ConditionCardSkeleton />
            <ConditionCardSkeleton />
          </div>
        ) : isConditionsError ? (
          <ErrorDisplay onRetry={refetch} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
            {conditionsData?.conditions.map((cond) => {
              const rocAuc = getMetricRocAuc(cond.key);
              const isAvailable = cond.model_available;

              return (
                <div
                  key={cond.key}
                  className={`group relative flex flex-col justify-between rounded-xl border ${
                    isAvailable
                      ? 'border-slate-200 bg-white hover:border-teal-500/50 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500/50'
                      : 'border-slate-200 bg-slate-50 opacity-60 dark:border-slate-800 dark:bg-slate-950'
                  } p-6 transition-all`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                        {getIcon(cond.icon)}
                      </div>
                      {rocAuc !== null && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          ROC AUC {rocAuc.toFixed(2)}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
                      {cond.name}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-3">
                      {cond.summary}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800 flex items-center justify-between">
                    <Link
                      to={`/model/${cond.key}`}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-1"
                    >
                      <BarChart2 className="h-3.5 w-3.5" />
                      Metrics
                    </Link>

                    {isAvailable ? (
                      <Link
                        to={`/assess/${cond.key}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-600 transition-colors"
                      >
                        Start Screen
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                        Model Unavailable
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Short "How to read a score" Section */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-6 dark:border-slate-800 dark:bg-slate-900/60 space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
          <Info className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          How to read a RiskLens score
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-4xl">
          RiskLens provides calibrated probabilities evaluated against custom screening decision thresholds tuned specifically for high sensitivity. Scores reflect population risk stratifications intended strictly for triage prior to confirmatory testing, not standalone diagnostic conclusions.
        </p>
      </section>
    </div>
  );
};
