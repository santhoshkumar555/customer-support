'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { API_BASE_URL, TOKEN_COOKIE } from '@/lib/config';

interface LoginPayload {
  email: string;
  password: string;
}

interface AuthUser {
  id: string;
  email: string;
  role: string;
}

interface AuthState {
  loading: boolean;
  error: string | null;
}

export function useAuth() {
  const router = useRouter();
  const [state, setState] = useState<AuthState>({ loading: false, error: null });

  const login = useCallback(async (payload: LoginPayload): Promise<void> => {
    setState({ loading: true, error: null });

    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        const message: string =
          data?.message ?? `Login failed (${res.status})`;
        setState({ loading: false, error: message });
        return;
      }

      const token: string = data.accessToken;

      // Store JWT — expires in 7 days, SameSite=Strict for CSRF protection
      Cookies.set(TOKEN_COOKIE, token, {
        expires: 7,
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
      });

      router.push('/dashboard');
    } catch {
      setState({
        loading: false,
        error: 'Could not reach the server. Please try again.',
      });
    }
  }, [router]);

  const logout = useCallback((): void => {
    Cookies.remove(TOKEN_COOKIE);
    router.push('/login');
  }, [router]);

  const getToken = useCallback((): string | undefined => {
    return Cookies.get(TOKEN_COOKIE);
  }, []);

  const getUser = useCallback((): AuthUser | null => {
    const token = Cookies.get(TOKEN_COOKIE);
    if (!token) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
      };
    } catch {
      return null;
    }
  }, []);

  return {
    login,
    logout,
    getToken,
    getUser,
    loading: state.loading,
    error: state.error,
  };
}
