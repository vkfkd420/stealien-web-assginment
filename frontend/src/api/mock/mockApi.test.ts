import { beforeEach, describe, expect, it } from "vitest";
import { ApiError, type ApiClient } from "../client";
import { createMockApi } from "./mockApi";
import { MOCK_PASSWORD } from "./seed";

// BE ApiIntegrationTest 와 같은 시나리오를 mock 에서 검증한다 (mock 과 BE 의 규칙이 같다는 근거).

let api: ApiClient;

const login = async (loginId: string) => {
  await api.auth.login(loginId, MOCK_PASSWORD);
};

const total = async (loginId: string) => {
  await login(loginId);
  return (await api.events.search({}, 0, 20, "desc")).totalElements;
};

const appId = async (packageName: string) => {
  await login("admin");
  return (await api.apps.list()).find((app) => app.packageName === packageName)!.id;
};

const expectStatus = async (promise: Promise<unknown>, status: number) => {
  await expect(promise).rejects.toBeInstanceOf(ApiError);
  await promise.catch((e: ApiError) => expect(e.status).toBe(status));
};

beforeEach(() => {
  api = createMockApi({ storage: null, sessionStorage: null, latencyMs: 0 });
});

describe("mock api - 인증", () => {
  it("로그인하지 않으면 401, 비밀번호가 틀리면 401", async () => {
    await expectStatus(api.events.search({}, 0, 20, "desc"), 401);
    await expectStatus(api.auth.login("admin", "wrong"), 401);
  });

  it("me 는 그룹 라이선스 ∩ 개인 라이선스 앱을 돌려준다", async () => {
    await login("alpha-user1");
    const me = await api.auth.me();
    expect(me.user.role).toBe("USER");
    expect(me.accessibleApps.map((a) => a.packageName).sort()).toEqual(["com.example.atlas.android", "com.example.atlas.ios"]);
  });
});

describe("mock api - 이벤트 조회 범위", () => {
  it("역할과 라이선스에 따라 조회 범위가 달라진다", async () => {
    expect(await total("admin")).toBe(100);
    expect(await total("alpha-admin")).toBe(5 + 11 + 9 + 14);
    expect(await total("alpha-user1")).toBe(5 + 11);
    expect(await total("bravo-user1")).toBe(17 + 19);
    expect(await total("bravo-user2")).toBe(0);
  });

  it("권한 밖의 앱을 조건에 넣으면 제외하고 excludedAppIds 로 알려준다", async () => {
    const cedarAndroid = await appId("com.example.cedar.android");
    await login("alpha-user1");
    const page = await api.events.search({ appIds: [cedarAndroid] }, 0, 20, "desc");
    expect(page.totalElements).toBe(0);
    expect(page.excludedAppIds).toEqual([cedarAndroid]);
  });

  it("detect_code 앞자리 0을 보존한다", async () => {
    await login("admin");
    const page = await api.events.search({ detectCodes: ["010001"] }, 0, 100, "desc");
    expect(page.totalElements).toBe(20);
    expect(page.content.every((e) => e.detectCode === "010001")).toBe(true);
  });

  it("기간 조건은 from 이상 to 미만이다", async () => {
    await login("admin");
    const all = await api.events.summary({});
    const firstDay = all.byDate[0];
    const day = await api.events.summary({ from: `${firstDay.key}T00:00:00+09:00`, to: `${firstDay.key}T23:59:59.999+09:00` });
    expect(day.total).toBe(firstDay.count);
  });
});

