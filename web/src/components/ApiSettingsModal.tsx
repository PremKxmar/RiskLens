import React, { useState, useEffect } from 'react';
import { X, Server, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { checkHealth, getApiBaseUrl, setApiBaseUrl } from '../lib/api';
import { HealthResponse } from '../types/api';

interface ApiSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [testing, setTesting] = useState(false);
  const [healthResult, setHealthResult] = useState<HealthResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setUrlInput(getApiBaseUrl());
      testConnection();
    }
  }, [isOpen]);

  const testConnection = async () => {
    setTesting(true);
    setErrorMsg(null);
    try {
      const res = await checkHealth();
      setHealthResult(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to connect to API');
      setHealthResult(null);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setApiBaseUrl(urlInput);
    await testConnection();
    if (onSaved) onSaved();
    onClose();
  };

  const handleResetDefault = () => {
    const defaultUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
    setUrlInput(defaultUrl);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-settings-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Server className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h2
              id="api-settings-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Backend API Configuration
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="api-url-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
            >
              FastAPI Base URL
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="api-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="http://localhost:8000"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleResetDefault}
                className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Reset
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Matches <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">VITE_API_BASE_URL</code>. Start the backend with <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">make serve</code> on port 8000.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Status Check</span>
              <button
                onClick={testConnection}
                disabled={testing}
                className="flex items-center gap-1 text-teal-600 hover:underline dark:text-teal-400"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
                Test Health
              </button>
            </div>

            <div className="mt-2.5 text-xs">
              {testing ? (
                <div className="flex items-center gap-2 text-slate-500">
                  <RefreshCw className="h-4 w-4 animate-spin text-teal-600" />
                  Testing connection to {urlInput}...
                </div>
              ) : healthResult?.status === 'ok' ? (
                <div className="flex items-start gap-2 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Backend Live & Connected</p>
                    <p className="text-[11px] opacity-90">
                      Version: {healthResult.version} | Models:{' '}
                      {Object.keys(healthResult.models || {}).join(', ')}
                    </p>
                  </div>
                </div>
              ) : healthResult?.status === 'offline_mock_mode' ? (
                <div className="flex items-start gap-2 text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Local API Offline (Standalone Mock Mode)</p>
                    <p className="text-[11px] opacity-90">
                      The frontend is active using realistic clinical mock models. Start your FastAPI server on {urlInput} to connect live.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2 text-rose-700 dark:text-rose-400">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Connection Error</p>
                    <p className="text-[11px]">{errorMsg}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-600"
          >
            Save & Connect
          </button>
        </div>
      </div>
    </div>
  );
};
