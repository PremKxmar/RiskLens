import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ExternalLink,
  Award,
  AlertTriangle,
  Info,
  Layers,
  Database,
  Sliders,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ScatterChart,
  Scatter,
  ReferenceLine,
} from 'recharts';
import { fetchConditions, fetchConditionMetrics } from '../lib/api';
import { ErrorDisplay } from '../components/ErrorDisplay';
import { FormSkeleton } from '../components/LoadingSkeleton';

export const ModelPage: React.FC = () => {
  const { condition: conditionKey } = useParams<{ condition: string }>();
  const navigate = useNavigate();

  const conditionsQuery = useQuery({
    queryKey: ['conditions'],
    queryFn: fetchConditions,
  });

  const metricsQuery = useQuery({
    queryKey: ['metrics', conditionKey],
    queryFn: () => fetchConditionMetrics(conditionKey!),
    enabled: !!conditionKey,
  });

  const conditionSchema = conditionsQuery.data?.conditions.find(
    (c) => c.key === conditionKey
  );

  if (metricsQuery.isLoading || conditionsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <FormSkeleton />
      </div>
    );
  }

  if (metricsQuery.isError || !metricsQuery.data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <ErrorDisplay
          title="Metrics Not Found"
          message={`Failed to retrieve evaluation metrics for condition '${conditionKey}'.`}
          onRetry={metricsQuery.refetch}
        />
      </div>
    );
  }

  const metrics = metricsQuery.data;
  const op = metrics.evaluation.operating_point;
  const balanced = metrics.evaluation.balanced_operating_point;
  const cm = op.confusion_matrix;

  const totalNeg = cm.true_negative + cm.false_positive;
  const totalPos = cm.false_negative + cm.true_positive;

  const evalProtocolExplanation =
    metrics.evaluation_protocol === 'held_out_test'
      ? 'Scored once on a 20% split held out before any model tuning.'
      : 'Pooled speaker-grouped cross-validation; too few control speakers exist for a single holdout.';

  // Format leaderboard entries
  const leaderboardEntries = Object.entries(metrics.leaderboard || {})
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.mean_roc_auc - a.mean_roc_auc);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-10">
      {/* Header */}
      <div>
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Overview
        </button>

        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              {conditionSchema?.name || conditionKey} Validation & Metrics
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Selected Model: <strong className="text-slate-900 dark:text-slate-100 font-semibold">{metrics.selected_model}</strong> ({metrics.calibration_method} calibration)
            </p>
          </div>

          <button
            onClick={() => navigate(`/assess/${conditionKey}`)}
            className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 shadow-sm"
          >
            Launch Assessment →
          </button>
        </div>
      </div>

      {/* Dataset & Evaluation Context */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 text-xs">
          <div className="flex items-center gap-2 font-bold uppercase text-slate-500 mb-1">
            <Database className="h-4 w-4 text-teal-600" /> Dataset Cohort
          </div>
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            {conditionSchema?.dataset.name || 'Dataset'}
          </div>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            {conditionSchema?.dataset.cohort} ({metrics.n_rows} patients, {metrics.n_features} features)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 text-xs">
          <div className="flex items-center gap-2 font-bold uppercase text-slate-500 mb-1">
            <Sliders className="h-4 w-4 text-indigo-600" /> Protocol & Threshold
          </div>
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            {metrics.evaluation_protocol} (Threshold: {(metrics.threshold * 100).toFixed(1)}%)
          </div>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            {evalProtocolExplanation}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 text-xs">
          <div className="flex items-center gap-2 font-bold uppercase text-slate-500 mb-1">
            <Info className="h-4 w-4 text-amber-600" /> Cohort Prevalence
          </div>
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            {(metrics.prevalence * 100).toFixed(1)}% Positive Baseline Rate
          </div>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            Test set sample size: {metrics.evaluation.n_samples} patients.
          </p>
        </div>
      </div>

      {/* Leakage Check Callout (Parkinson's only) */}
      {metrics.leakage_check && (
        <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-6 shadow-md dark:border-amber-800 dark:bg-amber-950/50 space-y-3">
          <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            Methodological Highlight: Speaker Overlap Data Leakage Check
          </div>
          <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
            The 195 recordings come from only 32 speakers, roughly six each. Splitting them at
            random puts the same voice on both sides of the split, letting a model identify the
            speaker and recall their diagnosis instead of detecting pathology.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="text-left text-amber-900/70 dark:text-amber-200/70">
                  <th scope="col" className="py-1.5 pr-3 font-semibold">Model</th>
                  <th scope="col" className="py-1.5 px-3 font-semibold">Split by recording</th>
                  <th scope="col" className="py-1.5 px-3 font-semibold">Split by speaker</th>
                  <th scope="col" className="py-1.5 pl-3 font-semibold">Inflation</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(
                  metrics.leakage_check.by_model ?? {
                    selected: {
                      model: metrics.selected_model,
                      ...metrics.leakage_check,
                    },
                  }
                ).map(([key, probe]) => (
                  <tr
                    key={key}
                    className="border-t border-amber-200/70 dark:border-amber-900/70"
                  >
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {probe.model}
                      {key === 'selected' && (
                        <span className="ml-1.5 font-sans text-[10px] uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                          shipped
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-bold text-amber-700 dark:text-amber-400">
                      {probe.ungrouped_cv_roc_auc.toFixed(3)}
                    </td>
                    <td className="py-2 px-3 font-bold text-emerald-700 dark:text-emerald-400">
                      {probe.grouped_cv_roc_auc.toFixed(3)}
                    </td>
                    <td className="py-2 pl-3 font-bold text-slate-700 dark:text-slate-300">
                      +{probe.inflation.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
            <strong>Leakage severity scales with model capacity.</strong> A 500-tree forest has
            room to memorise individual voices; an L1-regularised linear model keeping a handful of
            coefficients largely cannot. This is why the leak has to be measured rather than
            assumed &mdash; selecting a model on randomly-split data would have picked the forest
            precisely <em>because</em> it leaks best. Every figure on this page uses
            speaker-grouped splits.
          </p>
        </div>
      )}

      {/* Metric Tiles */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
          Validation Metrics Summary
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            {
              label: 'ROC AUC',
              val: metrics.evaluation.roc_auc.toFixed(3),
              gloss: 'Overall discrimination capability across all thresholds',
            },
            {
              label: 'Avg Precision',
              val: metrics.evaluation.average_precision.toFixed(3),
              gloss: 'Precision-recall curve area, robust under imbalance',
            },
            {
              label: 'Brier Score',
              val: metrics.evaluation.brier_score.toFixed(3),
              gloss: 'Mean squared probability error (0 is perfect)',
            },
            {
              label: 'Sensitivity',
              val: op.sensitivity.toFixed(3),
              gloss: 'Of patients who have condition, share flagged',
            },
            {
              label: 'Specificity',
              val: op.specificity.toFixed(3),
              gloss: 'Of patients without condition, share cleared',
            },
            {
              label: 'PPV (Precision)',
              val: op.precision.toFixed(3),
              gloss: 'Share of positive flags that are true positives',
            },
            {
              label: 'NPV',
              val: op.npv.toFixed(3),
              gloss: 'Share of negative clearances that are true negatives',
            },
          ].map((tile, i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between"
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {tile.label}
                </span>
                <div className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                  {tile.val}
                </div>
              </div>
              <p className="mt-2 text-[10px] leading-tight text-slate-500 dark:text-slate-400">
                {tile.gloss}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Charts Grid: ROC Curve & Calibration Plot */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* ROC Curve */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              ROC Curve
            </h3>
            <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
              AUC: {metrics.evaluation.roc_auc.toFixed(3)}
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={metrics.evaluation.roc_curve}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="fpr"
                  type="number"
                  domain={[0, 1]}
                  tickFormatter={(v) => v.toFixed(1)}
                  fontSize={10}
                />
                <YAxis
                  dataKey="tpr"
                  type="number"
                  domain={[0, 1]}
                  tickFormatter={(v) => v.toFixed(1)}
                  fontSize={10}
                />
                <Tooltip
                  formatter={(val: any) => [Number(val).toFixed(3), 'Rate']}
                  labelFormatter={(lbl: any) => `FPR: ${Number(lbl).toFixed(3)}`}
                />
                {/* Diagonal chance line */}
                <Line
                  data={[
                    { fpr: 0, tpr: 0 },
                    { fpr: 1, tpr: 1 },
                  ]}
                  dataKey="tpr"
                  stroke="#94a3b8"
                  strokeDasharray="4 4"
                  dot={false}
                />
                {/* Actual ROC curve */}
                <Line
                  dataKey="tpr"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#0d9488' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            True Positive Rate (Sensitivity) vs False Positive Rate (1 - Specificity)
          </p>
        </div>

        {/* Calibration Plot */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Calibration Curve ({metrics.calibration_method})
            </h3>
            <span className="text-xs font-semibold text-slate-500">
              Brier: {metrics.evaluation.brier_score.toFixed(3)}
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={metrics.evaluation.calibration}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="mean_predicted"
                  type="number"
                  domain={[0, 1]}
                  tickFormatter={(v) => v.toFixed(1)}
                  fontSize={10}
                />
                <YAxis
                  dataKey="observed_rate"
                  type="number"
                  domain={[0, 1]}
                  tickFormatter={(v) => v.toFixed(1)}
                  fontSize={10}
                />
                <Tooltip
                  formatter={(val: any) => [Number(val).toFixed(3), 'Rate']}
                />
                {/* Perfect calibration line */}
                <Line
                  data={[
                    { mean_predicted: 0, observed_rate: 0 },
                    { mean_predicted: 1, observed_rate: 1 },
                  ]}
                  dataKey="observed_rate"
                  stroke="#94a3b8"
                  strokeDasharray="4 4"
                  dot={false}
                />
                {/* Actual calibration line */}
                <Line
                  dataKey="observed_rate"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 5, fill: '#6366f1' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            A well-calibrated model sits near the diagonal — when it says 70%, about 70% of those patients have the condition.
          </p>
        </div>
      </div>

      {/*
        Two operating points side by side. Without this, a reader sees the
        shipped specificity in isolation and concludes the model is weak, when
        the same model reaches a far higher specificity at its balance point.
        The low specificity is a screening policy, not a capability ceiling.
      */}
      {balanced && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            The threshold is a policy choice
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            RiskLens ships a threshold tuned to catch cases, which necessarily costs false alarms.
            The right-hand column is the <em>same model</em> judged where a missed case and a false
            alarm count equally (max Youden&rsquo;s J), so its discriminative ability can be read
            separately from the policy layered on top of it.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th scope="col" className="py-1.5 pr-3 font-semibold">Metric</th>
                  <th scope="col" className="py-1.5 px-3 font-semibold">
                    Shipped
                    <span className="ml-1.5 rounded bg-teal-100 px-1 py-0.5 text-[9px] uppercase tracking-wide text-teal-800 dark:bg-teal-900/60 dark:text-teal-300">
                      in use
                    </span>
                    <span className="block font-normal text-[10px]">
                      threshold {op.threshold.toFixed(3)}
                    </span>
                  </th>
                  <th scope="col" className="py-1.5 pl-3 font-semibold">
                    Balanced
                    <span className="block font-normal text-[10px]">
                      threshold {balanced.threshold.toFixed(3)}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="text-slate-700 dark:text-slate-300">
                {([
                  ['Sensitivity', op.sensitivity, balanced.sensitivity],
                  ['Specificity', op.specificity, balanced.specificity],
                  ['Precision (PPV)', op.precision, balanced.precision],
                  ['Accuracy', op.accuracy, balanced.accuracy],
                ] as const).map(([label, shipped, alt]) => (
                  <tr key={label} className="border-t border-slate-200 dark:border-slate-800">
                    <td className="py-2 pr-3">{label}</td>
                    <td className="py-2 px-3 font-semibold">{(shipped * 100).toFixed(1)}%</td>
                    <td className="py-2 pl-3 font-semibold">{(alt * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Confusion Matrix & Leaderboard Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Confusion Matrix */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            2×2 Operating Point Confusion Matrix
          </h3>

          <div className="grid grid-cols-2 gap-3 text-center text-xs font-semibold">
            <div className="rounded-lg bg-emerald-50 p-4 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900">
              <span className="text-[11px] text-emerald-800 dark:text-emerald-300 block">
                True Negative
              </span>
              <span className="text-2xl font-black text-emerald-900 dark:text-emerald-100 tabular-nums">
                {cm.true_negative}
              </span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 block mt-1">
                {((cm.true_negative / totalNeg) * 100).toFixed(1)}% of true negatives
              </span>
            </div>

            <div className="rounded-lg bg-rose-50 p-4 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900">
              <span className="text-[11px] text-rose-800 dark:text-rose-300 block">
                False Positive
              </span>
              <span className="text-2xl font-black text-rose-900 dark:text-rose-100 tabular-nums">
                {cm.false_positive}
              </span>
              <span className="text-[10px] text-rose-700 dark:text-rose-400 block mt-1">
                {((cm.false_positive / totalNeg) * 100).toFixed(1)}% false flags
              </span>
            </div>

            <div className="rounded-lg bg-amber-50 p-4 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-900">
              <span className="text-[11px] text-amber-800 dark:text-amber-300 block">
                False Negative
              </span>
              <span className="text-2xl font-black text-amber-900 dark:text-amber-100 tabular-nums">
                {cm.false_negative}
              </span>
              <span className="text-[10px] text-amber-700 dark:text-amber-400 block mt-1">
                {((cm.false_negative / totalPos) * 100).toFixed(1)}% missed cases
              </span>
            </div>

            <div className="rounded-lg bg-indigo-50 p-4 border border-indigo-200 dark:bg-indigo-950/40 dark:border-indigo-900">
              <span className="text-[11px] text-indigo-800 dark:text-indigo-300 block">
                True Positive
              </span>
              <span className="text-2xl font-black text-indigo-900 dark:text-indigo-100 tabular-nums">
                {cm.true_positive}
              </span>
              <span className="text-[10px] text-indigo-700 dark:text-indigo-400 block mt-1">
                {((cm.true_positive / totalPos) * 100).toFixed(1)}% of true positives
              </span>
            </div>
          </div>
        </div>

        {/* Model Leaderboard */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            Model Leaderboard Comparison
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                <tr>
                  <th className="p-2.5">Model Candidate</th>
                  <th className="p-2.5">Mean ROC AUC</th>
                  <th className="p-2.5">Std Dev</th>
                  <th className="p-2.5 text-right">Selected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {leaderboardEntries.map((item, idx) => {
                  const isSelected = item.name === metrics.selected_model;
                  return (
                    <tr
                      key={item.name}
                      className={
                        isSelected
                          ? 'bg-teal-50/70 dark:bg-teal-950/30 font-semibold'
                          : ''
                      }
                    >
                      <td className="p-2.5 capitalize text-slate-900 dark:text-slate-100">
                        {item.name.replace(/_/g, ' ')}
                      </td>
                      <td className="p-2.5 tabular-nums text-slate-800 dark:text-slate-200">
                        {item.mean_roc_auc.toFixed(3)}
                      </td>
                      <td className="p-2.5 tabular-nums text-slate-500">
                        ±{item.std_roc_auc.toFixed(3)}
                      </td>
                      <td className="p-2.5 text-right">
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 rounded bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800 dark:bg-teal-900 dark:text-teal-200">
                            <Award className="h-3 w-3" /> Selected
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
