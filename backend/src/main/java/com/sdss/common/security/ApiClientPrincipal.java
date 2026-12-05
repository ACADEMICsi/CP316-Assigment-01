package com.sdss.common.security;

import java.util.UUID;

public record ApiClientPrincipal(
        UUID apiClientId,
        String clientName,
        String keyPrefix,
        UUID owningDepartmentId,
        String onBehalfOfEmail,
        UUID onBehalfOfUserId,
        boolean onBehalfOfActive
) {
    public boolean hasOnBehalfOf() {
        return onBehalfOfEmail != null && !onBehalfOfEmail.isBlank();
    }
}
