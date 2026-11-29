import type {
  App,
  AppCreateRequest,
  AppImportResult,
  AppUpdateRequest,
  EventImportResult,
  EventOptions,
  EventPage,
  EventSummary,
  Group,
  Me,
  SavedQuery,
  SavedQueryRequest,
  SearchCondition,
  SortDirection,
  User,
  UserCreateRequest,
  UserUpdateRequest
} from "./types";

/**
 * 화면은 이 인터페이스에만 의존한다.
 * real(fetch → Spring Boot) 과 mock(메모리 DB) 구현체가 같은 계약과 같은 업무 규칙을 따른다.
 */
export interface ApiClient {
  auth: {
    login(loginId: string, password: string): Promise<void>;
    logout(): Promise<void>;
    me(): Promise<Me>;
  };
  apps: {
    list(): Promise<App[]>;
    create(request: AppCreateRequest): Promise<App>;
    update(id: number, request: AppUpdateRequest): Promise<App>;
    importFile(file: File): Promise<AppImportResult>;
  };
  groups: {
    list(): Promise<Group[]>;
    create(name: string): Promise<Group>;
    update(id: number, name: string): Promise<Group>;
    remove(id: number): Promise<void>;
    setLicenses(id: number, appIds: number[]): Promise<Group>;
  };
  users: {
    list(): Promise<User[]>;
    create(request: UserCreateRequest): Promise<User>;
    update(id: number, request: UserUpdateRequest): Promise<User>;
    setLicenses(id: number, appIds: number[]): Promise<User>;
  };
  events: {
    search(condition: SearchCondition, page: number, size: number, sort: SortDirection): Promise<EventPage>;
    summary(condition: SearchCondition): Promise<EventSummary>;
    options(): Promise<EventOptions>;
    importFile(file: File): Promise<EventImportResult>;
  };
  savedQueries: {
    list(): Promise<SavedQuery[]>;
    create(request: SavedQueryRequest): Promise<SavedQuery>;
    update(id: number, request: SavedQueryRequest): Promise<SavedQuery>;
    remove(id: number): Promise<void>;
  };
}

/** BE 에러 응답({ code, message })과 같은 형태. mock 도 같은 에러를 던진다. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const isMockMode = import.meta.env.VITE_API_MODE === "mock";

let clientPromise: Promise<ApiClient> | null = null;

/** VITE_API_MODE 는 빌드 시점에 치환되므로 real 빌드에는 mock 코드와 데이터셋이 포함되지 않는다. */
export function loadApiClient(): Promise<ApiClient> {
  if (!clientPromise) {
    clientPromise = isMockMode
      ? import("./mock/mockApi").then((module) => module.createMockApi())
      : import("./real/realApi").then((module) => module.createRealApi());
  }
  return clientPromise;
}
