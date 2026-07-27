import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sun, Moon, Activity, Server, Heart, Droplet, Layers } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { getApiBaseUrl, isUsingMockFallback, checkHealth } from '../lib/api';
import { ApiSettingsModal } from './ApiSettingsModal';

export const Navbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLive, setIsLive] = useState<boolean | null>(null);

  const checkStatus = async () => {
    try {
      const health = await checkHealth();
      setIsLive(health.status === 'ok');
    } catch {
      setIsLive(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, [location.pathname]);

  const apiUrl = getApiBaseUrl();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="group flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-md"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white shadow-sm transition-transform group-hover:scale-105 dark:bg-teal-500">
                <Activity className="h-5 w-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  RiskLens
                </span>
                <span className="text-[10px] font-medium tracking-wide uppercase text-slate-500 dark:text-slate-400">
                  Clinical Triage
                </span>
              </div>
            </Link>

            {/* Navigation Links */}
            <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
              <Link
                to="/"
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  location.pathname === '/'
                    ? 'bg-slate-100 font-semibold text-teal-700 dark:bg-slate-800 dark:text-teal-400'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100'
                }`}
              >
                All Conditions
              </Link>
              <Link
                to="/assess/diabetes"
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                  location.pathname.includes('/diabetes')
                    ? 'bg-slate-100 font-semibold text-teal-700 dark:bg-slate-800 dark:text-teal-400'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Droplet className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                Diabetes
              </Link>
              <Link
                to="/assess/heart"
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                  location.pathname.includes('/heart')
                    ? 'bg-slate-100 font-semibold text-teal-700 dark:bg-slate-800 dark:text-teal-400'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Heart className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                Heart CAD
              </Link>
              <Link
                to="/assess/parkinsons"
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                  location.pathname.includes('/parkinsons')
                    ? 'bg-slate-100 font-semibold text-teal-700 dark:bg-slate-800 dark:text-teal-400'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Layers className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                Parkinson's
              </Link>
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Backend API status trigger button */}
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Click to configure backend API endpoint"
            >
              <span className="relative flex h-2 w-2">
                {isLive ? (
                  <>
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
                  </>
                ) : (
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500"></span>
                )}
              </span>
              <Server className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              <span className="hidden sm:inline font-mono text-[11px] truncate max-w-[140px]">
                {apiUrl.replace(/^https?:\/\//, '')}
              </span>
              <span className="text-[10px] uppercase tracking-wider font-semibold px-1 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                {isLive ? 'API Live' : 'Mock'}
              </span>
            </button>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4 text-amber-400" />
              )}
            </button>
          </div>
        </div>
      </header>

      <ApiSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSaved={checkStatus}
      />
    </>
  );
};
