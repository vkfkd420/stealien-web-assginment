package com.example.hiring.security;

import com.example.hiring.app.App;
import com.example.hiring.user.User;

import java.util.Collection;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 사용자가 조회할 수 있는 앱 범위.
 * ADMIN: 전체 / GROUP_ADMIN: 그룹 라이선스 전체 / USER: 그룹 라이선스 ∩ 개인 라이선스
 */
public record AccessScope(boolean all, Set<Long> appIds) {
    public static AccessScope of(User user) {
        return switch (user.getRole()) {
            case ADMIN -> new AccessScope(true, Set.of());
            case GROUP_ADMIN -> new AccessScope(false, groupAppIds(user));
            case USER -> {
                Set<Long> groupAppIds = groupAppIds(user);
                Set<Long> ids = user.getLicenses().stream()
                    .map(App::getId)
                    .filter(groupAppIds::contains)
                    .collect(Collectors.toSet());
                yield new AccessScope(false, ids);
            }
        };
    }

    private static Set<Long> groupAppIds(User user) {
        if (user.getGroup() == null) {
            return Set.of();
        }
        return user.getGroup().getLicenses().stream().map(App::getId).collect(Collectors.toSet());
    }

    public boolean canAccess(Long appId) {
        return all || appIds.contains(appId);
    }

    /** JPQL in 절에 빈 컬렉션을 넘기지 않기 위한 값. */
    public Collection<Long> appIdsForQuery() {
        return appIds.isEmpty() ? Set.of(-1L) : appIds;
    }
}