describe("mock api - 관리 권한", () => {
  it("일반 사용자는 관리 API 403, 그룹관리자는 자기 그룹 사용자만 본다", async () => {
    await login("alpha-user1");
    await expectStatus(api.users.list(), 403);
    await expectStatus(api.groups.list(), 403);

    await login("alpha-admin");
    const users = await api.users.list();
    expect(users).toHaveLength(3);
    expect(users.every((u) => u.groupName === "Alpha")).toBe(true);
    await expectStatus(api.groups.create("New"), 403);
    await expectStatus(api.apps.create({ packageName: "com.x", appName: "X", osType: "aos" }), 403);
  });

  it("그룹관리자는 그룹 라이선스 안에서만, 자기 그룹 사용자에게만 부여한다", async () => {
    const cedarAndroid = await appId("com.example.cedar.android");
    const beaconIos = await appId("com.example.beacon.ios");
    await login("admin");
    const all = await api.users.list();
    const bravoUser = all.find((u) => u.loginId === "bravo-user1")!;
    const alphaUser2 = all.find((u) => u.loginId === "alpha-user2")!;

    await login("alpha-admin");
    await expectStatus(api.users.setLicenses(bravoUser.id, []), 403);
    await expectStatus(api.users.setLicenses(alphaUser2.id, [cedarAndroid]), 400);
    await expect(api.users.setLicenses(alphaUser2.id, [beaconIos])).resolves.toMatchObject({ licenseAppIds: [beaconIos] });

    await expectStatus(api.users.create({ loginId: "alpha-new", password: "Passw0rd!", name: "신규", role: "GROUP_ADMIN", groupId: null }), 403);
    const created = await api.users.create({ loginId: "alpha-new", password: "Passw0rd!", name: "신규", role: "USER", groupId: null });
    expect(created.groupName).toBe("Alpha");
  });

  it("그룹 라이선스를 회수하면 소속 사용자 라이선스도 회수된다", async () => {
    const beacon = [await appId("com.example.beacon.android"), await appId("com.example.beacon.ios")];
    await login("admin");
    const alpha = (await api.groups.list()).find((g) => g.name === "Alpha")!;
    await api.groups.setLicenses(alpha.id, beacon);
    expect(await total("alpha-user1")).toBe(0);
    expect(await total("alpha-user2")).toBe(9);
  });

  it("비활성화한 사용자는 기존 세션도 즉시 차단된다", async () => {
    await login("admin");
    const target = (await api.users.list()).find((u) => u.loginId === "alpha-user2")!;
    await api.users.update(target.id, { name: target.name, role: "USER", groupId: target.groupId, enabled: false });
    await expectStatus(api.auth.login("alpha-user2", MOCK_PASSWORD), 401);
  });
});

describe("mock api - 수집과 조회 조건 공유", () => {
  const file = (content: string) => new File([content], "events.jsonl");

  it("이벤트 수집은 멱등이고 줄 단위로 검증한다", async () => {
    await login("admin");
    const line = (id: string, extra: Record<string, unknown> = {}) =>
      JSON.stringify({
        event_id: id,
        package_name: "com.example.atlas.ios",
        app_name: "Atlas iOS",
        app_version: "1.0.0",
        appVer: "1.0.0",
        osType: "ios",
        device: "iPhone16,1",
        detect_code: "010001",
        occurred_at: "2026-10-15T10:00:00+09:00",
        ...extra
      });
    const result = await api.events.importFile(
      file([line("evt-new-1"), line("evt-0060"), line("evt-new-2", { detect_code: 10001 }), line("evt-new-3", { package_name: "com.unknown" }), "not-json"].join("\n"))
    );
    expect(result).toMatchObject({ inserted: 1, duplicated: 1, rejected: 3 });

    await login("alpha-admin");
    await expectStatus(api.events.importFile(file(line("evt-new-9"))), 403);
  });

  it("공유 조건은 같은 그룹에만 보이고 작성자만 수정·삭제한다", async () => {
    await login("alpha-user1");
    const alphaList = await api.savedQueries.list();
    expect(alphaList).toHaveLength(1);
    expect(alphaList[0].mine).toBe(false);

    await login("bravo-user1");
    expect(await api.savedQueries.list()).toHaveLength(0);
    await expectStatus(api.savedQueries.remove(alphaList[0].id), 403);

    await api.savedQueries.create({ name: "내 조건", shared: false, conditions: { detectCodes: ["020001"] } });
    expect((await api.savedQueries.list())[0].conditions.detectCodes).toEqual(["020001"]);
  });
});

