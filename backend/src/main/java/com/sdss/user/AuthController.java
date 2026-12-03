package com.sdss.user;

import com.sdss.common.security.JwtPrincipal;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    public static final String REFRESH_COOKIE_NAME = "sdss_refresh";
    private static final String ACCESS_REQUEST_CONFIRMATION =
            "Your request has been recorded. An administrator will review it and send you a setup link if approved.";
    private static final String FORGOT_PASSWORD_CONFIRMATION =
            "If an active account exists for that email, a password reset link has been sent.";

    private final AuthService authService;
    private final OriginValidator originValidator;
    private final boolean cookieSecure;
    private final long refreshExpirationDays;

    public AuthController(
            AuthService authService,
            OriginValidator originValidator,
            @Value("${sdss.auth.cookie-secure:true}") boolean cookieSecure,
            @Value("${sdss.auth.refresh-expiration-days:7}") long refreshExpirationDays
    ) {
        this.authService = authService;
        this.originValidator = originValidator;
        this.cookieSecure = cookieSecure;
        this.refreshExpirationDays = refreshExpirationDays;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthDtos.AuthResponse> login(
            @Valid @RequestBody AuthDtos.LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthService.SessionBundle session = authService.login(
                request.email(),
                request.password(),
                httpRequest.getRemoteAddr()
        );
        ResponseCookie cookie = buildRefreshCookie(session.rawRefreshToken(), Duration.ofDays(refreshExpirationDays));
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(session.response());
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthDtos.AuthResponse> refresh(HttpServletRequest httpRequest) {
        originValidator.validateCookieRequestOrigin(httpRequest);
        String rawRefresh = extractRefreshCookie(httpRequest);
        AuthService.SessionBundle session = authService.refresh(rawRefresh);
        ResponseCookie cookie = buildRefreshCookie(session.rawRefreshToken(), Duration.ofDays(refreshExpirationDays));
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(session.response());
    }

    @PostMapping("/logout")
    public ResponseEntity<AuthDtos.MessageResponse> logout(HttpServletRequest httpRequest) {
        originValidator.validateCookieRequestOrigin(httpRequest);
        String rawRefresh = extractRefreshCookie(httpRequest);
        authService.logout(rawRefresh);
        ResponseCookie cleared = buildRefreshCookie("", Duration.ZERO);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cleared.toString())
                .body(new AuthDtos.MessageResponse("Signed out"));
    }

    @GetMapping("/me")
    public ResponseEntity<AuthDtos.UserSummary> me(@AuthenticationPrincipal JwtPrincipal principal) {
        return ResponseEntity.ok(authService.getCurrentUser(principal.userId()));
    }

    @PostMapping("/access-requests")
    public ResponseEntity<AuthDtos.MessageResponse> submitAccessRequest(
            @Valid @RequestBody AuthDtos.AccessRequestSubmission request,
            HttpServletRequest httpRequest
    ) {
        authService.submitAccessRequest(request, httpRequest.getRemoteAddr());
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(new AuthDtos.MessageResponse(ACCESS_REQUEST_CONFIRMATION));
    }

    @PostMapping("/setup-password")
    public ResponseEntity<AuthDtos.MessageResponse> setupPassword(
            @Valid @RequestBody AuthDtos.SetupPasswordRequest request
    ) {
        authService.setupPassword(request);
        return ResponseEntity.ok(new AuthDtos.MessageResponse("Your password has been set. You can now log in."));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<AuthDtos.MessageResponse> forgotPassword(
            @Valid @RequestBody AuthDtos.ForgotPasswordRequest request,
            HttpServletRequest httpRequest
    ) {
        authService.requestPasswordReset(request.email(), httpRequest.getRemoteAddr());
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(new AuthDtos.MessageResponse(FORGOT_PASSWORD_CONFIRMATION));
    }

    private ResponseCookie buildRefreshCookie(String value, Duration maxAge) {
        return ResponseCookie.from(REFRESH_COOKIE_NAME, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite("Strict")
                .path("/api/v1/auth")
                .maxAge(maxAge)
                .build();
    }

    private String extractRefreshCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (REFRESH_COOKIE_NAME.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }
}
