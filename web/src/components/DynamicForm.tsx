import React, { useState, useEffect } from 'react';
import { HelpCircle, RefreshCw, RotateCcw, Trash2, ChevronDown, Check, AlertCircle } from 'lucide-react';
import { ConditionSchema, ExampleRecord, FeatureSchema, ValidationErrorProblem } from '../types/api';

interface DynamicFormProps {
  condition: ConditionSchema;
  examples?: ExampleRecord[];
  onSubmit: (values: Record<string, number | string>) => void;
  isLoading?: boolean;
  serverProblems?: ValidationErrorProblem[];
  initialValues?: Record<string, number | string>;
}

export const DynamicForm: React.FC<DynamicFormProps> = ({
  condition,
  examples = [],
  onSubmit,
  isLoading = false,
  serverProblems = [],
  initialValues,
}) => {
  // Initialize form state with typical values or initialValues
  const [formValues, setFormValues] = useState<Record<string, number | string>>(() => {
    if (initialValues && Object.keys(initialValues).length > 0) {
      return initialValues;
    }
    const defaults: Record<string, number | string> = {};
    for (const feat of condition.features) {
      defaults[feat.name] = feat.typical;
    }
    return defaults;
  });

  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [isExampleMenuOpen, setIsExampleMenuOpen] = useState(false);

  // Sync initialValues when passed or changed
  useEffect(() => {
    if (initialValues && Object.keys(initialValues).length > 0) {
      setFormValues(initialValues);
    }
  }, [initialValues]);

  // Group features by feature.group
  const groupedFeatures = condition.features.reduce(
    (acc: Record<string, FeatureSchema[]>, feat) => {
      const grp = feat.group || 'General';
      if (!acc[grp]) acc[grp] = [];
      acc[grp].push(feat);
      return acc;
    },
    {} as Record<string, FeatureSchema[]>
  );

  const validateField = (feat: FeatureSchema, rawVal: any): string | null => {
    if (rawVal === '' || rawVal === undefined || rawVal === null) {
      return `${feat.label} is required`;
    }
    const num = Number(rawVal);
    if (isNaN(num)) {
      return `${feat.label} must be a number`;
    }
    if (num < feat.minimum) {
      return `Minimum allowed is ${feat.minimum}${feat.unit ? ' ' + feat.unit : ''}`;
    }
    if (num > feat.maximum) {
      return `Maximum allowed is ${feat.maximum}${feat.unit ? ' ' + feat.unit : ''}`;
    }
    return null;
  };

  const handleChange = (feat: FeatureSchema, value: number | string) => {
    setFormValues((prev) => ({ ...prev, [feat.name]: value }));

    // Real-time client validation
    const err = validateField(feat, value);
    setClientErrors((prev) => {
      const next = { ...prev };
      if (err) next[feat.name] = err;
      else delete next[feat.name];
      return next;
    });
  };

  const handleResetToTypical = () => {
    const defaults: Record<string, number | string> = {};
    for (const feat of condition.features) {
      defaults[feat.name] = feat.typical;
    }
    setFormValues(defaults);
    setClientErrors({});
  };

  const handleClear = () => {
    const emptyVals: Record<string, number | string> = {};
    for (const feat of condition.features) {
      emptyVals[feat.name] = '';
    }
    setFormValues(emptyVals);
    setClientErrors({});
  };

  const handleLoadExample = (example: ExampleRecord) => {
    setFormValues(example.values);
    setClientErrors({});
    setIsExampleMenuOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Client-side validation sweep
    const errors: Record<string, string> = {};
    for (const feat of condition.features) {
      const err = validateField(feat, formValues[feat.name]);
      if (err) errors[feat.name] = err;
    }

    if (Object.keys(errors).length > 0) {
      setClientErrors(errors);
    }

    onSubmit(formValues);
  };

  // Helper to find server error for field
  const getServerProblem = (featName: string) => {
    return serverProblems.find((p) => p.field === featName);
  };

  return (
    <form onSubmit={handleSubmit} className="relative space-y-8">
      {/* Header Toolbar Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Form Actions:
          </span>
          {examples.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsExampleMenuOpen(!isExampleMenuOpen)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Load Example Patient
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {isExampleMenuOpen && (
                <div className="absolute left-0 mt-1.5 z-30 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                    REAL DATASET PATIENTS
                  </div>
                  {examples.map((ex, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleLoadExample(ex)}
                      className="w-full text-left rounded-lg p-2 text-xs transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 flex items-start justify-between gap-2"
                    >
                      <div>
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {ex.label}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Actual: {ex.actual_outcome === 1 ? 'Positive Outcome' : 'Negative Outcome'} | Prob: {(ex.model_probability * 100).toFixed(1)}%
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetToTypical}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
            Reset Typical
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <Trash2 className="h-3.5 w-3.5 text-slate-400" />
            Clear
          </button>
        </div>
      </div>

      {/* Form Sections */}
      <div className="space-y-8">
        {Object.entries(groupedFeatures).map(([groupName, features]) => (
          <div
            key={groupName}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-sm font-bold tracking-wide uppercase text-slate-700 dark:text-slate-300 mb-4 border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-teal-500" />
              {groupName}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              {(features as FeatureSchema[]).map((feat) => {
                const val = formValues[feat.name] ?? '';
                const clientErr = clientErrors[feat.name];
                const serverProblem = getServerProblem(feat.name);
                const activeErr = serverProblem?.message || clientErr;

                return (
                  <div key={feat.name} className="flex flex-col space-y-1.5">
                    {/* Label & Description Tooltip */}
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={`field-${feat.name}`}
                        className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                      >
                        {feat.label}
                      </label>

                      {feat.description && (
                        <div className="group relative flex items-center">
                          <button
                            type="button"
                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            aria-label={`Description for ${feat.label}`}
                          >
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                          <div className="pointer-events-none absolute right-0 bottom-full mb-2 hidden w-64 rounded-lg bg-slate-900 p-2.5 text-[11px] font-normal leading-normal text-slate-100 shadow-xl group-hover:block dark:bg-slate-800 z-30">
                            {feat.description}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Field input rendering by kind */}
                    {feat.kind === 'binary' ? (
                      <div className="flex rounded-lg border border-slate-300 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
                        {(feat.choices && feat.choices.length > 0
                          ? feat.choices
                          : [
                              { value: 0, label: 'No' },
                              { value: 1, label: 'Yes' },
                            ]
                        ).map((choice) => {
                          const isSelected = Number(val) === Number(choice.value);
                          return (
                            <button
                              key={choice.value}
                              type="button"
                              onClick={() => handleChange(feat, Number(choice.value))}
                              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-all ${
                                isSelected
                                  ? 'bg-white text-teal-700 shadow-sm dark:bg-slate-800 dark:text-teal-400 font-semibold'
                                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                              }`}
                            >
                              {choice.label}
                            </button>
                          );
                        })}
                      </div>
                    ) : feat.kind === 'categorical' ? (
                      feat.choices && feat.choices.length <= 4 ? (
                        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-300 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
                          {feat.choices.map((choice) => {
                            const isSelected = Number(val) === Number(choice.value);
                            return (
                              <button
                                key={choice.value}
                                type="button"
                                onClick={() => handleChange(feat, Number(choice.value))}
                                className={`flex-1 min-w-[70px] rounded-md py-1.5 px-2 text-xs font-medium transition-all ${
                                  isSelected
                                    ? 'bg-white text-teal-700 shadow-sm dark:bg-slate-800 dark:text-teal-400 font-semibold'
                                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                                }`}
                              >
                                {choice.label}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <select
                          id={`field-${feat.name}`}
                          value={val}
                          onChange={(e) => handleChange(feat, Number(e.target.value))}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          {feat.choices?.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      )
                    ) : (
                      <div className="space-y-1.5">
                        <div className="relative flex items-center">
                          <input
                            id={`field-${feat.name}`}
                            type="number"
                            step={
                              feat.decimals > 0
                                ? Math.pow(10, -feat.decimals)
                                : 1
                            }
                            min={feat.minimum}
                            max={feat.maximum}
                            value={val}
                            onChange={(e) =>
                              handleChange(
                                feat,
                                e.target.value === '' ? '' : Number(e.target.value)
                              )
                            }
                            aria-invalid={!!activeErr}
                            aria-describedby={
                              activeErr ? `err-${feat.name}` : undefined
                            }
                            className={`w-full rounded-lg border ${
                              activeErr
                                ? 'border-rose-500 dark:border-rose-500'
                                : 'border-slate-300 dark:border-slate-700'
                            } bg-white py-2 pl-3 pr-14 text-xs font-medium tabular-nums text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:bg-slate-950 dark:text-slate-100`}
                          />
                          {feat.unit && (
                            <span className="absolute right-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 pointer-events-none">
                              {feat.unit}
                            </span>
                          )}
                        </div>

                        {/* Continuous Slider for numbers */}
                        {feat.kind === 'number' && (
                          <div className="flex items-center gap-2 pt-0.5">
                            <input
                              type="range"
                              min={feat.minimum}
                              max={feat.maximum}
                              step={
                                feat.decimals > 0
                                  ? Math.pow(10, -feat.decimals)
                                  : 1
                              }
                              value={val !== '' ? Number(val) : feat.typical}
                              onChange={(e) => handleChange(feat, Number(e.target.value))}
                              aria-label={`${feat.label} slider`}
                              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-teal-600 dark:bg-slate-800 dark:accent-teal-500"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Muted description text under control */}
                    {feat.description && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {feat.description}
                      </p>
                    )}

                    {/* Error message inline */}
                    {activeErr && (
                      <div
                        id={`err-${feat.name}`}
                        className="flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                      >
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        <span>{activeErr}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Sticky Bottom Calculate Bar */}
      <div className="sticky bottom-4 z-20 mt-8 rounded-xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 flex items-center justify-between gap-4">
        <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
          All {condition.features.length} parameters required for calibrated scoring.
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-50 dark:bg-teal-500 dark:hover:bg-teal-600 transition-colors"
        >
          {isLoading ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              Calculating Risk...
            </>
          ) : (
            <>
              <Check className="h-4 w-4" />
              Calculate {condition.short_name} Risk
            </>
          )}
        </button>
      </div>
    </form>
  );
};
