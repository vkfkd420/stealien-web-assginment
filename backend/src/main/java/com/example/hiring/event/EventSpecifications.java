package com.example.hiring.event;

import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

final class EventSpecifications {
    private EventSpecifications() {
    }

    /**
     * @param appIds 조회할 앱 범위. null 이면 제한 없음(ADMIN), 비어 있으면 결과 없음.
     */
    static Specification<Event> of(SearchCondition condition, Collection<Long> appIds) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (appIds != null) {
                predicates.add(appIds.isEmpty() ? cb.disjunction() : root.get("app").get("id").in(appIds));
            }
            if (condition.from() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("occurredAt"), condition.from()));
            }
            if (condition.to() != null) {
                predicates.add(cb.lessThan(root.get("occurredAt"), condition.to()));
            }
            if (hasText(condition.osType())) {
                predicates.add(cb.equal(root.get("osType"), condition.osType()));
            }
            if (hasText(condition.appVersion())) {
                predicates.add(cb.equal(root.get("appVersion"), condition.appVersion()));
            }
            if (condition.detectCodes() != null && !condition.detectCodes().isEmpty()) {
                predicates.add(root.get("detectCode").in(condition.detectCodes()));
            }
            if (hasText(condition.device())) {
                predicates.add(cb.like(cb.lower(root.get("device")), "%" + escape(condition.device().toLowerCase()) + "%", '\\'));
            }
            if (hasText(condition.keyword())) {
                predicates.add(cb.like(cb.lower(root.get("eventId")), "%" + escape(condition.keyword().toLowerCase()) + "%", '\\'));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String escape(String value) {
        return value.trim().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
