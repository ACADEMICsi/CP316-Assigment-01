package com.sdss.notification;

import com.sdss.common.error.ApiException;
import com.sdss.common.health.HealthDtos;
import com.sdss.common.security.AccessCaller;
import io.swagger.v3.oas.annotations.Operation;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class NotificationController {
    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping("/notifications/deliveries")
    @Operation(summary = "Admin: list recent notification and webhook delivery attempts")
    public List<NotificationDeliveryResponse> listAdminDeliveries(Authentication authentication) {
        if (!AccessCaller.fromAuthentication(authentication).isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can view all deliveries");
        }
        return notificationService.listAdminDeliveries();
    }

    @PostMapping("/notifications/deliveries/{id}/retry")
    @Operation(summary = "Admin: retry a failed ntfy or webhook notification delivery")
    public NotificationDeliveryResponse retryDelivery(@PathVariable UUID id, Authentication authentication) {
        AccessCaller caller = AccessCaller.fromAuthentication(authentication);
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can retry deliveries");
        }
        return notificationService.retryDelivery(id, caller.auditActor());
    }

    @PostMapping("/notifications/deliveries/retry-failed")
    @Operation(summary = "Admin: batch retry all recent failed ntfy and webhook deliveries")
    public HealthDtos.BatchRetryResponse retryAllFailed(Authentication authentication) {
        AccessCaller caller = AccessCaller.fromAuthentication(authentication);
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can retry deliveries");
        }
        return notificationService.retryAllFailed(caller.auditActor());
    }

    @GetMapping("/developer/deliveries")
    @Operation(summary = "Developer: list webhook deliveries for owned API clients")
    public List<NotificationDeliveryResponse> listDeveloperDeliveries(Authentication authentication) {
        AccessCaller caller = AccessCaller.fromAuthentication(authentication);
        if (!caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only developers can view their webhook deliveries");
        }
        return notificationService.listDeveloperDeliveries(caller.userId());
    }
}
