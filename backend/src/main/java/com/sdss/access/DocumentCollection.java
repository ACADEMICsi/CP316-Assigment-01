package com.sdss.access;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "collections")
public class DocumentCollection {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 60)
    private String code;

    @Column(nullable = false, unique = true, length = 120)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "owner_department_id")
    private UUID ownerDepartmentId;

    @Column(name = "subject_can_view", nullable = false)
    private boolean subjectCanView;

    @Column(name = "is_sandbox", nullable = false)
    private boolean sandbox;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DocumentCollection() {
    }

    public DocumentCollection(
            UUID id,
            String code,
            String name,
            String description,
            UUID ownerDepartmentId,
            boolean subjectCanView,
            boolean sandbox,
            Instant createdAt
    ) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.description = description;
        this.ownerDepartmentId = ownerDepartmentId;
        this.subjectCanView = subjectCanView;
        this.sandbox = sandbox;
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

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public UUID getOwnerDepartmentId() {
        return ownerDepartmentId;
    }

    public void setOwnerDepartmentId(UUID ownerDepartmentId) {
        this.ownerDepartmentId = ownerDepartmentId;
    }

    public boolean isSubjectCanView() {
        return subjectCanView;
    }

    public void setSubjectCanView(boolean subjectCanView) {
        this.subjectCanView = subjectCanView;
    }

    public boolean isSandbox() {
        return sandbox;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
