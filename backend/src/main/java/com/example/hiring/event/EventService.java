package com.example.hiring.event;

import com.example.hiring.app.App;
import com.example.hiring.app.AppRepository;
import com.example.hiring.common.JsonLines;
import com.example.hiring.security.AccessScope;
import com.example.hiring.security.Authz;
import com.example.hiring.security.CurrentUserProvider;
import com.example.hiring.user.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Pattern;

@Service
public class EventService {
    /** 화면과 일자별 집계는 데이터셋과 같은 KST 기준으로 한다. */
    static final ZoneOffset KST = ZoneOffset.ofHours(9);
    private static final int MAX_PAGE_SIZE = 100;
    private static final int MAX_REPORTED_ERRORS = 100;
    private static final Pattern DETECT_CODE = Pattern.compile("^\\d{1,20}$");

    private final EventRepository eventRepository;
    private final AppRepository appRepository;
    private final CurrentUserProvider currentUserProvider;

    public EventService(EventRepository eventRepository, AppRepository appRepository,
                        CurrentUserProvider currentUserProvider) {
        this.eventRepository = eventRepository;
        this.appRepository = appRepository;
        this.currentUserProvider = currentUserProvider;
    }

    @Transactional(readOnly = true)
    public EventDto.PageResponse search(SearchCondition condition, int page, int size, String sort) {
        ResolvedScope scope = resolve(condition);
        Sort.Direction direction = "asc".equalsIgnoreCase(sort) ? Sort.Direction.ASC : Sort.Direction.DESC;
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE),
            Sort.by(direction, "occurredAt").and(Sort.by(direction, "id")));
        Page<Event> result = eventRepository.findAll(EventSpecifications.of(condition, scope.appIds()), pageable);
        return new EventDto.PageResponse(
            result.getContent().stream().map(EventDto.Response::from).toList(),
            result.getNumber(),
            result.getSize(),
            result.getTotalElements(),
            result.getTotalPages(),
            scope.excludedAppIds()
        );
    }

    /**
     * 대시보드 집계. 데이터 규모가 작아 조건에 맞는 이벤트를 읽어 메모리에서 집계한다.
     * 데이터가 커지면 DB group by 쿼리나 사전 집계 테이블로 바꾸는 것이 맞다.
     */
    @Transactional(readOnly = true)
    public EventDto.Summary summary(SearchCondition condition) {
        ResolvedScope scope = resolve(condition);
        List<Event> events = eventRepository.findAll(EventSpecifications.of(condition, scope.appIds()));

        Map<String, Long> byCode = new TreeMap<>();
        Map<Long, EventDto.AppCount> byApp = new HashMap<>();
        Map<String, Long> byDate = new TreeMap<>();
        for (Event event : events) {
            byCode.merge(event.getDetectCode(), 1L, Long::sum);
            App app = event.getApp();
            byApp.merge(app.getId(), new EventDto.AppCount(app.getId(), app.getPackageName(), app.getAppName(), 1),
                (a, b) -> new EventDto.AppCount(a.appId(), a.packageName(), a.appName(), a.count() + 1));
            byDate.merge(event.getOccurredAt().withOffsetSameInstant(KST).toLocalDate().toString(), 1L, Long::sum);
        }
        return new EventDto.Summary(
            events.size(),
            toItems(byCode),
            byApp.values().stream()
                .sorted(Comparator.comparingLong(EventDto.AppCount::count).reversed()
                    .thenComparing(EventDto.AppCount::packageName))
                .toList(),
            toItems(byDate),
            scope.excludedAppIds()
        );
    }

    /** 필터 선택지. 조회 권한이 있는 앱의 이벤트에서만 뽑는다. */
    @Transactional(readOnly = true)
    public EventDto.Options options() {
        AccessScope scope = AccessScope.of(currentUserProvider.require());
        Collection<Long> ids = scope.appIdsForQuery();
        return new EventDto.Options(
            eventRepository.findDetectCodes(scope.all(), ids),
            eventRepository.findAppVersions(scope.all(), ids)
        );
    }

    @Transactional
    public EventDto.ImportResult importEvents(List<JsonLines.Line> lines) {
        Authz.requireRole(currentUserProvider.require(), Role.ADMIN);
        return importLines(lines);
    }

    /**
     * 이벤트 수집 규칙
     * - event_id 가 이미 있으면 무시한다(멱등). 같은 파일을 다시 올려도 중복되지 않는다.
     * - 미등록·비활성 앱, 앱의 OS와 다른 osType, 필수 값 누락은 해당 줄만 거부한다.
     * - detect_code 는 문자열만 허용한다(앞자리 0 보존). appVer 는 app_version 과 같아야 한다.
     */
    @Transactional
    public EventDto.ImportResult importLines(List<JsonLines.Line> lines) {
        int inserted = 0;
        int duplicated = 0;
        List<EventDto.LineError> errors = new ArrayList<>();
        Map<String, Optional<App>> apps = new HashMap<>();
        Set<String> seenIds = new HashSet<>();
        List<Event> toSave = new ArrayList<>();

        for (JsonLines.Line line : lines) {
            if (!line.isValid()) {
                errors.add(new EventDto.LineError(line.lineNumber(), null, line.error()));
                continue;
            }
            String eventId = JsonLines.text(line.node(), "event_id");
            try {
                Event event = parse(line, eventId, apps);
                if (!seenIds.add(eventId) || eventRepository.existsByEventId(eventId)) {
                    duplicated++;
                    continue;
                }
                toSave.add(event);
                inserted++;
            } catch (IllegalArgumentException e) {
                errors.add(new EventDto.LineError(line.lineNumber(), eventId, e.getMessage()));
            }
        }
        eventRepository.saveAll(toSave);
        List<EventDto.LineError> reported = errors.size() > MAX_REPORTED_ERRORS
            ? errors.subList(0, MAX_REPORTED_ERRORS)
            : errors;
        return new EventDto.ImportResult(lines.size(), inserted, duplicated, errors.size(), List.copyOf(reported));
    }

    private Event parse(JsonLines.Line line, String eventId, Map<String, Optional<App>> apps) {
        var node = line.node();
        if (eventId == null) {
            throw new IllegalArgumentException("event_id 가 없습니다.");
        }
        String packageName = required(JsonLines.text(node, "package_name"), "package_name");
        String appVersion = required(JsonLines.text(node, "app_version"), "app_version");
        String osType = required(JsonLines.text(node, "osType"), "osType");
        String device = required(JsonLines.text(node, "device"), "device");
        String occurredAtText = required(JsonLines.text(node, "occurred_at"), "occurred_at");

        if (node.has("detect_code") && !node.get("detect_code").isTextual()) {
            throw new IllegalArgumentException("detect_code 는 문자열이어야 합니다(앞자리 0 보존).");
        }
        String detectCode = required(JsonLines.text(node, "detect_code"), "detect_code");
        if (!DETECT_CODE.matcher(detectCode).matches()) {
            throw new IllegalArgumentException("detect_code 는 숫자 문자열이어야 합니다.");
        }
        String appVer = JsonLines.text(node, "appVer");
        if (appVer != null && !appVer.equals(appVersion)) {
            throw new IllegalArgumentException("appVer 와 app_version 이 다릅니다.");
        }

        OffsetDateTime occurredAt;
        try {
            occurredAt = OffsetDateTime.parse(occurredAtText);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("occurred_at 은 시간대를 포함한 ISO 8601 형식이어야 합니다.");
        }

        App app = apps.computeIfAbsent(packageName, appRepository::findByPackageName)
            .orElseThrow(() -> new IllegalArgumentException("등록되지 않은 앱입니다: " + packageName));
        if (!app.isEnabled()) {
            throw new IllegalArgumentException("비활성화된 앱입니다: " + packageName);
        }
        if (!app.getOsType().equals(osType)) {
            throw new IllegalArgumentException("앱의 OS(" + app.getOsType() + ")와 osType(" + osType + ")이 다릅니다.");
        }
        return new Event(eventId, app, appVersion, osType, device, detectCode, occurredAt);
    }

    private static String required(String value, String field) {
        if (value == null) {
            throw new IllegalArgumentException(field + " 값이 없거나 문자열이 아닙니다.");
        }
        return value;
    }

    /**
     * 요청한 앱 조건과 사용자 권한을 합쳐 실제 조회 범위를 정한다.
     * 권한 밖의 앱은 조용히 빼고 excludedAppIds 로 알려준다 (공유받은 조건으로 권한을 넓힐 수 없다).
     */
    private ResolvedScope resolve(SearchCondition condition) {
        AccessScope scope = AccessScope.of(currentUserProvider.require());
        List<Long> requested = condition.appIdsOrEmpty();
        if (scope.all()) {
            return new ResolvedScope(requested.isEmpty() ? null : Set.copyOf(requested), List.of());
        }
        if (requested.isEmpty()) {
            return new ResolvedScope(scope.appIds(), List.of());
        }
        Set<Long> allowed = new LinkedHashSet<>();
        List<Long> excluded = new ArrayList<>();
        for (Long appId : new LinkedHashSet<>(requested)) {
            if (scope.canAccess(appId)) {
                allowed.add(appId);
            } else {
                excluded.add(appId);
            }
        }
        return new ResolvedScope(allowed, excluded);
    }

    private static List<EventDto.CountItem> toItems(Map<String, Long> counts) {
        return counts.entrySet().stream().map(e -> new EventDto.CountItem(e.getKey(), e.getValue())).toList();
    }

    private record ResolvedScope(Set<Long> appIds, List<Long> excludedAppIds) {
    }
}
