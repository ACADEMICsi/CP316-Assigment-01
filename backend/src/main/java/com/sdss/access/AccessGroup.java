package com.sdss.access;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "access_groups")
public class AccessGroup {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 80)
    private String code;

    @Column(nullable = false, unique = true, length = 120)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "department_id")
    private UUID departmentId;

    @Column(name = "default_position", length = 40)
    private String defaultPosition;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AccessGroup() {
    }

    public AccessGroup(
            UUID id,
            String code,
            String name,
            String description,
            UUID departmentId,
            String defaultPosition,
            Instant createdAt
    ) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.description = description;
        this.departmentId = departmentId;
        this.defaultPosition = defaultPosition;
        this.createdAt = createdAt;
    }

    public UUID getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public UUID getDepartmentId() {
        return departmentId;
    }

    public String getDefaultPosition() {
        return defaultPosition;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
