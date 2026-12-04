import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, type ApiClient } from "../api/client";
import type { Me } from "../api/types";

interface AuthState {
  api: ApiClient;
  me: Me | null;
  loading: boolean;
  /** 로그아웃으로 세션이 끝났는지. 이때는 로그인 후 이전 사용자의 화면으로 돌아가지 않는다. */
  signedOut: boolean;
  login(loginId: string, password: string): Promise<void>;
  logout(): Promise<void>;
  /** 라이선스·역할 변경 후 조회 가능 앱 등을 다시 읽는다. */
  refresh(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ api, children }: { api: ApiClient; children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);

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
    // 서버에 연결할 수 없는 등 401 이외의 오류면 로그인하지 않은 상태로 시작한다(로그인 시도 때 오류 메시지를 보여준다).
    refresh()
      .catch(() => setMe(null))
      .finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(
    async (loginId: string, password: string) => {
      await api.auth.login(loginId, password);
      await refresh();
      setSignedOut(false);
    },
    [api, refresh]
  );

  const logout = useCallback(async () => {
    await api.auth.logout().catch(() => undefined);
    setSignedOut(true);
    setMe(null);
  }, [api]);

  const value = useMemo(
    () => ({ api, me, loading, signedOut, login, logout, refresh }),
    [api, me, loading, signedOut, login, logout, refresh]
  );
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
