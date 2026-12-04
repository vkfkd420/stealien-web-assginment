import {
  ArrowRightOutlined,
  CloudUploadOutlined,
  LinkOutlined,
  LockOutlined,
  SafetyCertificateFilled,
  TeamOutlined,
  UserOutlined
} from "@ant-design/icons";
import { Alert, Button, Form, Input, Tag, Typography } from "antd";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { ApiError, isMockMode } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import ThemeToggle from "../components/common/ThemeToggle";

const TEST_ACCOUNTS = [
  { loginId: "admin", role: "관리자", group: "-", license: "전체 조회" },
  { loginId: "alpha-admin", role: "그룹관리자", group: "Alpha", license: "그룹 라이선스 전체" },
  { loginId: "alpha-user1", role: "일반", group: "Alpha", license: "Atlas Android, Atlas iOS" },
  { loginId: "alpha-user2", role: "일반", group: "Alpha", license: "Beacon Android" },
  { loginId: "bravo-admin", role: "그룹관리자", group: "Bravo", license: "그룹 라이선스 전체" },
  { loginId: "bravo-user1", role: "일반", group: "Bravo", license: "Cedar Android, Delta iOS" },
  { loginId: "bravo-user2", role: "일반", group: "Bravo", license: "(없음)" }
];
const TEST_PASSWORD = "Passw0rd!";

const ROLE_TAG_COLOR: Record<string, string> = { 관리자: "red", 그룹관리자: "blue", 일반: "default" };

const FEATURES = [
  { icon: <TeamOutlined />, title: "역할·그룹·라이선스 기반 조회", desc: "관리자, 그룹관리자, 일반 사용자마다 볼 수 있는 앱이 다릅니다." },
  { icon: <LinkOutlined />, title: "조회 조건 링크 공유와 저장", desc: "필터가 URL 에 담겨 링크만 보내도 같은 화면이 열립니다." },
  { icon: <CloudUploadOutlined />, title: "JSONL 수집과 줄 단위 검증", desc: "같은 파일을 다시 올려도 중복 없이, 잘못된 줄은 사유와 함께." }
];

/** 넓은 화면 왼쪽의 소개 영역. 장식용 미리보기 행은 데이터셋의 탐지 유형 이름을 쓴다. */
function LoginAside() {
  return (
    <aside className="login-aside">
      <div className="login-aside-brand">
        <span className="brand-mark">
          <SafetyCertificateFilled />
        </span>
        <strong>SecureEvents</strong>
      </div>
      <div className="login-aside-body">
        <h1>
          앱 보안 이벤트를
          <br />
          권한에 맞게, 한눈에.
        </h1>
        <p>탐지 이벤트를 수집하고, 필요한 로그를 찾고, 조회 조건을 팀과 나눕니다.</p>
        <ul className="login-features">
          {FEATURES.map((feature) => (
            <li key={feature.title}>
              <span className="login-feature-icon">{feature.icon}</span>
              <span>
                <strong>{feature.title}</strong>
                <small>{feature.desc}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="login-preview" aria-hidden>
        {[
          ["010001 · 샘플 유형 A", "Atlas iOS"],
          ["020002 · 샘플 유형 D", "Cedar Android"],
          ["030001 · 샘플 유형 E", "Delta iOS"]
        ].map(([code, app]) => (
          <div key={code} className="login-preview-row">
            <span className="login-preview-dot" />
            <span>{code}</span>
            <span className="login-preview-app">{app}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}


export default function LoginPage() {
  const { me, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form] = Form.useForm<{ loginId: string; password: string }>();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const from = (location.state as { from?: string } | null)?.from ?? "/dashboard";

  if (me) return <Navigate to={from} replace />;

  const handleSubmit = async (values: { loginId: string; password: string }) => {
    setSubmitting(true);
    setError(null);
    try {
      await login(values.loginId, values.password);
      navigate(from, { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "로그인에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-split">
      <LoginAside />
      <div className="login-page">
        <div className="login-theme">
          <ThemeToggle />
        </div>
        <div className="login-shell">
          <div className="login-head">
            <span className="brand-mark">
              <SafetyCertificateFilled />
            </span>
            <Typography.Title level={3} className="login-title">
              SecureEvents에 로그인
            </Typography.Title>
            <Typography.Paragraph type="secondary" className="mb-0">
              {isMockMode ? "MOCK 모드 · 브라우저에 저장한 mock 데이터로 동작합니다." : "앱 보안 이벤트를 권한에 맞게 조회합니다."}
            </Typography.Paragraph>
          </div>

          <div className="login-card">
            {error && <Alert type="error" title={error} showIcon className="mb-16" />}
            <Form form={form} layout="vertical" onFinish={handleSubmit} requiredMark={false} size="large">
              <Form.Item name="loginId" label="아이디" rules={[{ required: true, message: "아이디를 입력해 주세요." }]}>
                <Input prefix={<UserOutlined />} autoComplete="username" autoFocus placeholder="admin" />
              </Form.Item>
              <Form.Item name="password" label="비밀번호" rules={[{ required: true, message: "비밀번호를 입력해 주세요." }]}>
                <Input.Password prefix={<LockOutlined />} autoComplete="current-password" placeholder="••••••••" />
              </Form.Item>
              <Button type="primary" htmlType="submit" block loading={submitting} icon={<ArrowRightOutlined />} iconPlacement="end">
                로그인
              </Button>
            </Form>
          </div>

          <div className="test-accounts">
            <div className="test-accounts-head">
              <strong>테스트 계정</strong>
              <span>
                비밀번호 <code>{TEST_PASSWORD}</code> · 누르면 입력됩니다
              </span>
            </div>
            <ul>
              {TEST_ACCOUNTS.map((account) => (
                <li key={account.loginId}>
                  <button type="button" onClick={() => form.setFieldsValue({ loginId: account.loginId, password: TEST_PASSWORD })}>
                    <span className="test-account-id">{account.loginId}</span>
                    <Tag color={ROLE_TAG_COLOR[account.role]}>{account.role}</Tag>
                    <span className="test-account-desc">
                      {account.group !== "-" ? `${account.group} · ` : ""}
                      {account.license}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
