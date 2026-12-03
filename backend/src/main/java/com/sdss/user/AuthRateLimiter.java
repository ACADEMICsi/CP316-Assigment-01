package com.sdss.user;

import com.sdss.common.error.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AuthRateLimiter {

    private static final int IP_LOGIN_LIMIT_PER_MINUTE = 30;
    private static final int IP_ACCESS_REQUEST_LIMIT_PER_HOUR = 10;
    private static final int IP_RESET_LIMIT_PER_HOUR = 10;
    private static final int EMAIL_RESET_LIMIT_PER_HOUR = 3;

    private final int maxLoginFailures;
    private final long lockoutSeconds;

    private final Map<String, Deque<Instant>> ipLoginAttempts = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> ipAccessRequestAttempts = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> ipResetAttempts = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> emailResetAttempts = new ConcurrentHashMap<>();
    private final Map<String, FailureState> accountFailures = new ConcurrentHashMap<>();

    public AuthRateLimiter(
            @Value("${sdss.auth.login-max-failures:5}") int maxLoginFailures,
            @Value("${sdss.auth.login-lockout-seconds:300}") long lockoutSeconds
    ) {
        this.maxLoginFailures = maxLoginFailures;
        this.lockoutSeconds = lockoutSeconds;
    }

    public void checkLoginAllowed(String clientIp, String email) {
        Instant now = Instant.now();
        checkWindow(ipLoginAttempts, safeKey(clientIp), IP_LOGIN_LIMIT_PER_MINUTE, 60, now,
                "Too many sign-in attempts from this address. Wait a minute and try again.");

        String emailKey = normalizeEmail(email);
        FailureState state = accountFailures.get(emailKey);
        if (state != null && state.lockedUntil() != null && now.isBefore(state.lockedUntil())) {
            throw new ApiException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many failed sign-in attempts. Please wait a few minutes and try again."
            );
        }
    }

    public void recordLoginFailure(String email) {
        Instant now = Instant.now();
        String emailKey = normalizeEmail(email);
        accountFailures.compute(emailKey, (key, prev) -> {
            if (prev == null || (prev.lockedUntil() != null && now.isAfter(prev.lockedUntil()))) {
                int count = 1;
                Instant lockedUntil = count >= maxLoginFailures ? now.plusSeconds(lockoutSeconds) : null;
                return new FailureState(count, lockedUntil);
            }
            int nextCount = prev.consecutiveFailures() + 1;
            Instant lockedUntil = nextCount >= maxLoginFailures ? now.plusSeconds(lockoutSeconds) : null;
            return new FailureState(nextCount, lockedUntil);
        });
    }

    public void clearLoginFailures(String email) {
        accountFailures.remove(normalizeEmail(email));
    }

    public void checkAccessRequestAllowed(String clientIp) {
        checkWindow(ipAccessRequestAttempts, safeKey(clientIp), IP_ACCESS_REQUEST_LIMIT_PER_HOUR, 3600, Instant.now(),
                "Too many access requests from this address. Please try again later.");
    }

    public void checkPasswordResetAllowed(String clientIp, String email) {
        Instant now = Instant.now();
        checkWindow(ipResetAttempts, safeKey(clientIp), IP_RESET_LIMIT_PER_HOUR, 3600, now,
                "Too many password reset requests. Please try again later.");
        checkWindow(emailResetAttempts, normalizeEmail(email), EMAIL_RESET_LIMIT_PER_HOUR, 3600, now,
                "Too many password reset requests. Please try again later.");
    }

    public void resetAll() {
        ipLoginAttempts.clear();
        ipAccessRequestAttempts.clear();
        ipResetAttempts.clear();
        emailResetAttempts.clear();
        accountFailures.clear();
    }

    private void checkWindow(
            Map<String, Deque<Instant>> store,
            String key,
            int limit,
            long windowSeconds,
            Instant now,
            String message
    ) {
        Deque<Instant> timestamps = store.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            Instant cutoff = now.minusSeconds(windowSeconds);
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= limit) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, message);
            }
            timestamps.addLast(now);
        }
    }

    private String safeKey(String ip) {
        return (ip == null || ip.isBlank()) ? "unknown" : ip.trim();
    }

    private String normalizeEmail(String email) {
        return (email == null) ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private record FailureState(int consecutiveFailures, Instant lockedUntil) {
    }
}
