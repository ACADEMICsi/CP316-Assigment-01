package com.sdss.common.health;

import com.sdss.common.error.ApiException;
import com.sdss.common.security.AccessCaller;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/health")
@Tag(name = "Health", description = "Service liveness and 6-component live dependency health checks")
public class HealthController {

    private final ComponentHealthService componentHealthService;

    public HealthController(ComponentHealthService componentHealthService) {
        this.componentHealthService = componentHealthService;
    }

    @GetMapping
    @Operation(summary = "Public liveness probe")
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "service", "sdss-backend",
                "timestamp", Instant.now().toString()
        ));
    }

    @GetMapping("/components")
    @Operation(summary = "Admin: live health probe of all 6 reused components and retry queues")
    public HealthDtos.SystemHealthResponse components(Authentication authentication) {
        if (!AccessCaller.fromAuthentication(authentication).isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can inspect component health");
        }
        return componentHealthService.checkAll();
    }
}
