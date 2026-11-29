package com.example.hiring.query;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface SavedQueryRepository extends JpaRepository<SavedQuery, Long> {
    /** 내 조건 + 같은 그룹 사용자가 공유한 조건 + ADMIN 이 공유한 조건. ADMIN 은 모든 공유 조건을 본다. */
    @Query("""
        select q from SavedQuery q join fetch q.owner o left join o.group g
        where o.id = :userId
           or (q.shared = true and (:admin = true
                                    or o.role = com.example.hiring.user.Role.ADMIN
                                    or (g.id is not null and g.id = :groupId)))
        order by q.updatedAt desc
        """)
    List<SavedQuery> findVisible(Long userId, Long groupId, boolean admin);
}
