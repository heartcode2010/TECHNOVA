import axios from 'axios';

let inMemoryAuthToken: string | null = null;

export function setAuthTokenInMemory(token: string | null) {
  inMemoryAuthToken = token;
}

export function getAuthTokenFromMemory(): string | null {
  return inMemoryAuthToken;
}

const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAuthToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return config;
});

export default api;
