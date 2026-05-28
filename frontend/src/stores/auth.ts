import { defineStore } from 'pinia';
import { apiGet, apiPost } from '@/api/http';
import type { AuthInfo } from '@/types/api';

function readTokenFromUrl(): string {
  try {
    return new URLSearchParams(location.search).get('token') || '';
  } catch {
    return '';
  }
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    checked: false,
    ok: false,
    hasAuth: false,
    hasToken: false,
    token: readTokenFromUrl(),
  }),
  getters: {
    authRequired: (s) => s.hasAuth || s.hasToken,
  },
  actions: {
    async probe() {
      try {
        const info = await apiGet<AuthInfo>('/auth-info');
        this.hasAuth = !!info.hasAuth;
        this.hasToken = !!info.hasToken;
      } catch {}
      try {
        await apiGet('/state');
        this.ok = true;
      } catch {
        this.ok = false;
      } finally {
        this.checked = true;
      }
    },
    async login(username: string, password: string) {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`) as Error & { status: number };
        err.status = res.status;
        throw err;
      }
      this.ok = true;
    },
    async logout() {
      try {
        await apiPost('/logout');
      } catch {}
      this.ok = false;
    },
  },
});