// BE ErrorCaseIntegrationTest 와 같은 오류 케이스를 mock 에서 검증한다.
describe("mock api - 오류 케이스", () => {
  const groupId = async (name: string) => (await api.groups.list()).find((g) => g.name === name)!.id;
  const userId = async (loginId: string) => (await api.users.list()).find((u) => u.loginId === loginId)!.id;

  it("없는 대상은 404", async () => {
    await login("admin");
    await expectStatus(api.groups.update(999999, "X"), 404);
    await expectStatus(api.groups.remove(999999), 404);
    await expectStatus(api.apps.update(999999, { appName: "X", enabled: true }), 404);
    await expectStatus(api.users.update(999999, { name: "X", role: "USER", groupId: await groupId("Alpha"), enabled: true }), 404);
    await expectStatus(api.savedQueries.remove(999999), 404);
  });

  it("중복·참조 중인 데이터는 409", async () => {
    await login("admin");
    const alpha = await groupId("Alpha");
    await expectStatus(api.users.create({ loginId: "alpha-user1", password: "Passw0rd!", name: "중복", role: "USER", groupId: alpha }), 409);
    await expectStatus(api.apps.create({ packageName: "com.example.atlas.ios", appName: "중복", osType: "ios" }), 409);
    await expectStatus(api.groups.create("Bravo"), 409);
    await expectStatus(api.groups.update(alpha, "Bravo"), 409);
    await expectStatus(api.groups.remove(alpha), 409);
  });

  it("업무 규칙 위반은 400·403", async () => {
    await login("admin");
    const alpha = await groupId("Alpha");
    await expectStatus(api.users.create({ loginId: "admin2", password: "Passw0rd!", name: "관리자2", role: "ADMIN", groupId: alpha }), 400);
    await expectStatus(api.users.update(await userId("admin"), { name: "관리자", role: "USER", groupId: alpha, enabled: false }), 403);
    await expectStatus(api.users.create({ loginId: "no-group", password: "Passw0rd!", name: "무소속", role: "USER", groupId: null }), 400);
    await expectStatus(api.users.setLicenses(await userId("alpha-admin"), [await appId("com.example.atlas.ios")]), 400);
    await login("admin");
    await expectStatus(api.groups.setLicenses(alpha, [999999]), 400);
    await expectStatus(api.apps.create({ packageName: "com.bad name", appName: "Bad", osType: "aos" }), 400);

    await login("alpha-admin");
    await expectStatus(
      api.users.update(await userId("alpha-user1"), { name: "Alpha 사용자1", role: "GROUP_ADMIN", groupId: alpha, enabled: true }),
      403
    );
  });

  it("비활성 앱은 새 라이선스로 부여할 수 없다", async () => {
    const atlasIos = await appId("com.example.atlas.ios");
    await api.apps.update(atlasIos, { appName: "Atlas iOS", enabled: false });
    const alpha = await groupId("Alpha");
    await api.groups.setLicenses(alpha, [await appId("com.example.beacon.android")]);
    await expectStatus(api.groups.setLicenses(alpha, [atlasIos]), 400);
  });

  it("이벤트 수집은 거부 사유를 줄 번호와 함께 돌려준다", async () => {
    const deltaIos = await appId("com.example.delta.ios");
    await api.apps.update(deltaIos, { appName: "Delta iOS", enabled: false });
    const line = (id: string, extra: Record<string, unknown>) =>
      JSON.stringify({
        event_id: id,
        package_name: "com.example.atlas.ios",
        app_name: "X",
        app_version: "1.0.0",
        osType: "ios",
        device: "D",
        detect_code: "010001",
        occurred_at: "2026-10-15T10:00:00+09:00",
        ...extra
      });
    const content = [
      line("e-os", { osType: "aos" }),
      line("e-disabled", { package_name: "com.example.delta.ios" }),
      line("e-ver", { appVer: "9.9.9" }),
      line("e-tz", { occurred_at: "2026-10-15T10:00:00" }),
      line("e-code", { detect_code: "01A001" }),
      JSON.stringify({ event_id: "e-missing", package_name: "com.example.atlas.ios" }),
      "",
      "[1,2,3]"
    ].join("\n");
    const result = await api.events.importFile(new File([content], "events.jsonl"));
    expect(result).toMatchObject({ inserted: 0, rejected: 7 });
    const messages = result.errors.map((e) => e.message).join("\n");
    for (const keyword of ["OS", "비활성화된 앱", "appVer", "시간대", "숫자 문자열", "값이 없거나"]) {
      expect(messages).toContain(keyword);
    }
    result.errors.forEach((e) => expect(e.line).toBeGreaterThan(0));
  });

  it("로그아웃하면 세션이 끝난다", async () => {
    await login("alpha-user1");
    await api.auth.logout();
    await expectStatus(api.auth.me(), 401);
  });
});
