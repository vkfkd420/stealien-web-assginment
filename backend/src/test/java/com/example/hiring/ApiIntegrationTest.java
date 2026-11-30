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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 시드 데이터(DESIGN.md 테스트 데이터 표) 기준으로 역할·그룹·라이선스 규칙을 API 레벨에서 검증한다.
 * 각 테스트는 트랜잭션 안에서 실행되어 끝나면 롤백된다.
 */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:api-test;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
@Transactional
class ApiIntegrationTest {
    @Autowired
    private MockMvc mvc;
    @Autowired
    private ObjectMapper objectMapper;
    @Autowired
    private AppRepository appRepository;
    @Autowired
    private UserRepository userRepository;

    @Test
    void rejectsUnauthenticatedAndWrongPassword() throws Exception {
        mvc.perform(get("/api/events")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("loginId", "admin", "password", "wrong-password"))))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void meReturnsAccessibleAppsAsGroupLicenseIntersectUserLicense() throws Exception {
        JsonNode me = getJson(login("alpha-user1"), "/api/auth/me");
        assertThat(me.at("/user/role").asText()).isEqualTo("USER");
        assertThat(packageNames(me.get("accessibleApps")))
            .containsExactlyInAnyOrder("com.example.atlas.android", "com.example.atlas.ios");
    }

    @Test
    void eventSearchIsScopedByRoleAndLicense() throws Exception {
        assertThat(total("admin")).isEqualTo(100);
        assertThat(total("alpha-admin")).isEqualTo(5 + 11 + 9 + 14);   // Alpha 그룹 라이선스 앱 4개
        assertThat(total("alpha-user1")).isEqualTo(5 + 11);            // Atlas Android + Atlas iOS
        assertThat(total("bravo-user1")).isEqualTo(17 + 19);           // Cedar Android + Delta iOS
        assertThat(total("bravo-user2")).isZero();                     // 개인 라이선스 없음
    }

    @Test
    void requestedAppsOutsideScopeAreExcludedNotLeaked() throws Exception {
        long cedarAndroid = appId("com.example.cedar.android");
        JsonNode page = getJson(login("alpha-user1"), "/api/events?appIds=" + cedarAndroid);
        assertThat(page.get("totalElements").asLong()).isZero();
        assertThat(page.get("excludedAppIds").get(0).asLong()).isEqualTo(cedarAndroid);
    }

    @Test
    void detectCodeKeepsLeadingZeros() throws Exception {
        JsonNode page = getJson(login("admin"), "/api/events?detectCodes=010001&size=100");
        assertThat(page.get("totalElements").asLong()).isEqualTo(20);
        page.get("content").forEach(event -> assertThat(event.get("detectCode").asText()).isEqualTo("010001"));
    }

    @Test
    void roleBasedAccessToManagementApis() throws Exception {
        MockHttpSession user = login("alpha-user1");
        mvc.perform(get("/api/users").session(user)).andExpect(status().isForbidden());
        mvc.perform(get("/api/groups").session(user)).andExpect(status().isForbidden());

        MockHttpSession groupAdmin = login("alpha-admin");
        JsonNode users = getJson(groupAdmin, "/api/users");
        users.forEach(u -> assertThat(u.get("groupName").asText()).isEqualTo("Alpha"));
        assertThat(users.size()).isEqualTo(3);
        mvc.perform(post("/api/groups").session(groupAdmin).contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("name", "New")))).andExpect(status().isForbidden());
        mvc.perform(post("/api/apps").session(groupAdmin).contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("packageName", "com.x", "appName", "X", "osType", "aos")))).andExpect(status().isForbidden());
    }

    @Test
    void groupAdminManagesOnlyUsersOfOwnGroup() throws Exception {
        MockHttpSession groupAdmin = login("alpha-admin");
        long bravoUser = userId("bravo-user1");
        long alphaUser2 = userId("alpha-user2");

        mvc.perform(put("/api/users/" + bravoUser + "/licenses").session(groupAdmin)
            .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("appIds", List.of()))))
            .andExpect(status().isForbidden());

        // 그룹이 보유하지 않은 앱은 부여할 수 없다
        mvc.perform(put("/api/users/" + alphaUser2 + "/licenses").session(groupAdmin)
            .contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("appIds", List.of(appId("com.example.cedar.android"))))))
            .andExpect(status().isBadRequest());

        mvc.perform(put("/api/users/" + alphaUser2 + "/licenses").session(groupAdmin)
            .contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("appIds", List.of(appId("com.example.beacon.ios"))))))
            .andExpect(status().isOk());

        // 그룹관리자는 일반 사용자만, 자기 그룹에만 만든다
        mvc.perform(post("/api/users").session(groupAdmin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("loginId", "alpha-new", "password", "Passw0rd!", "name", "신규", "role", "GROUP_ADMIN"))))
            .andExpect(status().isForbidden());
        JsonNode created = readJson(mvc.perform(post("/api/users").session(groupAdmin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("loginId", "alpha-new", "password", "Passw0rd!", "name", "신규", "role", "USER"))))
            .andExpect(status().isCreated()).andReturn());
        assertThat(created.get("groupName").asText()).isEqualTo("Alpha");
    }

    @Test
    void revokingGroupLicenseAlsoRevokesUserLicenses() throws Exception {
        MockHttpSession admin = login("admin");
        long alphaId = getJson(admin, "/api/groups").get(0).get("id").asLong();
        List<Long> beaconOnly = List.of(appId("com.example.beacon.android"), appId("com.example.beacon.ios"));

        mvc.perform(put("/api/groups/" + alphaId + "/licenses").session(admin)
            .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("appIds", beaconOnly))))
            .andExpect(status().isOk());

        assertThat(total("alpha-user1")).isZero();
        assertThat(total("alpha-user2")).isEqualTo(9);
    }

    @Test
    void disabledUserIsBlockedImmediately() throws Exception {
        MockHttpSession session = login("alpha-user2");
        MockHttpSession admin = login("admin");
        long id = userId("alpha-user2");
        mvc.perform(put("/api/users/" + id).session(admin).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("name", "Alpha 사용자2", "role", "USER",
                    "groupId", userRepository.findByLoginId("alpha-user2").orElseThrow().getGroupId(), "enabled", false))))
            .andExpect(status().isOk());

        mvc.perform(get("/api/events").session(session)).andExpect(status().isUnauthorized());
        mvc.perform(loginRequest("alpha-user2")).andExpect(status().isUnauthorized());
    }

    @Test
    void eventImportIsIdempotentAndValidatesLines() throws Exception {
        MockHttpSession admin = login("admin");
        byte[] dataset = Files.readAllBytes(Path.of("../dataset/events.jsonl"));
        JsonNode again = upload(admin, "/api/events/import", dataset);
        assertThat(again.get("inserted").asInt()).isZero();
        assertThat(again.get("duplicated").asInt()).isEqualTo(100);

        String lines = String.join("\n",
            "{\"event_id\":\"evt-new-1\",\"package_name\":\"com.example.atlas.ios\",\"app_name\":\"Atlas iOS\",\"app_version\":\"1.0.0\",\"appVer\":\"1.0.0\",\"osType\":\"ios\",\"device\":\"iPhone16,1\",\"detect_code\":\"010001\",\"occurred_at\":\"2026-10-15T10:00:00+09:00\"}",
            "{\"event_id\":\"evt-new-2\",\"package_name\":\"com.example.atlas.ios\",\"app_name\":\"Atlas iOS\",\"app_version\":\"1.0.0\",\"osType\":\"ios\",\"device\":\"iPhone16,1\",\"detect_code\":10001,\"occurred_at\":\"2026-10-15T10:00:00+09:00\"}",
            "{\"event_id\":\"evt-new-3\",\"package_name\":\"com.unknown.app\",\"app_name\":\"Unknown\",\"app_version\":\"1.0.0\",\"osType\":\"aos\",\"device\":\"SM-1\",\"detect_code\":\"010001\",\"occurred_at\":\"2026-10-15T10:00:00+09:00\"}",
            "not-json");
        JsonNode result = upload(admin, "/api/events/import", lines.getBytes(StandardCharsets.UTF_8));
        assertThat(result.get("inserted").asInt()).isEqualTo(1);
        assertThat(result.get("rejected").asInt()).isEqualTo(3);

        mvc.perform(multipart("/api/events/import").file(file(dataset)).session(login("alpha-admin")))
            .andExpect(status().isForbidden());

        // 파일 없이 보내면 서버 오류(500)가 아니라 잘못된 요청(400)이다.
        mvc.perform(post("/api/events/import").session(admin)).andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/events/import").session(admin)).andExpect(status().isBadRequest());
    }

    @Test
    void sharedQueryVisibleWithinGroupAndEditableOnlyByOwner() throws Exception {
        JsonNode alphaList = getJson(login("alpha-user1"), "/api/saved-queries");
        assertThat(alphaList.size()).isEqualTo(1);
        long sharedId = alphaList.get(0).get("id").asLong();
        assertThat(alphaList.get(0).get("mine").asBoolean()).isFalse();

        MockHttpSession bravo = login("bravo-user1");
        assertThat(getJson(bravo, "/api/saved-queries").size()).isZero();
        mvc.perform(delete("/api/saved-queries/" + sharedId).session(bravo)).andExpect(status().isForbidden());

        Map<String, Object> body = Map.of("name", "내 조건", "shared", false,
            "conditions", Map.of("detectCodes", List.of("020001")));
        mvc.perform(post("/api/saved-queries").session(bravo).contentType(MediaType.APPLICATION_JSON).content(json(body)))
            .andExpect(status().isCreated());
        assertThat(getJson(bravo, "/api/saved-queries").get(0).at("/conditions/detectCodes/0").asText()).isEqualTo("020001");
    }

    @Test
    void unknownApiIsNotFound() throws Exception {
        mvc.perform(get("/api/unknown").session(login("admin"))).andExpect(status().isNotFound());
    }

    // ---- helpers ----

    private MockHttpServletRequestBuilder loginRequest(String loginId) throws Exception {
        return post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(json(Map.of("loginId", loginId, "password", SeedDataInitializer.DEFAULT_PASSWORD)));
    }

    private MockHttpSession login(String loginId) throws Exception {
        MvcResult result = mvc.perform(loginRequest(loginId)).andExpect(status().isNoContent()).andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }

    private long total(String loginId) throws Exception {
        return getJson(login(loginId), "/api/events").get("totalElements").asLong();
    }

    private JsonNode getJson(MockHttpSession session, String url) throws Exception {
        return readJson(mvc.perform(get(url).session(session)).andExpect(status().isOk()).andReturn());
    }

    private JsonNode upload(MockHttpSession session, String url, byte[] content) throws Exception {
        return readJson(mvc.perform(multipart(url).file(file(content)).session(session))
            .andExpect(status().isOk()).andReturn());
    }

    private MockMultipartFile file(byte[] content) {
        return new MockMultipartFile("file", "events.jsonl", "application/x-ndjson", content);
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

    private List<String> packageNames(JsonNode apps) {
        List<String> names = new ArrayList<>();
        apps.forEach(app -> names.add(app.get("packageName").asText()));
        return names;
    }
}
