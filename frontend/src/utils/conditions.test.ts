import { describe, expect, it } from "vitest";
import { filtersToParams, fromSearchCondition, paramsToFilters, toSearchCondition, type DashboardFilters } from "./conditions";

const filters: DashboardFilters = {
  dateFrom: "2026-10-01",
  dateTo: "2026-10-07",
  appIds: [3, 5],
  osType: "ios",
  appVersion: "1.1.0",
  detectCodes: ["010001", "020002"],
  device: "iPhone",
  keyword: "evt-00"
};

describe("조회 조건 변환", () => {
  it("화면 기간(양 끝 포함)을 API 조건 [from, to) KST 로 바꾼다", () => {
    const condition = toSearchCondition(filters);
    expect(condition.from).toBe("2026-10-01T00:00:00+09:00");
    expect(condition.to).toBe("2026-10-08T00:00:00+09:00");
    expect(condition.detectCodes).toEqual(["010001", "020002"]);
  });

  it("저장된 조건을 다시 화면 필터로 되돌리면 원래 값과 같다", () => {
    expect(fromSearchCondition(toSearchCondition(filters))).toEqual(filters);
  });

  it("URL 쿼리스트링으로 왕복해도 같은 조건이다 (링크 공유)", () => {
    expect(paramsToFilters(new URLSearchParams(filtersToParams(filters).toString()))).toEqual(filters);
  });

  it("빈 값은 null 로 바꿔 조건에서 뺀다", () => {
    expect(toSearchCondition({ appIds: [], detectCodes: [] })).toEqual({
      from: null,
      to: null,
      appIds: null,
      osType: null,
      appVersion: null,
      detectCodes: null,
      device: null,
      keyword: null
    });
  });
});
