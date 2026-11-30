import {
  AppstoreOutlined,
  CloudUploadOutlined,
  DashboardOutlined,
  LogoutOutlined,
  TeamOutlined,
  UserOutlined
} from "@ant-design/icons";
import { Button, Grid, Layout, Menu, Popconfirm, Tag, Typography } from "antd";
import { useState, type ReactNode } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { isMockMode } from "../api/client";
import type { Role } from "../api/types";
import { useAuth, useMe } from "../auth/AuthContext";
import { ROLE_COLOR, ROLE_LABEL } from "../utils/format";

interface MenuItem {
  key: string;
  label: string;
  icon: ReactNode;
  roles: Role[];
}

/** 역할별로 보이는 메뉴. 라우트 가드(RequireRole)와 같은 기준을 쓴다. */
export const MENU_ITEMS: MenuItem[] = [
  { key: "/dashboard", label: "대시보드", icon: <DashboardOutlined />, roles: ["ADMIN", "GROUP_ADMIN", "USER"] },
  { key: "/collect", label: "이벤트 수집", icon: <CloudUploadOutlined />, roles: ["ADMIN"] },
  { key: "/apps", label: "앱 관리", icon: <AppstoreOutlined />, roles: ["ADMIN"] },
  { key: "/groups", label: "그룹 관리", icon: <TeamOutlined />, roles: ["ADMIN"] },
  { key: "/users", label: "사용자 관리", icon: <UserOutlined />, roles: ["ADMIN", "GROUP_ADMIN"] }
];

export default function DefaultLayout() {
  const { user } = useMe();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const selected = MENU_ITEMS.find((item) => location.pathname.startsWith(item.key))?.key;
  // 좁은 화면(lg 미만)에서는 메뉴가 본문 위에 겹쳐 열리므로, 메뉴를 고르면 닫는다.
  const [collapsed, setCollapsed] = useState(false);
  const narrow = !Grid.useBreakpoint().lg;

  const handleResetMock = async () => {
    const { resetMockData } = await import("../api/mock/mockApi");
    resetMockData();
    window.location.assign("/login");
  };

  return (
    <Layout className="app-layout">
      <Layout.Sider
        breakpoint="lg"
        collapsedWidth={0}
        width={220}
        theme="light"
        className="app-sider"
        collapsed={collapsed}
        onCollapse={setCollapsed}
      >
        <div className="app-logo">App Security Events</div>
        <Menu
          mode="inline"
          selectedKeys={selected ? [selected] : []}
          items={MENU_ITEMS.filter((item) => item.roles.includes(user.role)).map(({ key, label, icon }) => ({ key, label, icon }))}
          onClick={({ key }) => {
            navigate(key);
            if (narrow) setCollapsed(true);
          }}
        />
      </Layout.Sider>
      <Layout>
        <Layout.Header className="app-header">
          <div className="app-header-left">
            {isMockMode && (
              <Popconfirm title="mock 데이터를 초기 상태로 되돌릴까요?" onConfirm={handleResetMock}>
                <Tag color="purple" className="clickable">
                  MOCK 모드 · 데이터 초기화
                </Tag>
              </Popconfirm>
            )}
          </div>
          <div className="app-header-right">
            <Tag color={ROLE_COLOR[user.role]}>{ROLE_LABEL[user.role]}</Tag>
            {user.groupName && (
              <Typography.Text type="secondary" className="hide-on-mobile">
                {user.groupName}
              </Typography.Text>
            )}
            <Typography.Text strong className="hide-on-mobile">
              {user.name} ({user.loginId})
            </Typography.Text>
            <Button
              icon={<LogoutOutlined />}
              onClick={async () => {
                await logout();
                navigate("/login", { replace: true });
              }}
            >
              <span className="hide-on-mobile">로그아웃</span>
            </Button>
          </div>
        </Layout.Header>
        <Layout.Content className="app-content">
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
