import { App as AntApp, ConfigProvider, Result, Spin } from "antd";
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
import { buildTheme, ThemeModeProvider } from "./theme/ThemeMode";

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
    <ThemeModeProvider>
      {(resolved) => (
        <ConfigProvider locale={koKR} theme={buildTheme(resolved)}>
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
      )}
    </ThemeModeProvider>
  );
}
