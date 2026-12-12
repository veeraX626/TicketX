import axios, { AxiosError } from 'axios';

export const TOKEN_STORAGE_KEY = 'ticketx_token';
export const USER_STORAGE_KEY = 'ticketx_user';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface BackendErrorResponse {
  error?: {
    message?: string;
    details?: Array<{ field?: string; message: string }>;
  };
}

export function extractApiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<BackendErrorResponse>;
    const details = axiosErr.response?.data?.error?.details;
    if (details && details.length > 0) {
      return details.map((d) => d.message).join(' ');
    }
    const apiMessage = axiosErr.response?.data?.error?.message;
    if (apiMessage) {
      return apiMessage;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
