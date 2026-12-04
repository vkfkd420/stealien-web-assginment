package com.example.hiring;

import com.example.hiring.app.AppRepository;
import com.example.hiring.seed.SeedDataInitializer;
import com.example.hiring.user.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 오류 케이스 검증: 잘못된 입력(400), 미인증(401), 권한(403), 없는 대상(404), 중복·참조(409)가
 * 서버 오류(500) 없이 정해진 상태코드와 {code, message} 형식으로 응답하는지 확인한다.
 */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:error-test;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
@Transactional
class ErrorCaseIntegrationTest {
    @Autowired
    private MockMvc mvc;
    @Autowired
    private ObjectMapper objectMapper;
    @Autowired
    private AppRepository appRepository;
    @Autowired
    private UserRepository userRepository;

    @Test
    void errorResponseHasCodeAndMessage() throws Exception {
        mvc.perform(get("/api/events"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
            .andExpect(jsonPath("$.message").isNotEmpty());
        mvc.perform(get("/api/users").session(login("alpha-user1")))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void malformedRequestsAreBadRequest() throws Exception {
        MockHttpSession admin = login("admin");
        // JSON 문법 오류
        mvc.perform(post("/api/groups").session(admin).contentType(MediaType.APPLICATION_JSON).content("{\"name\":"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("BAD_REQUEST"));
        // 로그인 본문 누락
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON))
            .andExpect(status().isBadRequest());
        // 경로·쿼리 파라미터 타입 오류
        mvc.perform(get("/api/events").session(admin).param("page", "abc")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/events").session(admin).param("from", "not-a-date")).andExpect(status().isBadRequest());
        mvc.perform(put("/api/groups/abc").session(admin).contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("name", "X")))).andExpect(status().isBadRequest());
        // 잘못된 enum 값
        mvc.perform(post("/api/users").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("loginId", "new-user", "password", "Passw0rd!", "name", "신규", "role", "ROOT"))))
            .andExpect(status().isBadRequest());
    }

    @Test
    void unsupportedMethodAndContentTypeAreNotServerErrors() throws Exception {
        MockHttpSession admin = login("admin");
        mvc.perform(patch("/api/groups").session(admin))
            .andExpect(status().isMethodNotAllowed()).andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
        mvc.perform(post("/api/groups").session(admin).contentType(MediaType.TEXT_PLAIN).content("x"))
            .andExpect(status().isUnsupportedMediaType()).andExpect(jsonPath("$.code").value("UNSUPPORTED_MEDIA_TYPE"));
    }

    @Test
    void fieldValidationIsBadRequest() throws Exception {
        MockHttpSession admin = login("admin");
        long alphaGroup = groupId(admin, "Alpha");

        expectValidation(post("/api/groups").session(admin), Map.of("name", " "));
        expectValidation(post("/api/apps").session(admin),
            Map.of("packageName", "com.bad name", "appName", "Bad", "osType", "aos"));
        expectValidation(post("/api/apps").session(admin),
            Map.of("packageName", "com.example.win", "appName", "Win", "osType", "windows"));
        expectValidation(post("/api/users").session(admin),
            Map.of("loginId", "AB", "password", "Passw0rd!", "name", "신규", "role", "USER", "groupId", alphaGroup));
        expectValidation(post("/api/users").session(admin),
            Map.of("loginId", "short-pw", "password", "1234", "name", "신규", "role", "USER", "groupId", alphaGroup));
        expectValidation(post("/api/saved-queries").session(admin), Map.of("name", "", "shared", false, "conditions", Map.of()));
    }

    @Test
    void businessRuleViolationsAreBadRequestOrForbidden() throws Exception {
        MockHttpSession admin = login("admin");
        long alphaGroup = groupId(admin, "Alpha");
        long adminId = userId("admin");

        // ADMIN 계정은 API 로 만들거나 지정할 수 없다
        mvc.perform(post("/api/users").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("loginId", "admin2", "password", "Passw0rd!", "name", "관리자2", "role", "ADMIN", "groupId", alphaGroup))))
            .andExpect(status().isBadRequest());
        // ADMIN 계정 자체는 변경할 수 없다(자기 자신 비활성화 포함)
        mvc.perform(put("/api/users/" + adminId).session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("name", "관리자", "role", "USER", "groupId", alphaGroup, "enabled", false))))
            .andExpect(status().isForbidden());
        // 일반 사용자·그룹관리자는 그룹이 필요하다
        mvc.perform(post("/api/users").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("loginId", "no-group", "password", "Passw0rd!", "name", "무소속", "role", "USER"))))
            .andExpect(status().isBadRequest());
        // 그룹관리자에게는 개인 라이선스를 주지 않는다
        mvc.perform(put("/api/users/" + userId("alpha-admin") + "/licenses").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("appIds", List.of(appId("com.example.atlas.ios"))))))
            .andExpect(status().isBadRequest());
        // 없는 앱을 그룹 라이선스로 부여
        mvc.perform(put("/api/groups/" + alphaGroup + "/licenses").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("appIds", List.of(999999)))))
            .andExpect(status().isBadRequest());

        // 그룹관리자는 역할·그룹을 바꿀 수 없다
        MockHttpSession groupAdmin = login("alpha-admin");
        long alphaUser1 = userId("alpha-user1");
        mvc.perform(put("/api/users/" + alphaUser1).session(groupAdmin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("name", "Alpha 사용자1", "role", "GROUP_ADMIN", "groupId", alphaGroup, "enabled", true))))
            .andExpect(status().isForbidden());
    }

    @Test
    void disabledAppCannotBeLicensed() throws Exception {
        MockHttpSession admin = login("admin");
        long atlasIos = appId("com.example.atlas.ios");
        mvc.perform(put("/api/apps/" + atlasIos).session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("appName", "Atlas iOS", "enabled", false))))
            .andExpect(status().isOk());
        // 비활성 앱은 새 라이선스로 부여할 수 없다
        long alphaGroup = groupId(admin, "Alpha");
        mvc.perform(put("/api/groups/" + alphaGroup + "/licenses").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("appIds", List.of(appId("com.example.beacon.android"))))))
            .andExpect(status().isOk());
        mvc.perform(put("/api/groups/" + alphaGroup + "/licenses").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("appIds", List.of(atlasIos)))))
            .andExpect(status().isBadRequest());
    }

    @Test
    void missingTargetsAreNotFound() throws Exception {
        MockHttpSession admin = login("admin");
        mvc.perform(put("/api/groups/999999").session(admin).contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("name", "X")))).andExpect(status().isNotFound());
        mvc.perform(delete("/api/groups/999999").session(admin)).andExpect(status().isNotFound());
        mvc.perform(put("/api/users/999999").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("name", "X", "role", "USER", "groupId", groupId(admin, "Alpha"), "enabled", true))))
            .andExpect(status().isNotFound());
        mvc.perform(put("/api/apps/999999").session(admin).contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("appName", "X", "enabled", true)))).andExpect(status().isNotFound());
        mvc.perform(delete("/api/saved-queries/999999").session(admin)).andExpect(status().isNotFound());
    }

    @Test
    void duplicatesAndReferencesAreConflict() throws Exception {
        MockHttpSession admin = login("admin");
        long alphaGroup = groupId(admin, "Alpha");
        mvc.perform(post("/api/users").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("loginId", "alpha-user1", "password", "Passw0rd!", "name", "중복", "role", "USER", "groupId", alphaGroup))))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("CONFLICT"));
        mvc.perform(post("/api/apps").session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("packageName", "com.example.atlas.ios", "appName", "중복", "osType", "ios"))))
            .andExpect(status().isConflict());
        mvc.perform(post("/api/groups").session(admin).contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("name", "Bravo")))).andExpect(status().isConflict());
        mvc.perform(put("/api/groups/" + alphaGroup).session(admin).contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("name", "Bravo")))).andExpect(status().isConflict());
        // 소속 사용자가 있는 그룹은 삭제할 수 없다
        mvc.perform(delete("/api/groups/" + alphaGroup).session(admin)).andExpect(status().isConflict());
    }

    @Test
    void eventImportReportsEachRejectReason() throws Exception {
        MockHttpSession admin = login("admin");
        mvc.perform(put("/api/apps/" + appId("com.example.delta.ios")).session(admin).contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("appName", "Delta iOS", "enabled", false)))).andExpect(status().isOk());

        String lines = String.join("\n",
            event("e-os", "com.example.atlas.ios", "aos", "\"010001\"", "2026-10-15T10:00:00+09:00", ""),
            event("e-disabled", "com.example.delta.ios", "ios", "\"010001\"", "2026-10-15T10:00:00+09:00", ""),
            event("e-ver", "com.example.atlas.ios", "ios", "\"010001\"", "2026-10-15T10:00:00+09:00", ",\"appVer\":\"9.9.9\""),
            event("e-tz", "com.example.atlas.ios", "ios", "\"010001\"", "2026-10-15T10:00:00", ""),
            event("e-code", "com.example.atlas.ios", "ios", "\"01A001\"", "2026-10-15T10:00:00+09:00", ""),
            "{\"event_id\":\"e-missing\",\"package_name\":\"com.example.atlas.ios\"}",
            "",
            "[1,2,3]");
        JsonNode result = readJson(mvc.perform(multipart("/api/events/import").file(file(lines)).session(admin))
            .andExpect(status().isOk()).andReturn());

        assertThat(result.get("inserted").asInt()).isZero();
        assertThat(result.get("rejected").asInt()).isEqualTo(7);
        List<String> messages = new ArrayList<>();
        result.get("errors").forEach(e -> messages.add(e.get("message").asText()));
        assertThat(messages).anyMatch(m -> m.contains("OS"))
            .anyMatch(m -> m.contains("비활성화된 앱"))
            .anyMatch(m -> m.contains("appVer"))
            .anyMatch(m -> m.contains("시간대"))
            .anyMatch(m -> m.contains("숫자 문자열"))
            .anyMatch(m -> m.contains("값이 없거나"));
        result.get("errors").forEach(e -> assertThat(e.get("line").asInt()).isPositive());
    }

    @Test
    void emptyImportFileIsHandled() throws Exception {
        MockHttpSession admin = login("admin");
        mvc.perform(multipart("/api/events/import").file(file("")).session(admin)).andExpect(status().isOk());
        mvc.perform(multipart("/api/apps/import").file(file("")).session(admin)).andExpect(status().isOk());
    }

    @Test
    void outOfRangePagingIsClamped() throws Exception {
        MockHttpSession admin = login("admin");
        JsonNode page = readJson(mvc.perform(get("/api/events").session(admin).param("page", "-1").param("size", "100000"))
            .andExpect(status().isOk()).andReturn());
        assertThat(page.get("page").asInt()).isZero();
        assertThat(page.get("size").asInt()).isEqualTo(100);
        JsonNode beyond = readJson(mvc.perform(get("/api/events").session(admin).param("page", "999"))
            .andExpect(status().isOk()).andReturn());
        assertThat(beyond.get("content").size()).isZero();
    }

    @Test
    void sessionEndsAfterLogout() throws Exception {
        MockHttpSession session = login("alpha-user1");
        mvc.perform(post("/api/auth/logout").session(session)).andExpect(status().is2xxSuccessful());
        mvc.perform(get("/api/auth/me").session(session)).andExpect(status().isUnauthorized());
    }

    // ---- helpers ----

    private void expectValidation(MockHttpServletRequestBuilder request, Map<String, Object> body) throws Exception {
        ResultActions result = mvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(json(body)));
        result.andExpect(status().isBadRequest());
    }

    private String event(String id, String pkg, String os, String code, String occurredAt, String extra) {
        return "{\"event_id\":\"" + id + "\",\"package_name\":\"" + pkg + "\",\"app_name\":\"X\",\"app_version\":\"1.0.0\""
            + ",\"osType\":\"" + os + "\",\"device\":\"D\",\"detect_code\":" + code + ",\"occurred_at\":\"" + occurredAt + "\"" + extra + "}";
    }

    private MockHttpSession login(String loginId) throws Exception {
        MvcResult result = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("loginId", loginId, "password", SeedDataInitializer.DEFAULT_PASSWORD))))
            .andExpect(status().isNoContent()).andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }

    private long groupId(MockHttpSession admin, String name) throws Exception {
        JsonNode groups = readJson(mvc.perform(get("/api/groups").session(admin)).andExpect(status().isOk()).andReturn());
        for (JsonNode group : groups) {
            if (group.get("name").asText().equals(name)) {
                return group.get("id").asLong();
            }
        }
        throw new IllegalStateException("group not found: " + name);
    }

    private MockMultipartFile file(String content) {
        return new MockMultipartFile("file", "events.jsonl", "application/x-ndjson", content.getBytes(StandardCharsets.UTF_8));
    }

    private JsonNode readJson(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String json(Object value) throws Exception {
        return objectMapper.writeValueAsString(value);
    }

    private long appId(String packageName) {
        return appRepository.findByPackageName(packageName).orElseThrow().getId();
    }

    private long userId(String loginId) {
        return userRepository.findByLoginId(loginId).orElseThrow().getId();
    }
}
