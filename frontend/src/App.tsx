import { App as AntApp, ConfigProvider, Result, Spin, type ThemeConfig } from "antd";
import koKR from "antd/locale/ko_KR";
import "dayjs/locale/ko";
import { useEffect, useState } from "react";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { loadApiClient, type ApiClient } from "./api/client";
import { AuthProvider } from "./auth/AuthContext";
import DefaultLayout from "./layouts/DefaultLayout";
import LoginPage from "./pages/LoginPage";
import AppsPage from "./pages/apps/AppsPage";
import CollectPage from "./pages/collect/CollectPage";
import DashboardPage from "./pages/dashboard/DashboardPage";
import GroupsPage from "./pages/groups/GroupsPage";
import UsersPage from "./pages/users/UsersPage";
import { RequireAuth, RequireRole } from "./routes/guards";
import "./styles.css";

/**
 * 앱 전체 테마. 뉴트럴(zinc) 톤에 얇은 테두리를 쓰는 요즘 스타일로 맞추고,
 * 강조색(바이올렛)은 차트·선택 표시에만 쓴다. styles.css 의 :root 변수와 값을 맞춘다.
 */
const THEME: ThemeConfig = {
  token: {
    colorPrimary: "#18181b",
    colorInfo: "#6d5dfc",
    colorLink: "#6d5dfc",
    colorBgLayout: "#fafafa",
    colorText: "#09090b",
    colorTextSecondary: "#71717a",
    colorTextTertiary: "#a1a1aa",
    colorBorder: "#e4e4e7",
    colorBorderSecondary: "#ececf0",
    borderRadius: 8,
    borderRadiusLG: 14,
    controlHeight: 36,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    boxShadowSecondary: "0 8px 30px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.04)"
  },
  components: {
    Layout: { siderBg: "#fafafa", bodyBg: "#fafafa" },
    Menu: {
      itemBg: "transparent",
      itemColor: "#52525b",
      itemHoverBg: "#f0f0f2",
      itemHoverColor: "#09090b",
      itemSelectedBg: "#ececef",
      itemSelectedColor: "#09090b",
      itemActiveBg: "#e8e8eb",
      itemHeight: 36,
      itemMarginInline: 10,
      itemMarginBlock: 2,
      itemBorderRadius: 8,
      activeBarBorderWidth: 0
    },
    Card: { headerFontSize: 14, headerHeightSM: 44 },
    Table: { headerBg: "#fafafa", headerColor: "#71717a", headerSplitColor: "transparent", rowHoverBg: "#fafafa", borderColor: "#f0f0f2" },
    Button: { primaryShadow: "none", defaultShadow: "none", dangerShadow: "none", fontWeight: 500 },
    Tag: { defaultBg: "#f4f4f5" },
    Segmented: { itemSelectedBg: "#ffffff", trackBg: "#f4f4f5" },
    Modal: { titleFontSize: 16 }
  }
};

const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    path: "/",
    element: (
      <RequireAuth>
        <DefaultLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: "dashboard", element: <DashboardPage /> },
      {
        path: "collect",
        element: (
          <RequireRole roles={["ADMIN"]}>
            <CollectPage />
          </RequireRole>
        )
      },
      {
        path: "apps",
        element: (
          <RequireRole roles={["ADMIN"]}>
            <AppsPage />
          </RequireRole>
        )
      },
      {
        path: "groups",
        element: (
          <RequireRole roles={["ADMIN"]}>
            <GroupsPage />
          </RequireRole>
        )
      },
      {
        path: "users",
        element: (
          <RequireRole roles={["ADMIN", "GROUP_ADMIN"]}>
            <UsersPage />
          </RequireRole>
        )
      },
      { path: "*", element: <Result status="404" title="페이지를 찾을 수 없습니다" /> }
    ]
  }
]);

export default function App() {
  const [api, setApi] = useState<ApiClient | null>(null);

  useEffect(() => {
    void loadApiClient().then(setApi);
  }, []);

  return (
    <ConfigProvider locale={koKR} theme={THEME}>
      <AntApp>
        {api ? (
          <AuthProvider api={api}>
            <RouterProvider router={router} />
          </AuthProvider>
        ) : (
          <div className="page-center">
            <Spin size="large" />
          </div>
        )}
      </AntApp>
    </ConfigProvider>
  );
}
