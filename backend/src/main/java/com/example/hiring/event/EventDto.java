package com.example.hiring.event;

import java.time.OffsetDateTime;
import java.util.List;

public final class EventDto {
    private EventDto() {
    }

    public record Response(Long id, String eventId, Long appId, String packageName, String appName,
                           String appVersion, String osType, String device, String detectCode,
                           OffsetDateTime occurredAt, OffsetDateTime collectedAt) {
        public static Response from(Event event) {
            return new Response(
                event.getId(),
                event.getEventId(),
                event.getApp().getId(),
                event.getApp().getPackageName(),
                event.getApp().getAppName(),
                event.getAppVersion(),
                event.getOsType(),
                event.getDevice(),
                event.getDetectCode(),
                event.getOccurredAt(),
                event.getCollectedAt()
            );
        }
    }

    /** excludedAppIds: 조건에 포함됐지만 조회 권한이 없어 결과에서 제외된 앱. */
    public record PageResponse(List<Response> content, int page, int size, long totalElements, int totalPages,
                               List<Long> excludedAppIds) {
    }

    public record CountItem(String key, long count) {
    }

    public record AppCount(Long appId, String packageName, String appName, long count) {
    }

    public record Summary(long total, List<CountItem> byDetectCode, List<AppCount> byApp, List<CountItem> byDate,
                          List<Long> excludedAppIds) {
    }

    public record Options(List<String> detectCodes, List<String> appVersions) {
    }

    public record LineError(int line, String eventId, String message) {
    }

    public record ImportResult(int total, int inserted, int duplicated, int rejected, List<LineError> errors) {
    }
}
