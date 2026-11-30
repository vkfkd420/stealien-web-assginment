import { CheckCircleFilled, LockOutlined, SafetyCertificateFilled, UserOutlined } from "@ant-design/icons";
import { Alert, Button, Form, Input, Tag, Typography } from "antd";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { ApiError, isMockMode } from "../api/client";
import { useAuth } from "../auth/AuthContext";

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
  "역할·그룹·앱 라이선스에 따라 볼 수 있는 이벤트만 조회",
  "JSONL 이벤트 수집과 줄 단위 검증, 중복 수집 방지",
  "조회 조건 저장과 그룹 내 공유, 링크로 같은 조건 열기"
];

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
    <div className="login-page">
      <section className="login-hero">
        <div className="login-hero-inner">
          <div className="brand">
            <span className="brand-mark">
              <SafetyCertificateFilled />
            </span>
            <span className="brand-text">
              <strong>SecureEvents</strong>
              <small>앱 보안 이벤트 관리</small>
            </span>
          </div>
          <h1>
            앱에서 탐지된 보안 이벤트를
            <br />
            권한에 맞게 한눈에.
          </h1>
          <ul className="login-features">
            {FEATURES.map((feature) => (
              <li key={feature}>
                <CheckCircleFilled /> {feature}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <Typography.Title level={3} className="login-title">
            로그인
          </Typography.Title>
          <Typography.Paragraph type="secondary">
            {isMockMode ? "MOCK 모드: 브라우저에 저장한 mock 데이터로 동작합니다." : "계정으로 로그인해 주세요."}
          </Typography.Paragraph>
          {error && <Alert type="error" title={error} showIcon className="mb-16" />}
          <Form form={form} layout="vertical" onFinish={handleSubmit} requiredMark={false} size="large">
            <Form.Item name="loginId" label="아이디" rules={[{ required: true, message: "아이디를 입력해 주세요." }]}>
              <Input prefix={<UserOutlined />} autoComplete="username" autoFocus />
            </Form.Item>
            <Form.Item name="password" label="비밀번호" rules={[{ required: true, message: "비밀번호를 입력해 주세요." }]}>
              <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={submitting}>
              로그인
            </Button>
          </Form>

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
      </section>
    </div>
  );
}
