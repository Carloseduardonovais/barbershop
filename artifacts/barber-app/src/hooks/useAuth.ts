import { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'wouter';
import { setAuthTokenGetter } from '@workspace/api-client-react';
import { User, LoginInput, RegisterInput, login, register as registerApi, getMe, logout as logoutApi } from '@workspace/api-client-react';

const TOKEN_KEY = 'barberhub_token';
const REFRESH_KEY = 'barberhub_refresh';

// Set up the token getter for the generated API client
setAuthTokenGetter(() => {
  return localStorage.getItem(TOKEN_KEY);
});

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [, setLocation] = useLocation();

  const handleLoginSuccess = useCallback((accessToken: string, refreshToken: string, userData: User) => {
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
    setUser(userData);
  }, []);

  const hydrate = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const userData = await getMe();
      setUser(userData);
    } catch (error) {
      console.error('Auth hydration failed:', error);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_KEY);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Redirect to /change-password if mustChangePassword flag is set
  useEffect(() => {
    if (!isLoading && user && (user as any).mustChangePassword) {
      setLocation('/change-password');
    }
  }, [isLoading, user, setLocation]);

  const doLogin = async (data: LoginInput) => {
    const res = await login(data);
    handleLoginSuccess(res.accessToken, res.refreshToken, res.user);
    return res;
  };

  const doRegister = async (data: RegisterInput) => {
    const res = await registerApi(data);
    handleLoginSuccess(res.accessToken, res.refreshToken, res.user);
    return res;
  };

  const doLogout = async () => {
    try {
      const refresh = localStorage.getItem(REFRESH_KEY);
      if (refresh) {
        await logoutApi({ refreshToken: refresh });
      }
    } catch (err) {
      // Ignore errors on logout
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_KEY);
      setUser(null);
      setLocation('/login');
    }
  };

  return {
    user,
    isAuthenticated: !!user,
    isLoading,
    login: doLogin,
    register: doRegister,
    logout: doLogout,
    refetchUser: hydrate,
  };
}
