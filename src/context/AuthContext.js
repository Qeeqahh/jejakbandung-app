import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import ApiService, { setAuthToken, setUnauthorizedHandler, clearCache } from '../services/ApiService';

const KEY = 'jb_session';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, token: null, user: null });

  const persist = useCallback(async (token, user) => {
    setAuthToken(token);
    setState({ loading: false, token, user });
    try {
      await SecureStore.setItemAsync(KEY, JSON.stringify({ token, user }));
    } catch (_) {}
  }, []);

  const logout = useCallback(async () => {
    setAuthToken(null);
    clearCache();
    setState({ loading: false, token: null, user: null });
    try {
      await SecureStore.deleteItemAsync(KEY);
    } catch (_) {}
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => logout());
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync(KEY);
        if (raw) {
          const s = JSON.parse(raw);
          setAuthToken(s.token);
          setState({ loading: false, token: s.token, user: s.user });
          // Perpanjang sesi; bila token sudah tidak berlaku, handler 401 otomatis logout.
          try {
            const r = await ApiService.refresh();
            await persist(r.token, r.record);
          } catch (_) {}
          return;
        }
      } catch (_) {}
      setState({ loading: false, token: null, user: null });
    })();
  }, [logout, persist]);

  const login = useCallback(
    async (email, password) => {
      const r = await ApiService.login(email.trim(), password);
      await persist(r.token, r.record);
    },
    [persist]
  );

  const register = useCallback(
    async ({ name, email, password }) => {
      await ApiService.register({ name: name.trim(), email: email.trim(), password });
      await login(email, password);
    },
    [login]
  );

  const updateUser = useCallback(
    async (patch) => {
      const rec = await ApiService.updateProfile(state.user.id, patch);
      await persist(state.token, { ...state.user, ...rec });
    },
    [persist, state.token, state.user]
  );

  const value = useMemo(
    () => ({ ...state, login, register, logout, updateUser }),
    [state, login, register, logout, updateUser]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
