import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../client";
import { createRealApi } from "./realApi";

// 서버 오류 응답을 화면이 쓰는 ApiError 로 바꾸는 규칙을 검증한다(fetch 를 대체해 BE 없이 실행).
const stubFetch = (impl: () => Promise<Response>) => vi.stubGlobal("fetch", vi.fn(impl));

const catchError = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error("오류가 발생하지 않았습니다.");
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("real api - 오류 응답 처리", () => {
  it("서버의 { code, message } 를 그대로 ApiError 로 전달한다", async () => {
    stubFetch(async () => new Response(JSON.stringify({ code: "FORBIDDEN", message: "권한이 없습니다." }), { status: 403 }));
    const error = await catchError(createRealApi().users.list());
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 403, code: "FORBIDDEN", message: "권한이 없습니다." });
  });

  it("본문이 JSON 이 아니면(프록시 오류 등) 상태코드로 기본 메시지를 만든다", async () => {
    stubFetch(async () => new Response("<html>Bad Gateway</html>", { status: 502 }));
    const error = await catchError(createRealApi().apps.list());
    expect(error).toMatchObject({ status: 502, code: "HTTP_ERROR", message: "요청에 실패했습니다. (502)" });
  });

  it("서버에 연결할 수 없으면 status 0 NETWORK_ERROR", async () => {
    stubFetch(async () => {
      throw new TypeError("Failed to fetch");
    });
    const error = await catchError(createRealApi().auth.me());
    expect(error).toMatchObject({ status: 0, code: "NETWORK_ERROR", message: "서버에 연결할 수 없습니다." });
  });

  it("204 응답은 본문 없이 성공 처리한다", async () => {
    stubFetch(async () => new Response(null, { status: 204 }));
    await expect(createRealApi().auth.logout()).resolves.toBeUndefined();
  });
});
