import { App as AntApp } from "antd";
import { useCallback } from "react";
import { useNavigate } from "react-router";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";

/**
 * API 에러 공통 처리.
 * 401: 세션 만료·계정 비활성화 → 로그인 화면으로 / 그 외: 서버 메시지를 그대로 안내한다.
 */
export function useApiError() {
  const { message } = AntApp.useApp();
  const { logout } = useAuth();
  const navigate = useNavigate();

  return useCallback(
    (error: unknown) => {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          message.warning(error.message);
          void logout().then(() => navigate("/login", { replace: true }));
          return;
        }
        message.error(error.message);
        return;
      }
      message.error("알 수 없는 오류가 발생했습니다.");
      console.error(error);
    },
    [message, logout, navigate]
  );
}
