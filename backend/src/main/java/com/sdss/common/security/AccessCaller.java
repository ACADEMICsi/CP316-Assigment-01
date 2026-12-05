package com.sdss.common.security;

import com.sdss.common.error.ApiException;
import com.sdss.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;

import java.util.UUID;

/**
 * Unified representation of the authenticated caller: either a human user (JWT)
 * or an external registered system (API key, optionally narrowed by X-On-Behalf-Of).
 */
public record AccessCaller(
        UUID userId,
        String userEmail,
        String userRole,
        UUID apiClientId,
        String apiClientName,
        String onBehalfOfEmail,
        UUID onBehalfOfUserId,
        boolean onBehalfOfActive
) {

    public static AccessCaller fromAuthentication(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication is required");
        }
        Object principal = authentication.getPrincipal();
        if (principal instanceof JwtPrincipal jwt) {
            return new AccessCaller(
                    jwt.userId(),
                    jwt.email(),
                    jwt.role(),
                    null,
                    null,
                    null,
                    null,
                    false
            );
        }
        if (principal instanceof ApiClientPrincipal client) {
            return new AccessCaller(
                    null,
                    null,
                    null,
                    client.apiClientId(),
                    client.clientName(),
                    client.onBehalfOfEmail(),
                    client.onBehalfOfUserId(),
                    client.onBehalfOfActive()
            );
        }
        throw new ApiException(HttpStatus.UNAUTHORIZED, "Unsupported authentication principal");
    }

    public static AccessCaller fromJwt(JwtPrincipal jwt) {
        return new AccessCaller(
                jwt.userId(),
                jwt.email(),
                jwt.role(),
                null,
                null,
                null,
                null,
                false
        );
    }

    public boolean isUser() {
        return userId != null && apiClientId == null;
    }

    public boolean isApiClient() {
        return apiClientId != null;
    }

    public boolean hasOnBehalfOf() {
        return apiClientId != null && onBehalfOfEmail != null && !onBehalfOfEmail.isBlank();
    }

    public boolean isSystemAdmin() {
        return isUser() && UserRole.ADMIN.name().equalsIgnoreCase(userRole);
    }

    public boolean isDeveloper() {
        return isUser() && UserRole.DEVELOPER.name().equalsIgnoreCase(userRole);
    }

    public String auditActor() {
        if (isApiClient()) {
            if (hasOnBehalfOf()) {
                return "client:" + apiClientName + " (on-behalf-of:" + onBehalfOfEmail + ")";
            }
            return "client:" + apiClientName;
        }
        return userEmail != null ? userEmail : "unknown";
    }
}
