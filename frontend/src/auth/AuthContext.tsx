import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, type ApiClient } from "../api/client";
import type { Me } from "../api/types";

interface AuthState {
  api: ApiClient;
  me: Me | null;
  loading: boolean;
  login(loginId: string, password: string): Promise<void>;
  logout(): Promise<void>;
  /** 라이선스·역할 변경 후 조회 가능 앱 등을 다시 읽는다. */
  refresh(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ api, children }: { api: ApiClient; children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setMe(await api.auth.me());
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setMe(null);
      } else {
        throw error;
      }
    }
  }, [api]);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(
    async (loginId: string, password: string) => {
      await api.auth.login(loginId, password);
      await refresh();
    },
    [api, refresh]
  );

  const logout = useCallback(async () => {
    await api.auth.logout().catch(() => undefined);
    setMe(null);
  }, [api]);

  const value = useMemo(() => ({ api, me, loading, login, logout, refresh }), [api, me, loading, login, logout, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("AuthProvider is missing");
  return context;
}

/** 로그인된 화면 안에서만 사용한다. */
export function useMe(): Me {
  const { me } = useAuth();
  if (!me) throw new Error("Not logged in");
  return me;
}
