import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, ExternalLink, ShieldCheck } from 'lucide-react';
import { fetchConditions, fetchConditionExamples, predictCondition } from '../lib/api';
import { DynamicForm } from '../components/DynamicForm';
import { VectorPasteArea } from '../components/VectorPasteArea';
import { DisclaimerNotice } from '../components/DisclaimerNotice';
import { FormSkeleton } from '../components/LoadingSkeleton';
import { ErrorDisplay } from '../components/ErrorDisplay';
import { ValidationErrorProblem, ValidationErrorResponse } from '../types/api';

export const AssessmentPage: React.FC = () => {
  const { condition: conditionKey } = useParams<{ condition: string }>();
  const navigate = useNavigate();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverProblems, setServerProblems] = useState<ValidationErrorProblem[]>([]);
  const [apiErrorMsg, setApiErrorMsg] = useState<string | null>(null);

  // Fetch all conditions schema
  const conditionsQuery = useQuery({
    queryKey: ['conditions'],
    queryFn: fetchConditions,
  });

  // Fetch examples for this condition
  const examplesQuery = useQuery({
    queryKey: ['examples', conditionKey],
    queryFn: () => fetchConditionExamples(conditionKey!),
    enabled: !!conditionKey,
  });

  const conditionSchema = conditionsQuery.data?.conditions.find(
    (c) => c.key === conditionKey
  );

  const handleSubmit = async (values: Record<string, number | string>) => {
    if (!conditionKey) return;
    setIsSubmitting(true);
    setServerProblems([]);
    setApiErrorMsg(null);

    try {
      const result = await predictCondition(conditionKey, {
        values,
        explain: true,
        top_k: 6,
      });

      // Navigate to result screen with result payload
      navigate(`/result/${conditionKey}`, { state: { result, inputValues: values } });
    } catch (err: any) {
      if (
        err &&
        typeof err === 'object' &&
        'error' in err &&
        err.error === 'validation_failed'
      ) {
        const valErr = err as ValidationErrorResponse;
        setServerProblems(valErr.problems || []);
        setApiErrorMsg(valErr.detail || 'Validation failed. Please review values.');
      } else {
        setApiErrorMsg(err?.message || 'Failed to calculate prediction.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (conditionsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <FormSkeleton />
      </div>
    );
  }

  if (conditionsQuery.isError || !conditionSchema) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <ErrorDisplay
          title="Condition Not Found"
          message={`The condition '${conditionKey}' was not recognized or backend failed to load schemas.`}
          onRetry={conditionsQuery.refetch}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-8">
      {/* Back button & Title */}
      <div>
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Conditions
        </button>

        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              {conditionSchema.name} Screening Assessment
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
              {conditionSchema.summary}
            </p>
          </div>

          <a
            href={`/model/${conditionKey}`}
            className="text-xs font-semibold text-teal-600 hover:underline dark:text-teal-400"
          >
            View Model Validation Metrics →
          </a>
        </div>
      </div>

      {/* Intended Use & Dataset Context Banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60 text-xs">
          <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 mb-1">
            <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            Intended Clinical Use:
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            {conditionSchema.intended_use}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60 text-xs">
          <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 mb-1">
            <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Training Cohort Reference:
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            {conditionSchema.dataset.cohort}
          </p>
          {conditionSchema.dataset.url && (
            <a
              href={conditionSchema.dataset.url}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
            >
              {conditionSchema.dataset.name} <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      {/* Global API Error Notice */}
      {apiErrorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <strong>Error submitting form:</strong> {apiErrorMsg}
        </div>
      )}

      {/* Dynamic Form vs Vector Paste Area depending on input_mode */}
      {conditionSchema.input_mode === 'vector' ? (
        <VectorPasteArea
          condition={conditionSchema}
          examples={examplesQuery.data || []}
          onSubmit={handleSubmit}
          isLoading={isSubmitting}
          serverProblems={serverProblems}
        />
      ) : (
        <DynamicForm
          condition={conditionSchema}
          examples={examplesQuery.data || []}
          onSubmit={handleSubmit}
          isLoading={isSubmitting}
          serverProblems={serverProblems}
        />
      )}

      {/* Disclaimer */}
      <DisclaimerNotice
        disclaimer={
          conditionsQuery.data?.disclaimer ||
          'This is a research demonstration, not a medical device. It must not be used for primary diagnosis.'
        }
      />
    </div>
  );
};
