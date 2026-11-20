import axios from 'axios';
import { storage } from '../utils/storage';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
});

client.interceptors.request.use((config) => {
  const token = storage.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isAuthCall) {
      storage.clearToken();
      window.dispatchEvent(new Event('tcm:unauthorized'));
    }

    if ((status === 403 || status === 429 || status >= 500) && !isAuthCall) {
      window.dispatchEvent(
        new CustomEvent('tcm:http-error', {
          detail: {
            status,
            message:
              status === 429
                ? 'Rate limit reached. Please wait before trying again.'
                : error.response?.data?.error?.message || 'The request could not be completed.',
          },
        })
      );
    }

    return Promise.reject(error);
  }
);

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default client;
