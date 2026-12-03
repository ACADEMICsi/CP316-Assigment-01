package com.sdss.user;

import com.sdss.audit.AuditService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

@Component
public class AdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);

    private final UserRepository userRepository;
    private final DepartmentRepository departmentRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final String adminEmail;
    private final String adminPassword;

    public AdminBootstrapRunner(
            UserRepository userRepository,
            DepartmentRepository departmentRepository,
            PasswordEncoder passwordEncoder,
            AuditService auditService,
            @Value("${sdss.admin.email:}") String adminEmail,
            @Value("${sdss.admin.password:}") String adminPassword
    ) {
        this.userRepository = userRepository;
        this.departmentRepository = departmentRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userRepository.existsByRole(UserRole.ADMIN)) {
            return;
        }
        if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            log.warn("No administrator exists and ADMIN_EMAIL / ADMIN_PASSWORD are not configured.");
            return;
        }
        if (adminPassword.getBytes(StandardCharsets.UTF_8).length > PasswordPolicyValidator.MAX_BCRYPT_BYTES) {
            throw new IllegalStateException("ADMIN_PASSWORD exceeds BCrypt's 72-byte limit");
        }

        String normalizedEmail = AuthService.normalizeEmail(adminEmail);
        if (userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            return;
        }

        Department adminDept = departmentRepository.findByCodeIgnoreCase("ADMINISTRATION").orElse(null);

        User admin = new User(
                UUID.randomUUID(),
                "System Administrator",
                normalizedEmail,
                adminDept != null ? adminDept.getId() : null,
                adminDept != null ? adminDept.getName() : "Administration",
                UserPosition.SYSTEM_ADMIN,
                passwordEncoder.encode(adminPassword),
                UserRole.ADMIN,
                UserStatus.ACTIVE,
                Instant.now()
        );
        userRepository.save(admin);
        auditService.recordAuth("system", "ADMIN_SEEDED", "Initial administrator account seeded");
        log.info("Seeded initial administrator account: {}", normalizedEmail);
    }
}
