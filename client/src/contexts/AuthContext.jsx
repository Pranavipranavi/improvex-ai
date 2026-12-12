import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [systemStatus, setSystemStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    try {
      const health = await api.health().catch(() => null);
      if (health) setSystemStatus(health);

      const token = getStoredToken();
      if (!token) {
        setUser(null);
        setCompany(null);
        return;
      }

      const data = await api.me();
      setUser(data.user);
      setCompany(data.company);
    } catch {
      setStoredToken(null);
      setUser(null);
      setCompany(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (credentials) => {
    const data = await api.login(credentials);
    setStoredToken(data.token);
    setUser(data.user);
    setCompany(data.company);
    return data;
  };

  const register = async (payload) => {
    const data = await api.register(payload);
    setStoredToken(data.token);
    setUser(data.user);
    setCompany(data.company);
    return data;
  };

  const enterDemoMode = async () => {
    const data = await api.enterDemo();
    setStoredToken(data.token);
    setUser(data.user);
    setCompany(data.company);
    return data;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setCompany(null);
  };

  const setCompanyContext = (updatedCompany, refreshedToken) => {
    if (refreshedToken) setStoredToken(refreshedToken);
    setCompany(updatedCompany);
    setUser((prev) =>
      prev ? { ...prev, companyId: updatedCompany ? updatedCompany._id : null } : prev
    );
  };

  const updateProfile = async (payload) => {
    const data = await api.updateProfile(payload);
    setUser(data.user);
    if (data.company !== undefined) setCompany(data.company);
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        systemStatus,
        loading,
        isAuthenticated: Boolean(user),
        isDemo: Boolean(user?.isDemo || company?.isDemo),
        login,
        register,
        enterDemoMode,
        logout,
        refreshSession: loadSession,
        setCompanyContext,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
