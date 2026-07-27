import {
  ConditionsResponse,
  ExampleRecord,
  HealthResponse,
  MetricsResponse,
  PredictRequest,
  PredictResponse,
  ValidationErrorResponse,
} from '../types/api';
import {
  calculateMockPredict,
  MOCK_CONDITIONS,
  MOCK_DISCLAIMER,
  MOCK_EXAMPLES,
  MOCK_METRICS,
} from './mockData';

const STORAGE_KEY_API_URL = 'risklens_api_base_url';
const DEFAULT_API_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export function getApiBaseUrl(): string {
  const customUrl = localStorage.getItem(STORAGE_KEY_API_URL);
  return customUrl || DEFAULT_API_URL;
}

export function setApiBaseUrl(url: string): void {
  if (!url || url.trim() === '') {
    localStorage.removeItem(STORAGE_KEY_API_URL);
  } else {
    localStorage.setItem(STORAGE_KEY_API_URL, url.trim().replace(/\/$/, ''));
  }
}

let mockFallbackActive = false;

export function isUsingMockFallback(): boolean {
  return mockFallbackActive;
}

/**
  Fetch wrapper that tries real backend API first, falling back to mock if fetch fails.
 */
async function fetchWithFallback<T>(
  endpoint: string,
  options?: RequestInit,
  mockFallbackFn?: () => T
): Promise<T> {
  const baseUrl = getApiBaseUrl().replace(/\/$/, '');
  const url = `${baseUrl}${endpoint}`;

  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options?.headers || {}),
      },
    });

    if (res.status === 422) {
      const errData: ValidationErrorResponse = await res.json();
      throw errData;
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`API error ${res.status}: ${text || res.statusText}`);
    }

    mockFallbackActive = false;
    return (await res.json()) as T;
  } catch (err) {
    // If error is 422 validation response, rethrow directly
    if (
      err &&
      typeof err === 'object' &&
      'error' in err &&
      err.error === 'validation_failed'
    ) {
      throw err;
    }

    // Network error / backend offline
    if (mockFallbackFn) {
      console.warn(
        `RiskLens backend at ${baseUrl} was unreachable. Using fallback mock service.`,
        err
      );
      mockFallbackActive = true;
      return mockFallbackFn();
    }

    throw err;
  }
}

export async function fetchConditions(): Promise<ConditionsResponse> {
  return fetchWithFallback<ConditionsResponse>(
    '/api/v1/conditions',
    { method: 'GET' },
    () => ({
      conditions: MOCK_CONDITIONS,
      disclaimer: MOCK_DISCLAIMER,
    })
  );
}

export async function predictCondition(
  key: string,
  payload: PredictRequest
): Promise<PredictResponse> {
  const baseUrl = getApiBaseUrl().replace(/\/$/, '');
  const url = `${baseUrl}/api/v1/conditions/${key}/predict`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.status === 422) {
      const errData: ValidationErrorResponse = await res.json();
      throw errData;
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Prediction error ${res.status}: ${text || res.statusText}`);
    }

    mockFallbackActive = false;
    return (await res.json()) as PredictResponse;
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'error' in err &&
      err.error === 'validation_failed'
    ) {
      throw err;
    }

    // Network error -> use mock calculation
    mockFallbackActive = true;
    const mockRes = calculateMockPredict(key, payload);
    if ('error' in mockRes && mockRes.error === 'validation_failed') {
      throw mockRes;
    }
    return mockRes as PredictResponse;
  }
}

export async function fetchConditionExamples(
  key: string
): Promise<ExampleRecord[]> {
  return fetchWithFallback<ExampleRecord[]>(
    `/api/v1/conditions/${key}/examples`,
    { method: 'GET' },
    () => MOCK_EXAMPLES[key] || []
  );
}

export async function fetchConditionMetrics(
  key: string
): Promise<MetricsResponse> {
  return fetchWithFallback<MetricsResponse>(
    `/api/v1/conditions/${key}/metrics`,
    { method: 'GET' },
    () => {
      const m = MOCK_METRICS[key];
      if (!m) throw new Error(`No metrics available for condition: ${key}`);
      return m;
    }
  );
}

export async function checkHealth(): Promise<HealthResponse> {
  const baseUrl = getApiBaseUrl().replace(/\/$/, '');
  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, { method: 'GET' });
    if (!res.ok) throw new Error(`Health check failed: ${res.status}`);
    const data: HealthResponse = await res.json();
    mockFallbackActive = false;
    return data;
  } catch {
    mockFallbackActive = true;
    return {
      status: 'offline_mock_mode',
      version: '1.0.0-mock',
      models: {
        diabetes: { loaded: true },
        heart: { loaded: true },
        parkinsons: { loaded: true },
      },
    };
  }
}
