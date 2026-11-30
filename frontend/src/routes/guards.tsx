import { Button, Result, Spin } from "antd";
import type { ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import type { Role } from "../api/types";
import { useAuth } from "../auth/AuthContext";

/** 로그인하지 않았으면 로그인 화면으로 보내고, 로그인 후 원래 주소로 돌아온다. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { me, loading, signedOut } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="page-center">
        <Spin size="large" />
      </div>
    );
  }
  if (!me) {
    // 로그아웃 직후에는 다른 사용자가 로그인할 수 있으므로 현재 주소를 기억하지 않는다.
    return <Navigate to="/login" replace state={signedOut ? undefined : { from: location.pathname + location.search }} />;
  }
  return <>{children}</>;
}

/** 메뉴 숨김과 별개로 주소를 직접 입력해 들어온 경우도 막는다. 실제 권한 검사는 API 가 한다. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { me } = useAuth();
  const navigate = useNavigate();
  if (!me || !roles.includes(me.user.role)) {
    return (
      <Result
        status="403"
        title="접근 권한이 없습니다"
        subTitle="이 화면은 현재 역할로 사용할 수 없습니다."
        extra={<Button onClick={() => navigate("/dashboard")}>대시보드로 이동</Button>}
      />
    );
  }
  return <>{children}</>;
}
