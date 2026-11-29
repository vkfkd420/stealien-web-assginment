package com.example.hiring.query;

import com.example.hiring.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

/** 대시보드 조회 조건. shared 이면 작성자와 같은 그룹 사용자에게 공유된다. */
@Entity
@Table(name = "saved_query")
public class SavedQuery {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false, updatable = false)
    private User owner;

    @Column(nullable = false, length = 4000)
    private String conditionsJson;

    @Column(nullable = false)
    private boolean shared;

    @Column(nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    protected SavedQuery() {
    }

    public SavedQuery(String name, User owner, String conditionsJson, boolean shared) {
        this.name = name;
        this.owner = owner;
        this.conditionsJson = conditionsJson;
        this.shared = shared;
    }

    public void update(String name, String conditionsJson, boolean shared) {
        this.name = name;
        this.conditionsJson = conditionsJson;
        this.shared = shared;
        this.updatedAt = OffsetDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public User getOwner() {
        return owner;
    }

    public String getConditionsJson() {
        return conditionsJson;
    }

    public boolean isShared() {
        return shared;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
