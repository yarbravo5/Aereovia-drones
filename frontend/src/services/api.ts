import axios from "axios";

/**
 * HTTP client prepared for the future REST API (FastAPI, /api/v1).
 *
 * IMPORTANT: the prototype works exclusively with local mock data.
 * This client is NOT consumed yet and no request is performed.
 * It will be wired by the services layer in later phases.
 */
const api = axios.create({
  baseURL: "/api/v1",
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

export default api;