package com.example.hiring.seed;

import com.example.hiring.app.App;
import com.example.hiring.app.AppDto;
import com.example.hiring.app.AppRepository;
import com.example.hiring.app.AppService;
import com.example.hiring.common.JsonLines;
import com.example.hiring.event.EventDto;
import com.example.hiring.event.EventRepository;
import com.example.hiring.event.EventService;
import com.example.hiring.event.SearchCondition;
import com.example.hiring.group.Group;
import com.example.hiring.group.GroupRepository;
import com.example.hiring.query.SavedQuery;
import com.example.hiring.query.SavedQueryRepository;
import com.example.hiring.user.Role;
import com.example.hiring.user.User;
import com.example.hiring.user.UserRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

/**
 * 테스트용 초기 데이터. 비어 있는 DB 에서만 실행되며 재기동해도 중복 생성하지 않는다.
 * 1) dataset/events.jsonl 에서 앱 등록 → 2) 이벤트 적재 → 3) 그룹·사용자·라이선스 → 4) 공유 조회 조건 예시
 * 계정과 라이선스 구성은 DESIGN.md 의 "테스트 데이터" 표와 같다.
 */
@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true", matchIfMissing = true)
public class SeedDataInitializer implements ApplicationRunner {
    public static final String DEFAULT_PASSWORD = "Passw0rd!";
    private static final Logger log = LoggerFactory.getLogger(SeedDataInitializer.class);

    private final AppService appService;
    private final EventService eventService;
    private final AppRepository appRepository;
    private final EventRepository eventRepository;
    private final GroupRepository groupRepository;
    private final UserRepository userRepository;
    private final SavedQueryRepository savedQueryRepository;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;
    private final Path datasetPath;

    public SeedDataInitializer(AppService appService, EventService eventService, AppRepository appRepository,
                               EventRepository eventRepository, GroupRepository groupRepository,
                               UserRepository userRepository, SavedQueryRepository savedQueryRepository,
                               PasswordEncoder passwordEncoder, ObjectMapper objectMapper,
                               @Value("${app.seed.dataset-path}") String datasetPath) {
        this.appService = appService;
        this.eventService = eventService;
        this.appRepository = appRepository;
        this.eventRepository = eventRepository;
        this.groupRepository = groupRepository;
        this.userRepository = userRepository;
        this.savedQueryRepository = savedQueryRepository;
        this.passwordEncoder = passwordEncoder;
        this.objectMapper = objectMapper;
        this.datasetPath = Path.of(datasetPath);
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws IOException {
        seedAppsAndEvents();
        if (userRepository.count() == 0) {
            seedUsers();
        }
    }

    private void seedAppsAndEvents() throws IOException {
        if (appRepository.count() > 0 && eventRepository.count() > 0) {
            return;
        }
        if (!Files.isReadable(datasetPath)) {
            log.warn("Dataset not found at {}. Skipping app/event seed.", datasetPath.toAbsolutePath());
            return;
        }
        List<JsonLines.Line> lines;
        try (InputStream input = Files.newInputStream(datasetPath)) {
            lines = JsonLines.read(input, objectMapper);
        }
        AppDto.ImportResult apps = appService.importLines(lines);
        EventDto.ImportResult events = eventService.importLines(lines);
        log.info("Seeded apps(created={}, skipped={}) events(inserted={}, duplicated={}, rejected={})",
            apps.created(), apps.skipped(), events.inserted(), events.duplicated(), events.rejected());
    }

    private void seedUsers() {
        userRepository.save(new User("admin", encoded(), "시스템 관리자", Role.ADMIN, null));

        Group alpha = group("Alpha",
            "com.example.atlas.android", "com.example.atlas.ios",
            "com.example.beacon.android", "com.example.beacon.ios");
        Group bravo = group("Bravo",
            "com.example.cedar.android", "com.example.cedar.ios",
            "com.example.delta.android", "com.example.delta.ios",
            "com.example.atlas.ios");

        User alphaAdmin = user("alpha-admin", "Alpha 그룹관리자", Role.GROUP_ADMIN, alpha);
        user("alpha-user1", "Alpha 사용자1", Role.USER, alpha, "com.example.atlas.android", "com.example.atlas.ios");
        user("alpha-user2", "Alpha 사용자2", Role.USER, alpha, "com.example.beacon.android");
        user("bravo-admin", "Bravo 그룹관리자", Role.GROUP_ADMIN, bravo);
        user("bravo-user1", "Bravo 사용자1", Role.USER, bravo, "com.example.cedar.android", "com.example.delta.ios");
        user("bravo-user2", "Bravo 사용자2", Role.USER, bravo);

        appRepository.findByPackageName("com.example.atlas.ios").ifPresent(atlasIos -> {
            SearchCondition condition = new SearchCondition(null, null, List.of(atlasIos.getId()),
                null, null, List.of("010001", "010002"), null, null);
            savedQueryRepository.save(new SavedQuery("Atlas iOS 유형 A·B", alphaAdmin, toJson(condition), true));
        });
    }

    private Group group(String name, String... packageNames) {
        Group group = new Group(name);
        group.getLicenses().addAll(apps(packageNames));
        return groupRepository.save(group);
    }

    private User user(String loginId, String name, Role role, Group group, String... packageNames) {
        User user = new User(loginId, encoded(), name, role, group);
        user.getLicenses().addAll(apps(packageNames));
        return userRepository.save(user);
    }

    private List<App> apps(String... packageNames) {
        return Arrays.stream(packageNames)
            .map(appRepository::findByPackageName)
            .flatMap(Optional::stream)
            .toList();
    }

    private String encoded() {
        return passwordEncoder.encode(DEFAULT_PASSWORD);
    }

    private String toJson(SearchCondition condition) {
        try {
            return objectMapper.writeValueAsString(condition);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }
}
