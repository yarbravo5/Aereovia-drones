/**
 * Session management for the Aereovia API (JWT bearer tokens).
 *
 * The token and the basic user profile are persisted in localStorage so
 * the session survives reloads; the profile is always re-validated
 * against GET /auth/me on startup. Demo environment: localStorage is
 * acceptable because the platform is a simulation.
 */

import api from "./api";
import type { AuthUser, TokenResponse } from "../types/api";

const TOKEN_KEY = "aereovia.token";
const USER_KEY = "aereovia.user";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function clearStoredSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/** Exchange credentials for a JWT and persist the session profile. */
export async function login(email: string, password: string): Promise<AuthUser> {
  const { data: token } = await api.post<TokenResponse>("/auth/login", {
    email,
    password,
  });
  localStorage.setItem(TOKEN_KEY, token.access_token);
  const { data: user } = await api.get<AuthUser>("/auth/me");
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  return user;
}

/** Re-validate the persisted token against the API (called on startup). */
export async function fetchCurrentUser(): Promise<AuthUser | null> {
  if (!getStoredToken()) return null;
  try {
    const { data: user } = await api.get<AuthUser>("/auth/me");
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    return user;
  } catch {
    clearStoredSession();
    return null;
  }
}

export function logout(): void {
  clearStoredSession();
}