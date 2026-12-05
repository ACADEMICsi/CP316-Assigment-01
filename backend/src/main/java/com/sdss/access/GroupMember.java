package com.sdss.access;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "group_members")
public class GroupMember {

    @Id
    private UUID id;

    @Column(name = "group_id", nullable = false)
    private UUID groupId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "added_at", nullable = false)
    private Instant addedAt;

    protected GroupMember() {
    }

    public GroupMember(UUID id, UUID groupId, UUID userId, Instant addedAt) {
        this.id = id;
        this.groupId = groupId;
        this.userId = userId;
        this.addedAt = addedAt;
    }

    public UUID getId() {
        return id;
    }

    public UUID getGroupId() {
        return groupId;
    }

    public UUID getUserId() {
        return userId;
    }

    public Instant getAddedAt() {
        return addedAt;
    }
}
