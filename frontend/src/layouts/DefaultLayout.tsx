import {
  AppstoreOutlined,
  CloudUploadOutlined,
  DashboardOutlined,
  DownOutlined,
  LogoutOutlined,
  ReloadOutlined,
  SafetyCertificateFilled,
  TeamOutlined,
  UserOutlined
} from "@ant-design/icons";
import { App as AntApp, Avatar, Dropdown, Grid, Layout, Menu, Tag, Typography } from "antd";
import type { ReactNode } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { isMockMode } from "../api/client";
import type { Role } from "../api/types";
import { useAuth, useMe } from "../auth/AuthContext";
import { ROLE_COLOR, ROLE_LABEL } from "../utils/format";

interface MenuItem {
  key: string;
  label: string;
  /** 모바일 하단 탭바에 쓰는 짧은 이름 */
  shortLabel: string;
  icon: ReactNode;
  roles: Role[];
}

/** 역할별로 보이는 메뉴. 라우트 가드(RequireRole)와 같은 기준을 쓴다. */
export const MENU_ITEMS: MenuItem[] = [
  { key: "/dashboard", label: "대시보드", shortLabel: "대시보드", icon: <DashboardOutlined />, roles: ["ADMIN", "GROUP_ADMIN", "USER"] },
  { key: "/collect", label: "이벤트 수집", shortLabel: "수집", icon: <CloudUploadOutlined />, roles: ["ADMIN"] },
  { key: "/apps", label: "앱 관리", shortLabel: "앱", icon: <AppstoreOutlined />, roles: ["ADMIN"] },
  { key: "/groups", label: "그룹 관리", shortLabel: "그룹", icon: <TeamOutlined />, roles: ["ADMIN"] },
  { key: "/users", label: "사용자 관리", shortLabel: "사용자", icon: <UserOutlined />, roles: ["ADMIN", "GROUP_ADMIN"] }
];

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "brand brand-compact" : "brand"}>
      <span className="brand-mark">
        <SafetyCertificateFilled />
      </span>
      {!compact && (
        <span className="brand-text">
          <strong>SecureEvents</strong>
          <small>앱 보안 이벤트 관리</small>
        </span>
      )}
    </div>
  );
}

/**
 * 넓은 화면(lg 이상): 왼쪽 사이드바 + 상단 헤더.
 * 좁은 화면: 상단 앱바 + 하단 탭바(모바일 앱 형태).
 */
export default function DefaultLayout() {
  const { user } = useMe();
  const { logout } = useAuth();
  const { modal } = AntApp.useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const narrow = !Grid.useBreakpoint().lg;
  const menuItems = MENU_ITEMS.filter((item) => item.roles.includes(user.role));
  const current = MENU_ITEMS.find((item) => location.pathname.startsWith(item.key));

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const handleResetMock = () =>
    modal.confirm({
      title: "mock 데이터를 초기 상태로 되돌릴까요?",
      content: "브라우저에 저장한 mock 데이터가 모두 지워지고 시드 데이터로 다시 시작합니다.",
      okText: "초기화",
      cancelText: "취소",
      onOk: async () => {
        const { resetMockData } = await import("../api/mock/mockApi");
        resetMockData();
        window.location.assign("/login");
      }
    });

  const initial = user.name.trim().charAt(0) || user.loginId.charAt(0).toUpperCase();

  const userMenu = (
    <Dropdown
      trigger={["click"]}
      placement="bottomRight"
      menu={{
        items: [
          {
            key: "profile",
            disabled: true,
            label: (
              <div className="user-menu-profile">
                <strong>{user.name}</strong>
                <span>{user.loginId}</span>
                <span>
                  <Tag color={ROLE_COLOR[user.role]}>{ROLE_LABEL[user.role]}</Tag>
                  {user.groupName && <Tag>{user.groupName}</Tag>}
                </span>
              </div>
            )
          },
          { type: "divider" },
          ...(isMockMode ? [{ key: "reset", icon: <ReloadOutlined />, label: "mock 데이터 초기화", onClick: handleResetMock }] : []),
          { key: "logout", icon: <LogoutOutlined />, label: "로그아웃", danger: true, onClick: () => void handleLogout() }
        ]
      }}
    >
      <button type="button" className="user-chip" aria-label="내 계정 메뉴">
        <Avatar size={32} className="user-avatar">
          {initial}
        </Avatar>
        {!narrow && (
          <span className="user-chip-text">
            <strong>{user.name}</strong>
            <small>{user.groupName ? `${ROLE_LABEL[user.role]} · ${user.groupName}` : ROLE_LABEL[user.role]}</small>
          </span>
        )}
        {!narrow && <DownOutlined className="user-chip-caret" />}
      </button>
    </Dropdown>
  );

  const mockTag = isMockMode && (
    <Tag color="purple" className="mock-tag">
      MOCK
    </Tag>
  );

  if (narrow) {
    return (
      <Layout className="app-layout app-layout-mobile">
        <header className="mobile-appbar">
          <Brand compact />
          <Typography.Text strong className="mobile-appbar-title">
            {current?.label ?? "SecureEvents"}
          </Typography.Text>
          {mockTag}
          {userMenu}
        </header>
        <Layout.Content className="app-content">
          <Outlet />
        </Layout.Content>
        <nav className="mobile-tabbar" aria-label="주 메뉴">
          {menuItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={item.key === current?.key ? "tab-item active" : "tab-item"}
              onClick={() => navigate(item.key)}
            >
              <span className="tab-icon">{item.icon}</span>
              <span className="tab-label">{item.shortLabel}</span>
            </button>
          ))}
        </nav>
      </Layout>
    );
  }

  return (
    <Layout className="app-layout">
      <Layout.Sider width={240} theme="dark" className="app-sider">
        <Brand />
        <div className="sider-section-label">메뉴</div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={current ? [current.key] : []}
          items={menuItems.map(({ key, label, icon }) => ({ key, label, icon }))}
          onClick={({ key }) => navigate(key)}
        />
      </Layout.Sider>
      <Layout>
        <Layout.Header className="app-header">
          <div className="app-header-left">
            <span className="breadcrumb-root">SecureEvents</span>
            <span className="breadcrumb-sep">/</span>
            <span className="breadcrumb-current">{current?.label ?? ""}</span>
            {mockTag}
          </div>
          {userMenu}
        </Layout.Header>
        <Layout.Content className="app-content">
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
