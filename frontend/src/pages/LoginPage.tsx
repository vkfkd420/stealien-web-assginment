import { LockOutlined, UserOutlined } from "@ant-design/icons";
import { Alert, Button, Card, Form, Input, Table, Typography } from "antd";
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
      <Card className="login-card">
        <Typography.Title level={3}>앱 보안 이벤트 관리</Typography.Title>
        <Typography.Paragraph type="secondary">
          {isMockMode ? "MOCK 모드: 브라우저 메모리 데이터로 동작합니다." : "로그인 후 이용할 수 있습니다."}
        </Typography.Paragraph>
        {error && <Alert type="error" title={error} showIcon className="mb-16" />}
        <Form form={form} layout="vertical" onFinish={handleSubmit} requiredMark={false}>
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
      </Card>

      <Card className="login-card" title={`테스트 계정 (비밀번호: ${TEST_PASSWORD})`} size="small">
        <Table
          size="small"
          rowKey="loginId"
          pagination={false}
          dataSource={TEST_ACCOUNTS}
          onRow={(record) => ({
            onClick: () => form.setFieldsValue({ loginId: record.loginId, password: TEST_PASSWORD }),
            className: "clickable"
          })}
          columns={[
            { title: "아이디", dataIndex: "loginId" },
            { title: "역할", dataIndex: "role" },
            { title: "그룹", dataIndex: "group" },
            { title: "조회 가능 앱", dataIndex: "license" }
          ]}
        />
        <Typography.Text type="secondary">행을 누르면 아이디와 비밀번호가 입력됩니다.</Typography.Text>
      </Card>
    </div>
  );
}
