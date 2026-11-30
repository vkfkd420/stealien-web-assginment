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

/** 앱 전체 테마. 색·모서리·여백을 여기서 정하고 styles.css 의 변수와 맞춘다. */
const THEME: ThemeConfig = {
  token: {
    colorPrimary: "#4f46e5",
    colorInfo: "#4f46e5",
    colorBgLayout: "#f4f6fb",
    colorTextBase: "#1e2433",
    borderRadius: 10,
    borderRadiusLG: 16,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    controlHeight: 36
  },
  components: {
    Layout: { siderBg: "#111a33", headerBg: "rgba(255, 255, 255, 0.85)", headerHeight: 64, headerPadding: "0 28px" },
    Menu: {
      darkItemBg: "#111a33",
      darkItemSelectedBg: "#4f46e5",
      darkItemColor: "rgba(226, 232, 255, 0.7)",
      darkItemHoverBg: "rgba(255, 255, 255, 0.06)",
      itemHeight: 44,
      itemMarginInline: 12,
      itemBorderRadius: 10
    },
    Card: { headerFontSize: 15 },
    Table: { headerBg: "#f7f8fc", headerColor: "#5b6478", rowHoverBg: "#f5f6ff" },
    Button: { fontWeight: 500, primaryShadow: "0 4px 12px rgba(79, 70, 229, 0.25)" }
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
