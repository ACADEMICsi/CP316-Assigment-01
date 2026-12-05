package com.sdss.system;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sdss.audit.AuditService;
import com.sdss.common.error.ApiError;
import com.sdss.common.security.ApiClientPrincipal;
import com.sdss.user.User;
import com.sdss.user.UserRepository;
import com.sdss.user.UserStatus;
import com.sdss.user.TokenCrypto;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Authenticates external registered systems via X-API-Key and resolves optional X-On-Behalf-Of.
 * Wrong, expired, or revoked API keys return 401 immediately (Revision 3 Test T5).
 */
@Component
public class ApiKeyAuthenticationFilter extends OncePerRequestFilter {

    public static final String API_KEY_HEADER = "X-API-Key";
    public static final String ON_BEHALF_OF_HEADER = "X-On-Behalf-Of";

    private final ApiClientRepository apiClientRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    public ApiKeyAuthenticationFilter(
            ApiClientRepository apiClientRepository,
            UserRepository userRepository,
            AuditService auditService,
            ObjectMapper objectMapper
    ) {
        this.apiClientRepository = apiClientRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String rawApiKey = request.getHeader(API_KEY_HEADER);
        if (rawApiKey == null || rawApiKey.isBlank()) {
            filterChain.doFilter(request, response);
            return;
        }

        String trimmedKey = rawApiKey.trim();
        String keyHash = TokenCrypto.sha256Hex(trimmedKey);
        Instant now = Instant.now();

        Optional<ApiClient> clientOpt = apiClientRepository.findByKeyHash(keyHash);
        if (clientOpt.isEmpty()) {
            auditService.recordAuth("api-key:unknown", "API_KEY_AUTH_FAILED",
                    "Invalid API key on " + request.getMethod() + " " + request.getRequestURI());
            writeUnauthorized(response, request.getRequestURI(), "Invalid API key");
            return;
        }

        ApiClient client = clientOpt.get();
        if (client.getStatus() == ApiClientStatus.REVOKED) {
            auditService.recordAuth("client:" + client.getName(), "API_KEY_AUTH_FAILED",
                    "Revoked API key attempted on " + request.getMethod() + " " + request.getRequestURI());
            writeUnauthorized(response, request.getRequestURI(), "API key has been revoked");
            return;
        }
        if (client.getExpiresAt() == null || !client.getExpiresAt().isAfter(now)) {
            auditService.recordAuth("client:" + client.getName(), "API_KEY_AUTH_FAILED",
                    "Expired API key attempted on " + request.getMethod() + " " + request.getRequestURI());
            writeUnauthorized(response, request.getRequestURI(), "API key has expired");
            return;
        }

        client.setLastUsedAt(now);
        apiClientRepository.save(client);

        String onBehalfOfHeader = request.getHeader(ON_BEHALF_OF_HEADER);
        String onBehalfOfEmail = null;
        UUID onBehalfOfUserId = null;
        boolean onBehalfOfActive = false;

        if (onBehalfOfHeader != null && !onBehalfOfHeader.isBlank()) {
            onBehalfOfEmail = onBehalfOfHeader.trim().toLowerCase();
            Optional<User> userOpt = userRepository.findByEmailIgnoreCase(onBehalfOfEmail);
            if (userOpt.isPresent()) {
                User user = userOpt.get();
                onBehalfOfUserId = user.getId();
                onBehalfOfActive = user.getStatus() == UserStatus.ACTIVE;
            }
        }

        ApiClientPrincipal principal = new ApiClientPrincipal(
                client.getId(),
                client.getName(),
                client.getKeyPrefix(),
                client.getOwningDepartmentId(),
                onBehalfOfEmail,
                onBehalfOfUserId,
                onBehalfOfActive
        );

        var authorities = List.of(new SimpleGrantedAuthority("ROLE_API_CLIENT"));
        var auth = new UsernamePasswordAuthenticationToken(principal, null, authorities);
        SecurityContextHolder.getContext().setAuthentication(auth);

        filterChain.doFilter(request, response);
    }

    private void writeUnauthorized(HttpServletResponse response, String path, String message) throws IOException {
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        ApiError body = ApiError.of(
                HttpStatus.UNAUTHORIZED.value(),
                HttpStatus.UNAUTHORIZED.getReasonPhrase(),
                message,
                path
        );
        objectMapper.writeValue(response.getOutputStream(), body);
    }
}
