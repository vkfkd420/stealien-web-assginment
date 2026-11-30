import {
  AppstoreOutlined,
  CloudUploadOutlined,
  DashboardOutlined,
  LogoutOutlined,
  ReloadOutlined,
  SafetyCertificateFilled,
  SearchOutlined,
  TeamOutlined,
  UserOutlined
} from "@ant-design/icons";
import { App as AntApp, Avatar, Dropdown, Grid, Layout, Menu, Tag, Typography } from "antd";
import { useEffect, useState, type ReactNode } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { isMockMode } from "../api/client";
import type { Role } from "../api/types";
import { useAuth, useMe } from "../auth/AuthContext";
import CommandPalette, { type CommandItem } from "../components/common/CommandPalette";
import ThemeToggle, { THEME_MODE_ICON } from "../components/common/ThemeToggle";
import { THEME_MODE_LABEL, useThemeMode, type ThemeMode } from "../theme/ThemeMode";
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

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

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
 * 넓은 화면(lg 이상): 밝은 사이드바 + 테두리 있는 본문 패널(inset).
 * 좁은 화면: 상단 앱바 + 떠 있는 하단 탭바(모바일 앱 형태).
 * 어디서든 Ctrl/⌘ + K 로 빠른 이동 메뉴를 연다.
 */
export default function DefaultLayout() {
  const { user } = useMe();
  const { logout } = useAuth();
  const { modal } = AntApp.useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const narrow = !Grid.useBreakpoint().lg;
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { mode: themeMode, setMode: setThemeMode } = useThemeMode();
  const themeModes: ThemeMode[] = ["light", "dark", "system"];
  const menuItems = MENU_ITEMS.filter((item) => item.roles.includes(user.role));
  const current = MENU_ITEMS.find((item) => location.pathname.startsWith(item.key));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  const commands: CommandItem[] = [
    ...menuItems.map((item) => ({ key: item.key, label: item.label, icon: item.icon, group: "이동", run: () => navigate(item.key) })),
    ...(isMockMode ? [{ key: "reset", label: "mock 데이터 초기화", icon: <ReloadOutlined />, group: "동작", run: handleResetMock }] : []),
    ...themeModes.map((value) => ({
      key: `theme-${value}`,
      label: `테마: ${THEME_MODE_LABEL[value]}`,
      icon: THEME_MODE_ICON[value],
      group: "화면",
      run: () => setThemeMode(value)
    })),
    { key: "logout", label: "로그아웃", icon: <LogoutOutlined />, group: "동작", run: () => void handleLogout() }
  ];

  const initial = user.name.trim().charAt(0) || user.loginId.charAt(0).toUpperCase();
  const roleText = user.groupName ? `${ROLE_LABEL[user.role]} · ${user.groupName}` : ROLE_LABEL[user.role];

  const userMenu = (trigger: ReactNode, placement: "topLeft" | "bottomRight") => (
    <Dropdown
      trigger={["click"]}
      placement={placement}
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
          {
            key: "theme",
            icon: THEME_MODE_ICON[themeMode],
            label: `테마: ${THEME_MODE_LABEL[themeMode]}`,
            children: themeModes.map((value) => ({
              key: `theme-${value}`,
              icon: THEME_MODE_ICON[value],
              label: THEME_MODE_LABEL[value],
              onClick: () => setThemeMode(value)
            }))
          },
          ...(isMockMode ? [{ key: "reset", icon: <ReloadOutlined />, label: "mock 데이터 초기화", onClick: handleResetMock }] : []),
          { key: "logout", icon: <LogoutOutlined />, label: "로그아웃", danger: true, onClick: () => void handleLogout() }
        ]
      }}
    >
      {trigger}
    </Dropdown>
  );

  const avatar = (size: number) => (
    <Avatar size={size} className="user-avatar">
      {initial}
    </Avatar>
  );

  const mockTag = isMockMode && <span className="mock-badge">MOCK</span>;
  const palette = <CommandPalette open={paletteOpen} items={commands} onClose={() => setPaletteOpen(false)} />;

  if (narrow) {
    return (
      <Layout className="app-layout app-layout-mobile">
        <header className="mobile-appbar">
          <Brand compact />
          <Typography.Text strong className="mobile-appbar-title">
            {current?.label ?? "SecureEvents"}
          </Typography.Text>
          {mockTag}
          {userMenu(
            <button type="button" className="icon-button" aria-label="내 계정 메뉴">
              {avatar(30)}
            </button>,
            "bottomRight"
          )}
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
        {palette}
      </Layout>
    );
  }

  return (
    <Layout className="app-layout app-layout-desktop">
      <Layout.Sider width={248} className="app-sider">
        <div className="sider-inner">
          <Brand />
          <button type="button" className="search-trigger" onClick={() => setPaletteOpen(true)}>
            <SearchOutlined />
            <span className="search-trigger-label">빠른 이동</span>
            <kbd>{IS_MAC ? "⌘" : "Ctrl"} K</kbd>
          </button>
          <div className="sider-section-label">메뉴</div>
          <Menu
            mode="inline"
            selectedKeys={current ? [current.key] : []}
            items={menuItems.map(({ key, label, icon }) => ({ key, label, icon }))}
            onClick={({ key }) => navigate(key)}
          />
          <div className="sider-spacer" />
          {userMenu(
            <button type="button" className="sider-user" aria-label="내 계정 메뉴">
              {avatar(34)}
              <span className="sider-user-text">
                <strong>{user.name}</strong>
                <small>{roleText}</small>
              </span>
            </button>,
            "topLeft"
          )}
        </div>
      </Layout.Sider>
      <Layout className="app-main">
        <div className="app-panel">
          <header className="app-header">
            <div className="app-header-left">
              <span className="breadcrumb-root">SecureEvents</span>
              <span className="breadcrumb-sep">/</span>
              <span className="breadcrumb-current">{current?.label ?? ""}</span>
            </div>
            <div className="app-header-right">
              {mockTag}
              <ThemeToggle />
            </div>
          </header>
          <Layout.Content className="app-content">
            <Outlet />
          </Layout.Content>
        </div>
      </Layout>
      {palette}
    </Layout>
  );
}
