package com.sdss.notification;

import com.sdss.common.error.ApiException;
import com.sdss.common.health.HealthDtos;
import com.sdss.common.security.AccessCaller;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class NotificationController {
    private final NotificationService notificationService;
    private final UserNotificationService userNotificationService;

    public NotificationController(
            NotificationService notificationService,
            UserNotificationService userNotificationService
    ) {
        this.notificationService = notificationService;
        this.userNotificationService = userNotificationService;
    }

    @GetMapping("/notifications/me")
    @Operation(summary = "List personal notifications targeted strictly to the authenticated user")
    public UserNotificationDtos.UserNotificationFeed listMyNotifications(Authentication authentication) {
        AccessCaller caller = requireAuthenticatedUser(authentication);
        return userNotificationService.listForUser(caller.userId());
    }

    @GetMapping(value = "/notifications/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Subscribe to live targeted notifications for the authenticated user (backed by ntfy)")
    public SseEmitter streamMyNotifications(Authentication authentication, HttpServletResponse response) {
        AccessCaller caller = requireAuthenticatedUser(authentication);
        response.setHeader("X-Accel-Buffering", "no");
        response.setHeader("Cache-Control", "no-cache");
        return userNotificationService.subscribe(caller.userId());
    }

    @PostMapping("/notifications/{id}/read")
    @Operation(summary = "Mark one of the caller's notifications as read")
    public UserNotificationDtos.UserNotificationItem markRead(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        AccessCaller caller = requireAuthenticatedUser(authentication);
        return userNotificationService.markRead(id, caller.userId());
    }

    @PostMapping("/notifications/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Mark all of the caller's unread notifications as read")
    public void markAllRead(Authentication authentication) {
        AccessCaller caller = requireAuthenticatedUser(authentication);
        userNotificationService.markAllRead(caller.userId());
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

    private AccessCaller requireAuthenticatedUser(Authentication authentication) {
        AccessCaller caller = AccessCaller.fromAuthentication(authentication);
        if (!caller.isUser()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "User notifications are only available for authenticated user sessions");
        }
        return caller;
    }
}
