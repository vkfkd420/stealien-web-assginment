import { ApiError, type ApiClient } from "../client";
import type { ApiErrorBody, SearchCondition } from "../types";

type Method = "GET" | "POST" | "PUT" | "DELETE";

async function request<T>(method: Method, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, credentials: "same-origin", headers: {} };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "서버에 연결할 수 없습니다.");
  }
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(response.status, error?.code ?? "HTTP_ERROR", error?.message ?? `요청에 실패했습니다. (${response.status})`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

const getApi = <T>(url: string) => request<T>("GET", url);
const postApi = <T>(url: string, body?: unknown) => request<T>("POST", url, body);
const putApi = <T>(url: string, body?: unknown) => request<T>("PUT", url, body);
const deleteApi = <T>(url: string) => request<T>("DELETE", url);

/** 배열은 appIds=1&appIds=2 형태로 보낸다 (Spring 바인딩 규칙). 빈 값은 보내지 않는다. */
export function toQueryString(condition: SearchCondition, extra: Record<string, string | number> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(condition)) {
    if (value === null || value === undefined || value === "") continue;
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(key, String(item)));
    } else {
      params.append(key, String(value));
    }
  }
  for (const [key, value] of Object.entries(extra)) {
    params.append(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

function fileForm(file: File): FormData {
  const form = new FormData();
  form.append("file", file);
  return form;
}

export function createRealApi(): ApiClient {
  return {
    auth: {
      login: (loginId, password) => postApi("/api/auth/login", { loginId, password }),
      logout: () => postApi("/api/auth/logout"),
      me: () => getApi("/api/auth/me")
    },
    apps: {
      list: () => getApi("/api/apps"),
      create: (body) => postApi("/api/apps", body),
      update: (id, body) => putApi(`/api/apps/${id}`, body),
      importFile: (file) => postApi("/api/apps/import", fileForm(file))
    },
    groups: {
      list: () => getApi("/api/groups"),
      create: (name) => postApi("/api/groups", { name }),
      update: (id, name) => putApi(`/api/groups/${id}`, { name }),
      remove: (id) => deleteApi(`/api/groups/${id}`),
      setLicenses: (id, appIds) => putApi(`/api/groups/${id}/licenses`, { appIds })
    },
    users: {
      list: () => getApi("/api/users"),
      create: (body) => postApi("/api/users", body),
      update: (id, body) => putApi(`/api/users/${id}`, body),
      setLicenses: (id, appIds) => putApi(`/api/users/${id}/licenses`, { appIds })
    },
    events: {
      search: (condition, page, size, sort) => getApi(`/api/events${toQueryString(condition, { page, size, sort })}`),
      summary: (condition) => getApi(`/api/events/summary${toQueryString(condition)}`),
      options: () => getApi("/api/events/options"),
      importFile: (file) => postApi("/api/events/import", fileForm(file))
    },
    savedQueries: {
      list: () => getApi("/api/saved-queries"),
      create: (body) => postApi("/api/saved-queries", body),
      update: (id, body) => putApi(`/api/saved-queries/${id}`, body),
      remove: (id) => deleteApi(`/api/saved-queries/${id}`)
    }
  };
}
