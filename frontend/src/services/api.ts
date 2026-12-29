import axios from "axios";
import { getStoredToken, clearStoredSession } from "./auth";

/**
 * HTTP client for the Aereovia REST API (FastAPI, /api/v1).
 *
 * - Every request attaches the stored JWT as a Bearer token.
 * - A 401 from any endpoint except the login itself clears the session
 *   and redirects to /login (the token expired or was revoked).
 * - The Vite dev server proxies /api to http://localhost:8000.
 */
const api = axios.create({
  baseURL: "/api/v1",
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url: string = error?.config?.url ?? "";
    if (status === 401 && url !== "/auth/login") {
      clearStoredSession();
      if (!window.location.pathname.startsWith("/login")) {
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  },
);

export default api;