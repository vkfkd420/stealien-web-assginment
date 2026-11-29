package com.example.hiring.event;

import org.springframework.format.annotation.DateTimeFormat;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * 대시보드 조회 조건. GET /api/events 쿼리 파라미터이자 저장된 조회 조건(SavedQuery)의 내용이다.
 * 비어 있는 값은 조건으로 쓰지 않는다.
 */
public record SearchCondition(
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
    List<Long> appIds,
    String osType,
    String appVersion,
    List<String> detectCodes,
    String device,
    String keyword
) {
    public List<Long> appIdsOrEmpty() {
        return appIds == null ? List.of() : appIds;
    }
}
