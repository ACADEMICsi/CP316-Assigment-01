package com.sdss.user;

import com.sdss.audit.AuditService;
import com.sdss.common.error.ApiException;
import com.sdss.notification.EmailSendResult;
import com.sdss.notification.EmailSender;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class UserAdminService {

    private final UserRepository userRepository;
    private final DepartmentRepository departmentRepository;
    private final AccountTokenRepository accountTokenRepository;
    private final AuthService authService;
    private final AuditService auditService;
    private final EmailSender emailSender;
    private final long tokenExpirationHours;
    private final String frontendBaseUrl;

    public UserAdminService(
            UserRepository userRepository,
            DepartmentRepository departmentRepository,
            AccountTokenRepository accountTokenRepository,
            AuthService authService,
            AuditService auditService,
            EmailSender emailSender,
            @Value("${sdss.auth.token-expiration-hours:24}") long tokenExpirationHours,
            @Value("${sdss.frontend.base-url:http://localhost:5173}") String frontendBaseUrl
    ) {
        this.userRepository = userRepository;
        this.departmentRepository = departmentRepository;
        this.accountTokenRepository = accountTokenRepository;
        this.authService = authService;
        this.auditService = auditService;
        this.emailSender = emailSender;
        this.tokenExpirationHours = tokenExpirationHours;
        this.frontendBaseUrl = frontendBaseUrl.replaceAll("/+$", "");
    }

    @Transactional(readOnly = true)
    public List<AuthDtos.DepartmentSummary> listDepartments() {
        return departmentRepository.findAllByOrderByNameAsc()
                .stream()
                .map(AuthDtos.DepartmentSummary::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AuthDtos.UserSummary> listUsers() {
        Map<UUID, String> deptCodes = departmentRepository.findAll()
                .stream()
                .collect(Collectors.toMap(Department::getId, Department::getCode));

        return userRepository.findByRoleNotOrderByCreatedAtDesc(UserRole.DEVELOPER)
                .stream()
                .map(u -> AuthDtos.UserSummary.from(u, u.getDepartmentId() != null ? deptCodes.get(u.getDepartmentId()) : null))
                .toList();
    }

    @Transactional
    public AuthDtos.ActionLinkResponse inviteUser(
            AuthDtos.InviteUserRequest req,
            String actorRole,
            String actorEmail
    ) {
        boolean actorIsAdmin = UserRole.ADMIN.name().equalsIgnoreCase(actorRole);
        UserRole assignedRole = req.role() != null ? req.role() : UserRole.STAFF;

        if (!actorIsAdmin && (assignedRole == UserRole.ADMIN || req.position() == UserPosition.SYSTEM_ADMIN)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can create administrator accounts");
        }

        String email = AuthService.normalizeEmail(req.email());
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "A user with this work email already exists");
        }

        Department department = departmentRepository.findByCodeIgnoreCase(req.departmentCode().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown department: " + req.departmentCode()));

        User user = new User(
                UUID.randomUUID(),
                req.name().trim(),
                email,
                department.getId(),
                department.getName(),
                req.position(),
                null,
                assignedRole,
                UserStatus.INVITED,
                Instant.now()
        );
        userRepository.save(user);

        IssuedToken issued = issueAccountToken(user.getId(), AccountTokenType.SETUP);
        String setupUrl = buildSetPasswordUrl(issued.rawToken());
        EmailSendResult emailResult = sendAccountLinkEmail(
                user,
                "Your SDSS account is ready",
                "You have been onboarded to the company Secure Document Submission System in " + department.getName()
                        + " (" + formatPosition(user.getPosition()) + "). Use the one-time link below to set your password and activate your account.",
                "Set your password",
                setupUrl
        );

        auditService.recordAuth(
                actorEmail,
                "USER_ONBOARDED",
                "Onboarded " + user.getEmail() + " into " + department.getCode() + " as " + user.getPosition()
                        + (emailResult.sent() ? " (email sent)" : " (manual link)")
        );
        return buildActionLinkResponse(user, department.getCode(), setupUrl, issued.expiresAt(), emailResult);
    }

    @Transactional
    public AuthDtos.UserSummary updateUser(
            UUID userId,
            AuthDtos.UpdateUserRequest req,
            UUID actorId,
            String actorRole,
            String actorEmail
    ) {
        boolean actorIsAdmin = UserRole.ADMIN.name().equalsIgnoreCase(actorRole);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        if (!actorIsAdmin && user.getRole() == UserRole.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can modify administrator accounts");
        }

        if (req.name() != null && !req.name().isBlank()) {
            user.setName(req.name().trim());
        }
        if (req.departmentCode() != null && !req.departmentCode().isBlank()) {
            Department department = departmentRepository.findByCodeIgnoreCase(req.departmentCode().trim())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown department: " + req.departmentCode()));
            user.setDepartmentId(department.getId());
            user.setDepartment(department.getName());
        }
        if (req.position() != null) {
            if (!actorIsAdmin && req.position() == UserPosition.SYSTEM_ADMIN) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can assign the system administrator position");
            }
            user.setPosition(req.position());
        }
        if (req.role() != null) {
            if (!actorIsAdmin) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can change roles");
            }
            if (user.getId().equals(actorId) && req.role() != UserRole.ADMIN) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot remove your own administrator role");
            }
            user.setRole(req.role());
        }
        if (req.status() != null) {
            if (user.getId().equals(actorId) && req.status() == UserStatus.DISABLED) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot disable your own account");
            }
            if (req.status() == UserStatus.ACTIVE && (user.getPasswordHash() == null || user.getPasswordHash().isBlank())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "User must set a password before becoming active");
            }
            user.setStatus(req.status());
            if (req.status() == UserStatus.DISABLED) {
                authService.revokeAllRefreshTokensForUser(user.getId(), Instant.now());
                auditService.recordAuth(actorEmail, "USER_DISABLED", "Disabled account " + user.getEmail());
            }
        }

        userRepository.save(user);
        auditService.recordAuth(actorEmail, "USER_UPDATED", "Updated user " + user.getEmail() + " (" + user.getDepartment() + ", " + user.getPosition() + ")");
        return authService.toSummary(user);
    }

    @Transactional
    public AuthDtos.ActionLinkResponse createResetLink(UUID userId, String actorRole, String actorEmail) {
        boolean actorIsAdmin = UserRole.ADMIN.name().equalsIgnoreCase(actorRole);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        if (!actorIsAdmin && user.getRole() == UserRole.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can reset administrator passwords");
        }
        if (user.getStatus() == UserStatus.REJECTED || user.getStatus() == UserStatus.DISABLED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot create a reset link for a disabled account");
        }

        authService.revokeAllRefreshTokensForUser(user.getId(), Instant.now());
        IssuedToken issued = issueAccountToken(user.getId(), AccountTokenType.RESET);
        String resetUrl = buildSetPasswordUrl(issued.rawToken());
        EmailSendResult emailResult = sendAccountLinkEmail(
                user,
                "Reset your SDSS password",
                "A one-time password reset link was created for your Secure Document Submission System account. Use the link below to choose a new password.",
                "Reset password",
                resetUrl
        );

        String deptCode = user.getDepartmentId() != null
                ? departmentRepository.findById(user.getDepartmentId()).map(Department::getCode).orElse(null)
                : null;
        auditService.recordAuth(
                actorEmail,
                "PASSWORD_RESET_LINK_CREATED",
                "Created reset link for " + user.getEmail() + (emailResult.sent() ? " (email sent)" : " (manual link)")
        );
        return buildActionLinkResponse(user, deptCode, resetUrl, issued.expiresAt(), emailResult);
    }

    private EmailSendResult sendAccountLinkEmail(
            User user,
            String subject,
            String introText,
            String buttonLabel,
            String url
    ) {
        String safeName = HtmlUtils.htmlEscape(user.getName());
        String safeIntro = HtmlUtils.htmlEscape(introText);
        String safeButton = HtmlUtils.htmlEscape(buttonLabel);
        String safeUrl = HtmlUtils.htmlEscape(url);

        String html = """
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #222222; max-width: 560px; margin: 0 auto; padding: 24px;">
                  <p style="font-size: 14px; font-weight: 600; color: #e00b41; margin: 0 0 16px;">SDSS</p>
                  <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 12px;">Hello %s,</h1>
                  <p style="font-size: 15px; line-height: 1.5; color: #3f3f3f; margin: 0 0 24px;">%s</p>
                  <p style="margin: 0 0 24px;">
                    <a href="%s" style="display: inline-block; background-color: #e00b41; color: #ffffff; text-decoration: none; font-size: 15px; font-weight: 500; padding: 12px 24px; border-radius: 8px;">%s</a>
                  </p>
                  <p style="font-size: 13px; line-height: 1.5; color: #6a6a6a; margin: 0 0 8px;">This link expires in %d hours and can only be used once. If the button does not work, copy this link into your browser:</p>
                  <p style="font-size: 12px; word-break: break-all; color: #222222; margin: 0;">%s</p>
                </div>
                """.formatted(safeName, safeIntro, safeUrl, safeButton, tokenExpirationHours, safeUrl);

        String text = """
                Hello %s,

                %s

                %s: %s

                This link expires in %d hours and can only be used once.
                """.formatted(user.getName(), introText, buttonLabel, url, tokenExpirationHours);

        return emailSender.send(user.getEmail(), subject, html, text);
    }

    private AuthDtos.ActionLinkResponse buildActionLinkResponse(
            User user,
            String deptCode,
            String url,
            Instant expiresAt,
            EmailSendResult emailResult
    ) {
        String statusMsg = emailResult.sent()
                ? "Email sent to " + user.getEmail()
                : (emailResult.failureReason() != null ? emailResult.failureReason() : "Email could not be delivered");
        return new AuthDtos.ActionLinkResponse(
                AuthDtos.UserSummary.from(user, deptCode),
                url,
                expiresAt,
                emailResult.sent(),
                statusMsg
        );
    }

    private IssuedToken issueAccountToken(UUID userId, AccountTokenType type) {
        Instant now = Instant.now();
        List<AccountToken> unused = accountTokenRepository.findByUserIdAndUsedAtIsNull(userId);
        for (AccountToken old : unused) {
            old.setUsedAt(now);
        }
        if (!unused.isEmpty()) {
            accountTokenRepository.saveAll(unused);
        }

        String rawToken = TokenCrypto.generateOpaqueToken();
        Instant expiresAt = now.plus(tokenExpirationHours, ChronoUnit.HOURS);
        AccountToken token = new AccountToken(
                UUID.randomUUID(),
                userId,
                type,
                TokenCrypto.sha256Hex(rawToken),
                expiresAt
        );
        accountTokenRepository.save(token);
        return new IssuedToken(rawToken, expiresAt);
    }

    private String buildSetPasswordUrl(String rawToken) {
        return frontendBaseUrl + "/set-password?token=" + rawToken;
    }

    private String formatPosition(UserPosition position) {
        return switch (position) {
            case HEAD -> "Department Head";
            case OFFICER -> "Officer";
            case SYSTEM_ADMIN -> "System Administrator";
            case DEVELOPER -> "External Developer";
        };
    }

    private record IssuedToken(String rawToken, Instant expiresAt) {
    }
}
