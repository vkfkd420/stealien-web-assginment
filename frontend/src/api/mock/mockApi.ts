import { ApiError, type ApiClient } from "../client";
import type { App, Group, Role, SavedQuery, User } from "../types";
import { nextId, type MockDb, type MockSavedQuery, type MockUser } from "./mockDb";
import {
  accessibleAppIds,
  importApps,
  importEvents,
  matchesCondition,
  parseJsonLines,
  resolveScope,
  summarize
} from "./rules";
import { createSeedDb } from "./seed";

const DB_KEY = "mock-db-v1";
const SESSION_KEY = "mock-session-user";

export interface MockApiOptions {
  /** 기본은 브라우저 localStorage. 테스트에서는 null(메모리만 사용). */
  storage?: Storage | null;
  sessionStorage?: Storage | null;
  latencyMs?: number;
  db?: MockDb;
}

const forbidden = (message = "권한이 없습니다.") => new ApiError(403, "FORBIDDEN", message);
const badRequest = (message: string) => new ApiError(400, "BAD_REQUEST", message);
const notFound = (message: string) => new ApiError(404, "NOT_FOUND", message);
const conflict = (message: string) => new ApiError(409, "CONFLICT", message);

/** 브라우저에서 mock 데이터를 초기 상태로 되돌린다. */
export function resetMockData() {
  localStorage.removeItem(DB_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

/**
 * BE 와 같은 계약·규칙을 메모리 DB 로 구현한 ApiClient.
 * 권한 검사는 BE 서비스 계층과 같은 위치(각 API 진입)에서 하고, 같은 상태코드의 ApiError 를 던진다.
 */
export function createMockApi(options: MockApiOptions = {}): ApiClient {
  const storage = options.storage === undefined ? localStorage : options.storage;
  const session = options.sessionStorage === undefined ? sessionStorage : options.sessionStorage;
  const latency = options.latencyMs ?? 150;
  const db: MockDb = options.db ?? load(storage) ?? createSeedDb();
  let memorySessionUserId: number | null = null;

  const save = () => storage?.setItem(DB_KEY, JSON.stringify(db));
  save();

  /** 네트워크 지연과 비동기 흐름을 흉내 내고, 결과는 복사해서 내부 상태가 화면에서 바뀌지 않게 한다. */
  async function run<T>(work: () => T): Promise<T> {
    if (latency > 0) await new Promise((resolve) => setTimeout(resolve, latency));
    const result = work();
    save();
    return structuredClone(result);
  }

  function sessionUserId(): number | null {
    if (!session) return memorySessionUserId;
    const raw = session.getItem(SESSION_KEY);
    return raw ? Number(raw) : null;
  }

  function setSessionUserId(id: number | null) {
    if (!session) {
      memorySessionUserId = id;
    } else if (id === null) {
      session.removeItem(SESSION_KEY);
    } else {
      session.setItem(SESSION_KEY, String(id));
    }
  }

  /** BE CurrentUserProvider: 요청마다 사용자를 다시 읽고, 비활성 사용자는 즉시 차단한다. */
  function me(): MockUser {
    const id = sessionUserId();
    const user = db.users.find((u) => u.id === id);
    if (id === null) throw new ApiError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
    if (!user || !user.enabled) throw new ApiError(401, "UNAUTHORIZED", "사용할 수 없는 계정입니다. 다시 로그인해 주세요.");
    return user;
  }

  function requireRole(user: MockUser, ...roles: Role[]) {
    if (!roles.includes(user.role)) throw forbidden();
  }

  const toApp = (app: App): App => ({ ...app });
  const toUser = (user: MockUser): User => ({
    id: user.id,
    loginId: user.loginId,
    name: user.name,
    role: user.role,
    groupId: user.groupId,
    groupName: db.groups.find((g) => g.id === user.groupId)?.name ?? null,
    enabled: user.enabled,
    licenseAppIds: [...user.licenseAppIds].sort((a, b) => a - b)
  });
  const toGroup = (group: MockDb["groups"][number]): Group => ({
    ...group,
    licenseAppIds: [...group.licenseAppIds].sort((a, b) => a - b),
    memberCount: db.users.filter((u) => u.groupId === group.id).length
  });
  const toSavedQuery = (query: MockSavedQuery, viewer: MockUser): SavedQuery => ({
    id: query.id,
    name: query.name,
    conditions: query.conditions,
    shared: query.shared,
    ownerId: query.ownerId,
    ownerName: db.users.find((u) => u.id === query.ownerId)?.name ?? "",
    mine: query.ownerId === viewer.id,
    createdAt: query.createdAt,
    updatedAt: query.updatedAt
  });

  function accessibleApps(user: MockUser): App[] {
    const scope = accessibleAppIds(db, user);
    return db.apps
      .filter((app) => scope === null || scope.has(app.id))
      .sort((a, b) => a.packageName.localeCompare(b.packageName))
      .map(toApp);
  }

  function findGroup(id: number | null) {
    if (id === null || id === undefined) throw badRequest("소속 그룹을 지정해야 합니다.");
    const group = db.groups.find((g) => g.id === id);
    if (!group) throw badRequest("존재하지 않는 그룹입니다.");
    return group;
  }

  /** 경로로 지정한 그룹(/groups/{id})이 없으면 404. BE GroupService 와 같다. */
  function getGroup(id: number) {
    const group = db.groups.find((g) => g.id === id);
    if (!group) throw notFound("그룹을 찾을 수 없습니다.");
    return group;
  }

  function findManageable(actor: MockUser, id: number): MockUser {
    const target = db.users.find((u) => u.id === id);
    if (!target) throw notFound("사용자를 찾을 수 없습니다.");
    if (target.role === "ADMIN") throw forbidden("관리자 계정은 변경할 수 없습니다.");
    if (actor.role === "GROUP_ADMIN" && (target.role !== "USER" || target.groupId !== actor.groupId)) {
      throw forbidden("자기 그룹의 일반 사용자만 관리할 수 있습니다.");
    }
    return target;
  }

  function findOwnedQuery(actor: MockUser, id: number) {
    const query = db.savedQueries.find((q) => q.id === id);
    if (!query) throw notFound("조회 조건을 찾을 수 없습니다.");
    if (query.ownerId !== actor.id) throw forbidden("작성자만 수정하거나 삭제할 수 있습니다.");
    return query;
  }

  return {
    auth: {
      login: (loginId, password) =>
        run(() => {
          const user = db.users.find((u) => u.loginId === loginId);
          if (!user || user.password !== password) {
            throw new ApiError(401, "UNAUTHORIZED", "아이디 또는 비밀번호가 올바르지 않습니다.");
          }
          if (!user.enabled) throw new ApiError(401, "UNAUTHORIZED", "비활성화된 계정입니다.");
          setSessionUserId(user.id);
        }),
      logout: () => run(() => setSessionUserId(null)),
      me: () =>
        run(() => {
          const user = me();
          return { user: toUser(user), accessibleApps: accessibleApps(user) };
        })
    },

    apps: {
      list: () => run(() => accessibleApps(me())),
      create: (request) =>
        run(() => {
          requireRole(me(), "ADMIN");
          if (!/^[A-Za-z0-9_.]+$/.test(request.packageName)) throw badRequest("packageName: 영문, 숫자, '.', '_' 만 사용할 수 있습니다.");
          if (db.apps.some((a) => a.packageName === request.packageName)) {
            throw conflict(`이미 등록된 패키지명입니다: ${request.packageName}`);
          }
          const app = { id: nextId(db), ...request, enabled: true };
          db.apps.push(app);
          return toApp(app);
        }),
      update: (id, request) =>
        run(() => {
          requireRole(me(), "ADMIN");
          const app = db.apps.find((a) => a.id === id);
          if (!app) throw notFound("앱을 찾을 수 없습니다.");
          app.appName = request.appName;
          app.enabled = request.enabled;
          return toApp(app);
        }),
      importFile: async (file) => {
        const content = await file.text();
        return run(() => {
          requireRole(me(), "ADMIN");
          return importApps(db, parseJsonLines(content));
        });
      }
    },

    groups: {
      list: () =>
        run(() => {
          const user = me();
          requireRole(user, "ADMIN", "GROUP_ADMIN");
          return db.groups.filter((g) => user.role === "ADMIN" || g.id === user.groupId).map(toGroup);
        }),
      create: (name) =>
        run(() => {
          requireRole(me(), "ADMIN");
          if (db.groups.some((g) => g.name === name)) throw conflict("이미 존재하는 그룹명입니다.");
          const group = { id: nextId(db), name, licenseAppIds: [] };
          db.groups.push(group);
          return toGroup(group);
        }),
      update: (id, name) =>
        run(() => {
          requireRole(me(), "ADMIN");
          const group = getGroup(id);
          if (db.groups.some((g) => g.name === name && g.id !== id)) throw conflict("이미 존재하는 그룹명입니다.");
          group.name = name;
          return toGroup(group);
        }),
      remove: (id) =>
        run(() => {
          requireRole(me(), "ADMIN");
          getGroup(id);
          if (db.users.some((u) => u.groupId === id)) {
            throw conflict("소속 사용자가 있는 그룹은 삭제할 수 없습니다. 사용자를 먼저 이동해 주세요.");
          }
          db.groups = db.groups.filter((g) => g.id !== id);
        }),
      setLicenses: (id, appIds) =>
        run(() => {
          requireRole(me(), "ADMIN");
          const group = getGroup(id);
          const requested = [...new Set(appIds)];
          for (const appId of requested) {
            const app = db.apps.find((a) => a.id === appId);
            if (!app) throw badRequest("존재하지 않는 앱이 포함되어 있습니다.");
            if (!group.licenseAppIds.includes(appId) && !app.enabled) {
              throw badRequest(`비활성화된 앱은 라이선스로 부여할 수 없습니다: ${app.packageName}`);
            }
          }
          group.licenseAppIds = requested;
          // 회수한 그룹 라이선스는 소속 사용자의 개인 라이선스에서도 회수
          db.users
            .filter((u) => u.groupId === id)
            .forEach((u) => (u.licenseAppIds = u.licenseAppIds.filter((appId) => requested.includes(appId))));
          return toGroup(group);
        })
    },

    users: {
      list: () =>
        run(() => {
          const user = me();
          requireRole(user, "ADMIN", "GROUP_ADMIN");
          return db.users.filter((u) => user.role === "ADMIN" || u.groupId === user.groupId).map(toUser);
        }),
      create: (request) =>
        run(() => {
          const actor = me();
          requireRole(actor, "ADMIN", "GROUP_ADMIN");
          let groupId: number;
          if (actor.role === "ADMIN") {
            if (request.role === "ADMIN") throw badRequest("관리자 계정은 생성하거나 지정할 수 없습니다.");
            groupId = findGroup(request.groupId).id;
          } else {
            if (request.role !== "USER") throw forbidden("그룹관리자는 일반 사용자만 생성할 수 있습니다.");
            if (request.groupId !== null && request.groupId !== actor.groupId) {
              throw forbidden("자기 그룹에만 사용자를 생성할 수 있습니다.");
            }
            groupId = actor.groupId!;
          }
          if (db.users.some((u) => u.loginId === request.loginId)) throw conflict("이미 사용 중인 아이디입니다.");
          const user: MockUser = {
            id: nextId(db),
            loginId: request.loginId,
            password: request.password,
            name: request.name,
            role: request.role,
            groupId,
            enabled: true,
            licenseAppIds: []
          };
          db.users.push(user);
          return toUser(user);
        }),
      update: (id, request) =>
        run(() => {
          const actor = me();
          requireRole(actor, "ADMIN", "GROUP_ADMIN");
          const target = findManageable(actor, id);
          if (actor.role === "ADMIN") {
            if (request.role === "ADMIN") throw badRequest("관리자 계정은 생성하거나 지정할 수 없습니다.");
            const group = findGroup(request.groupId);
            if (group.id !== target.groupId || request.role !== target.role) target.licenseAppIds = [];
            target.role = request.role;
            target.groupId = group.id;
          } else if (request.role !== target.role || (request.groupId !== null && request.groupId !== target.groupId)) {
            throw forbidden("그룹관리자는 역할과 소속 그룹을 변경할 수 없습니다.");
          }
          if (actor.id === target.id && !request.enabled) throw badRequest("자기 자신은 비활성화할 수 없습니다.");
          target.name = request.name;
          target.enabled = request.enabled;
          if (request.password) target.password = request.password;
          return toUser(target);
        }),
      setLicenses: (id, appIds) =>
        run(() => {
          const actor = me();
          requireRole(actor, "ADMIN", "GROUP_ADMIN");
          const target = findManageable(actor, id);
          if (target.role !== "USER") {
            throw badRequest("개인 라이선스는 일반 사용자에게만 부여합니다. 그룹관리자는 그룹 라이선스 전체를 조회합니다.");
          }
          const group = findGroup(target.groupId);
          const requested = [...new Set(appIds)];
          for (const appId of requested) {
            if (!group.licenseAppIds.includes(appId)) throw badRequest("그룹이 보유하지 않은 앱 라이선스는 부여할 수 없습니다.");
            const app = db.apps.find((a) => a.id === appId)!;
            if (!target.licenseAppIds.includes(appId) && !app.enabled) {
              throw badRequest(`비활성화된 앱은 라이선스로 부여할 수 없습니다: ${app.packageName}`);
            }
          }
          target.licenseAppIds = requested;
          return toUser(target);
        })
    },

    events: {
      search: (condition, page, size, sort) =>
        run(() => {
          const { appIds, excludedAppIds } = resolveScope(db, me(), condition);
          const direction = sort === "asc" ? 1 : -1;
          const matched = db.events
            .filter((event) => matchesCondition(event, condition, appIds))
            .sort((a, b) => direction * (Date.parse(a.occurredAt) - Date.parse(b.occurredAt) || a.id - b.id));
          const pageSize = Math.min(Math.max(size, 1), 100);
          const pageIndex = Math.max(page, 0);
          return {
            content: matched.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize).map((event) => {
              const app = db.apps.find((a) => a.id === event.appId)!;
              return { ...event, packageName: app.packageName, appName: app.appName };
            }),
            page: pageIndex,
            size: pageSize,
            totalElements: matched.length,
            totalPages: Math.ceil(matched.length / pageSize),
            excludedAppIds
          };
        }),
      summary: (condition) =>
        run(() => {
          const { appIds, excludedAppIds } = resolveScope(db, me(), condition);
          return summarize(db, db.events.filter((event) => matchesCondition(event, condition, appIds)), excludedAppIds);
        }),
      options: () =>
        run(() => {
          const scope = accessibleAppIds(db, me());
          const events = db.events.filter((event) => scope === null || scope.has(event.appId));
          return {
            detectCodes: [...new Set(events.map((e) => e.detectCode))].sort(),
            appVersions: [...new Set(events.map((e) => e.appVersion))].sort()
          };
        }),
      importFile: async (file) => {
        const content = await file.text();
        return run(() => {
          requireRole(me(), "ADMIN");
          return importEvents(db, parseJsonLines(content));
        });
      }
    },

    savedQueries: {
      list: () =>
        run(() => {
          const viewer = me();
          return db.savedQueries
            .filter((query) => {
              if (query.ownerId === viewer.id) return true;
              if (!query.shared) return false;
              const owner = db.users.find((u) => u.id === query.ownerId);
              return viewer.role === "ADMIN" || owner?.role === "ADMIN" || (owner?.groupId != null && owner.groupId === viewer.groupId);
            })
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .map((query) => toSavedQuery(query, viewer));
        }),
      create: (request) =>
        run(() => {
          const viewer = me();
          const now = new Date().toISOString();
          const query: MockSavedQuery = { id: nextId(db), ownerId: viewer.id, createdAt: now, updatedAt: now, ...request };
          db.savedQueries.push(query);
          return toSavedQuery(query, viewer);
        }),
      update: (id, request) =>
        run(() => {
          const viewer = me();
          const query = findOwnedQuery(viewer, id);
          Object.assign(query, request, { updatedAt: new Date().toISOString() });
          return toSavedQuery(query, viewer);
        }),
      remove: (id) =>
        run(() => {
          const viewer = me();
          findOwnedQuery(viewer, id);
          db.savedQueries = db.savedQueries.filter((q) => q.id !== id);
        })
    }
  };
}

function load(storage: Storage | null): MockDb | null {
  const raw = storage?.getItem(DB_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MockDb;
  } catch {
    return null;
  }
}
