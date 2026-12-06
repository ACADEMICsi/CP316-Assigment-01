package com.sdss.common.health;

import java.time.Instant;
import java.util.List;

public final class HealthDtos {

    private HealthDtos() {
    }

    public record ComponentStatus(
            String key,
            String name,
            String category,
            String target,
            String status,
            long latencyMs,
            String detail
    ) {
        public boolean isUp() {
            return "UP".equals(status);
        }
    }

    public record RetryQueueSummary(
            long pendingScanCount,
            long pendingExtractionCount,
            long failedDeliveryCount
    ) {
    }

    public record SystemHealthResponse(
            String overallStatus,
            String service,
            Instant checkedAt,
            List<ComponentStatus> components,
            RetryQueueSummary retryQueue
    ) {
    }

    public record BatchRetryResponse(
            int attempted,
            int succeeded,
            int failed
    ) {
    }
}
