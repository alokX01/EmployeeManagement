import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authApi, getToken, setToken } from '../api.js';

const AuthContext = createContext(null);

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  hr_admin: 'HR Admin',
  manager: 'Manager',
  employee: 'Employee'
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initialized, setInitialized] = useState(true);
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const statusRes = await authApi.status();
      setInitialized(Boolean(statusRes.initialized));

      if (getToken()) {
        try {
          const meRes = await authApi.me();
          setUser(meRes.user);
        } catch {
          setToken('');
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  async function login(email, password) {
    const res = await authApi.login({ email, password });
    setToken(res.token);
    setUser(res.user);
    setInitialized(true);
    return res.user;
  }

  async function setup(name, email, password) {
    const res = await authApi.setup({ name, email, password });
    setToken(res.token);
    setUser(res.user);
    setInitialized(true);
    return res.user;
  }

  function logout() {
    setToken('');
    setUser(null);
  }

  const role = user?.role || '';
  const isAdmin = role === 'super_admin' || role === 'hr_admin';
  const isSuperAdmin = role === 'super_admin';
  const isManager = role === 'manager';
  const canManageEmployees = isAdmin;

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        roleLabel: ROLE_LABELS[role] || role,
        initialized,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin,
        isSuperAdmin,
        isManager,
        canManageEmployees,
        login,
        setup,
        logout,
        refresh: bootstrap
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
