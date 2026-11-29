package com.example.hiring.event;

import com.example.hiring.app.App;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

@Entity
@Table(name = "security_event", indexes = {
    @Index(name = "idx_event_occurred_at", columnList = "occurredAt"),
    @Index(name = "idx_event_app", columnList = "app_id")
})
public class Event {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, updatable = false)
    private String eventId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "app_id", nullable = false, updatable = false)
    private App app;

    @Column(nullable = false)
    private String appVersion;

    @Column(nullable = false)
    private String osType;

    @Column(nullable = false)
    private String device;

    /** 앞자리 0 보존을 위해 문자열로 저장한다. */
    @Column(nullable = false, length = 20)
    private String detectCode;

    @Column(nullable = false)
    private OffsetDateTime occurredAt;

    @Column(nullable = false)
    private OffsetDateTime collectedAt = OffsetDateTime.now();

    protected Event() {
    }

    public Event(String eventId, App app, String appVersion, String osType, String device,
                 String detectCode, OffsetDateTime occurredAt) {
        this.eventId = eventId;
        this.app = app;
        this.appVersion = appVersion;
        this.osType = osType;
        this.device = device;
        this.detectCode = detectCode;
        this.occurredAt = occurredAt;
    }

    public Long getId() {
        return id;
    }

    public String getEventId() {
        return eventId;
    }

    public App getApp() {
        return app;
    }

    public String getAppVersion() {
        return appVersion;
    }

    public String getOsType() {
        return osType;
    }

    public String getDevice() {
        return device;
    }

    public String getDetectCode() {
        return detectCode;
    }

    public OffsetDateTime getOccurredAt() {
        return occurredAt;
    }

    public OffsetDateTime getCollectedAt() {
        return collectedAt;
    }
}
