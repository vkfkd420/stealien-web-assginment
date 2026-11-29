package com.example.hiring.event;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;

public interface EventRepository extends JpaRepository<Event, Long>, JpaSpecificationExecutor<Event> {
    boolean existsByEventId(String eventId);

    boolean existsByAppId(Long appId);

    @Query("select distinct e.detectCode from Event e where (:all = true or e.app.id in :appIds) order by e.detectCode")
    List<String> findDetectCodes(boolean all, Collection<Long> appIds);

    @Query("select distinct e.appVersion from Event e where (:all = true or e.app.id in :appIds) order by e.appVersion")
    List<String> findAppVersions(boolean all, Collection<Long> appIds);
}
