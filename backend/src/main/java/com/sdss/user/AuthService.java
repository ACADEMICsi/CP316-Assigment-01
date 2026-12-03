package com.sdss.user;

import com.sdss.audit.AuditService;
import com.sdss.common.error.ApiException;
import com.sdss.common.security.JwtService;
import com.sdss.notification.EmailSender;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    private static final String GENERIC_LOGIN_ERROR = "Invalid email or password";

    private final UserRepository userRepository;
    private final AccountTokenRepository accountTokenRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordPolicyValidator passwordPolicyValidator;
    private final JwtService jwtService;
    private final AuthRateLimiter rateLimiter;
    private final AuditService auditService;
    private final EmailSender emailSender;
    private final long refreshExpirationDays;
    private final long resetTokenExpirationMinutes;
    private final String frontendBaseUrl;
    private final String dummyHash;

    public AuthService(
            UserRepository userRepository,
            AccountTokenRepository accountTokenRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            PasswordPolicyValidator passwordPolicyValidator,
            JwtService jwtService,
            AuthRateLimiter rateLimiter,
            AuditService auditService,
            EmailSender emailSender,
            @Value("${sdss.auth.refresh-expiration-days:7}") long refreshExpirationDays,
            @Value("${sdss.auth.reset-token-expiration-minutes:60}") long resetTokenExpirationMinutes,
            @Value("${sdss.frontend.base-url:http://localhost:5173}") String frontendBaseUrl
    ) {
        this.userRepository = userRepository;
        this.accountTokenRepository = accountTokenRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.passwordPolicyValidator = passwordPolicyValidator;
        this.jwtService = jwtService;
        this.rateLimiter = rateLimiter;
        this.auditService = auditService;
        this.emailSender = emailSender;
        this.refreshExpirationDays = refreshExpirationDays;
        this.resetTokenExpirationMinutes = resetTokenExpirationMinutes;
        this.frontendBaseUrl = frontendBaseUrl.replaceAll("/+$", "");
        this.dummyHash = passwordEncoder.encode("sdss-constant-time-dummy-passphrase");
    }

    public record SessionBundle(AuthDtos.AuthResponse response, String rawRefreshToken) {
    }

    @Transactional
    public SessionBundle login(String rawEmail, String rawPassword, String clientIp) {
        String email = normalizeEmail(rawEmail);
        rateLimiter.checkLoginAllowed(clientIp, email);

        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
        String hashToCheck = userOpt
                .map(User::getPasswordHash)
                .filter(h -> h != null && !h.isBlank())
                .orElse(dummyHash);

        boolean passwordMatches = passwordEncoder.matches(rawPassword, hashToCheck);
        if (userOpt.isEmpty() || !passwordMatches || userOpt.get().getStatus() != UserStatus.ACTIVE) {
            rateLimiter.recordLoginFailure(email);
            auditService.recordAuth(email, "LOGIN_FAILURE", "Rejected sign-in attempt");
            throw new ApiException(HttpStatus.UNAUTHORIZED, GENERIC_LOGIN_ERROR);
        }

        User user = userOpt.get();
        rateLimiter.clearLoginFailures(email);
        auditService.recordAuth(user.getEmail(), "LOGIN_SUCCESS", "User signed in");
        return issueSession(user);
    }

    @Transactional
    public SessionBundle refresh(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again");
        }

        String hash = TokenCrypto.sha256Hex(rawRefreshToken);
        RefreshToken existing = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again"));

        Instant now = Instant.now();
        if (existing.getRevokedAt() != null) {
            revokeAllRefreshTokensForUser(existing.getUserId(), now);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again");
        }
        if (now.isAfter(existing.getExpiresAt())) {
            existing.setRevokedAt(now);
            refreshTokenRepository.save(existing);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again");
        }

        User user = userRepository.findById(existing.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again"));
        if (user.getStatus() != UserStatus.ACTIVE) {
            revokeAllRefreshTokensForUser(user.getId(), now);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again");
        }

        existing.setRevokedAt(now);
        refreshTokenRepository.save(existing);
        return issueSession(user);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        String hash = TokenCrypto.sha256Hex(rawRefreshToken);
        refreshTokenRepository.findByTokenHash(hash).ifPresent(token -> {
            if (token.getRevokedAt() == null) {
                token.setRevokedAt(Instant.now());
                refreshTokenRepository.save(token);
                userRepository.findById(token.getUserId())
                        .ifPresent(user -> auditService.recordAuth(user.getEmail(), "LOGOUT", "User signed out"));
            }
        });
    }

    @Transactional(readOnly = true)
    public AuthDtos.UserSummary getCurrentUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Authentication is required"));
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Account is not active");
        }
        return AuthDtos.UserSummary.from(user);
    }

    @Transactional
    public void submitAccessRequest(AuthDtos.AccessRequestSubmission req, String clientIp) {
        rateLimiter.checkAccessRequestAllowed(clientIp);
        String email = normalizeEmail(req.email());

        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            // Return identical response to caller to avoid account enumeration.
            auditService.recordAuth(email, "ACCESS_REQUEST_DUPLICATE", "Duplicate access request ignored");
            return;
        }

        User user = new User(
                UUID.randomUUID(),
                req.name().trim(),
                email,
                req.department().trim(),
                null,
                UserRole.STAFF,
                UserStatus.PENDING,
                req.reason().trim(),
                Instant.now()
        );
        userRepository.save(user);
        auditService.recordAuth(email, "ACCESS_REQUEST_SUBMITTED", "Access request created for department: " + user.getDepartment());
    }

    @Transactional
    public void setupPassword(AuthDtos.SetupPasswordRequest req) {
        if (!req.password().equals(req.confirmPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Passwords do not match");
        }

        String tokenHash = TokenCrypto.sha256Hex(req.token().trim());
        AccountToken accountToken = accountTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "This link is invalid or has expired"));

        Instant now = Instant.now();
        if (accountToken.getUsedAt() != null || now.isAfter(accountToken.getExpiresAt())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This link is invalid or has expired");
        }

        User user = userRepository.findById(accountToken.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "This link is invalid or has expired"));

        if (user.getStatus() == UserStatus.DISABLED || user.getStatus() == UserStatus.REJECTED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This account cannot be activated. Contact an administrator");
        }

        passwordPolicyValidator.validate(req.password(), user.getEmail());

        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setStatus(UserStatus.ACTIVE);
        userRepository.save(user);

        accountToken.setUsedAt(now);
        accountTokenRepository.save(accountToken);

        revokeAllRefreshTokensForUser(user.getId(), now);
        auditService.recordAuth(user.getEmail(), "PASSWORD_SET", "Password configured via " + accountToken.getType() + " link");
    }

    @Transactional
    public void requestPasswordReset(String rawEmail, String clientIp) {
        String email = normalizeEmail(rawEmail);
        rateLimiter.checkPasswordResetAllowed(clientIp, email);

        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
        if (userOpt.isEmpty() || userOpt.get().getStatus() != UserStatus.ACTIVE) {
            auditService.recordAuth(email, "PASSWORD_RESET_IGNORED", "Reset requested for unknown or inactive email");
            return;
        }

        User user = userOpt.get();
        Instant now = Instant.now();
        List<AccountToken> unused = accountTokenRepository.findByUserIdAndUsedAtIsNull(user.getId());
        for (AccountToken old : unused) {
            old.setUsedAt(now);
        }
        if (!unused.isEmpty()) {
            accountTokenRepository.saveAll(unused);
        }

        String rawToken = TokenCrypto.generateOpaqueToken();
        Instant expiresAt = now.plus(resetTokenExpirationMinutes, ChronoUnit.MINUTES);
        accountTokenRepository.save(new AccountToken(
                UUID.randomUUID(),
                user.getId(),
                AccountTokenType.RESET,
                TokenCrypto.sha256Hex(rawToken),
                expiresAt
        ));

        String resetUrl = frontendBaseUrl + "/set-password?token=" + rawToken;
        String safeName = HtmlUtils.htmlEscape(user.getName());
        String safeUrl = HtmlUtils.htmlEscape(resetUrl);
        String html = """
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #222222; max-width: 560px; margin: 0 auto; padding: 24px;">
                  <p style="font-size: 14px; font-weight: 600; color: #e00b41; margin: 0 0 16px;">SDSS</p>
                  <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 12px;">Hello %s,</h1>
                  <p style="font-size: 15px; line-height: 1.5; color: #3f3f3f; margin: 0 0 24px;">We received a request to reset the password for your Secure Document Submission System account. Use the one-time link below to choose a new password.</p>
                  <p style="margin: 0 0 24px;">
                    <a href="%s" style="display: inline-block; background-color: #e00b41; color: #ffffff; text-decoration: none; font-size: 15px; font-weight: 500; padding: 12px 24px; border-radius: 8px;">Reset password</a>
                  </p>
                  <p style="font-size: 13px; line-height: 1.5; color: #6a6a6a; margin: 0 0 8px;">This link expires in %d minutes and can only be used once. If you did not request a password reset, you can ignore this email.</p>
                  <p style="font-size: 12px; word-break: break-all; color: #222222; margin: 0;">%s</p>
                </div>
                """.formatted(safeName, safeUrl, resetTokenExpirationMinutes, safeUrl);
        String text = """
                Hello %s,

                We received a request to reset your Secure Document Submission System password.

                Reset password: %s

                This link expires in %d minutes and can only be used once. If you did not request this, you can ignore this email.
                """.formatted(user.getName(), resetUrl, resetTokenExpirationMinutes);

        var result = emailSender.send(user.getEmail(), "Reset your SDSS password", html, text);
        auditService.recordAuth(
                user.getEmail(),
                "PASSWORD_RESET_REQUESTED",
                "Self-service password reset requested" + (result.sent() ? " (email sent)" : " (email not delivered)")
        );
    }

    private SessionBundle issueSession(User user) {
        String accessToken = jwtService.createAccessToken(user.getId(), user.getEmail(), user.getRole().name());
        String rawRefreshToken = TokenCrypto.generateOpaqueToken();
        Instant expiresAt = Instant.now().plus(refreshExpirationDays, ChronoUnit.DAYS);

        RefreshToken refreshToken = new RefreshToken(
                UUID.randomUUID(),
                user.getId(),
                TokenCrypto.sha256Hex(rawRefreshToken),
                expiresAt
        );
        refreshTokenRepository.save(refreshToken);

        AuthDtos.AuthResponse response = new AuthDtos.AuthResponse(
                accessToken,
                jwtService.getExpirationSeconds(),
                AuthDtos.UserSummary.from(user)
        );
        return new SessionBundle(response, rawRefreshToken);
    }

    public void revokeAllRefreshTokensForUser(UUID userId, Instant now) {
        List<RefreshToken> active = refreshTokenRepository.findByUserIdAndRevokedAtIsNull(userId);
        for (RefreshToken token : active) {
            token.setRevokedAt(now);
        }
        if (!active.isEmpty()) {
            refreshTokenRepository.saveAll(active);
        }
    }

    public static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
