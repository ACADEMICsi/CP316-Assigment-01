package com.sdss.system;

import com.sdss.access.AccessGrant;
import com.sdss.access.AccessGrantRepository;
import com.sdss.access.AccessPermission;
import com.sdss.access.AccessPolicy;
import com.sdss.access.DocumentCollection;
import com.sdss.access.DocumentCollectionRepository;
import com.sdss.access.PrincipalType;
import com.sdss.audit.AuditService;
import com.sdss.integration.webhook.WebhookSecretCrypto;
import com.sdss.common.error.ApiException;
import com.sdss.common.security.AccessCaller;
import com.sdss.notification.EmailSendResult;
import com.sdss.notification.EmailSender;
import com.sdss.user.AccountToken;
import com.sdss.user.AccountTokenRepository;
import com.sdss.user.AccountTokenType;
import com.sdss.user.AuthRateLimiter;
import com.sdss.user.AuthService;
import com.sdss.user.Department;
import com.sdss.user.DepartmentRepository;
import com.sdss.user.TokenCrypto;
import com.sdss.user.User;
import com.sdss.user.UserPosition;
import com.sdss.user.UserRepository;
import com.sdss.user.UserRole;
import com.sdss.user.UserStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class SystemOnboardingService {

    private static final int DEFAULT_KEY_EXPIRY_DAYS = 90;
    private static final String SANDBOX_CODE = "SANDBOX";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final SystemRegistrationRepository registrationRepository;
    private final SystemRegistrationGrantRepository registrationGrantRepository;
    private final ApiClientRepository apiClientRepository;
    private final DocumentCollectionRepository collectionRepository;
    private final AccessGrantRepository accessGrantRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final AccountTokenRepository accountTokenRepository;
    private final AuthService authService;
    private final AuthRateLimiter rateLimiter;
    private final EmailSender emailSender;
    private final AccessPolicy accessPolicy;
    private final AuditService auditService;
    private final WebhookSecretCrypto webhookSecretCrypto;
    private final long tokenExpirationHours;
    private final String frontendBaseUrl;

    public SystemOnboardingService(
            SystemRegistrationRepository registrationRepository,
            SystemRegistrationGrantRepository registrationGrantRepository,
            ApiClientRepository apiClientRepository,
            DocumentCollectionRepository collectionRepository,
            AccessGrantRepository accessGrantRepository,
            DepartmentRepository departmentRepository,
            UserRepository userRepository,
            AccountTokenRepository accountTokenRepository,
            AuthService authService,
            AuthRateLimiter rateLimiter,
            EmailSender emailSender,
            AccessPolicy accessPolicy,
            AuditService auditService,
            WebhookSecretCrypto webhookSecretCrypto,
            @Value("${sdss.auth.token-expiration-hours:24}") long tokenExpirationHours,
            @Value("${sdss.frontend.base-url:http://localhost:5173}") String frontendBaseUrl
    ) {
        this.registrationRepository = registrationRepository;
        this.registrationGrantRepository = registrationGrantRepository;
        this.apiClientRepository = apiClientRepository;
        this.collectionRepository = collectionRepository;
        this.accessGrantRepository = accessGrantRepository;
        this.departmentRepository = departmentRepository;
        this.userRepository = userRepository;
        this.accountTokenRepository = accountTokenRepository;
        this.authService = authService;
        this.rateLimiter = rateLimiter;
        this.emailSender = emailSender;
        this.accessPolicy = accessPolicy;
        this.auditService = auditService;
        this.webhookSecretCrypto = webhookSecretCrypto;
        this.tokenExpirationHours = tokenExpirationHours;
        this.frontendBaseUrl = frontendBaseUrl.replaceAll("/+$", "");
    }

    @Transactional(readOnly = true)
    public SystemDtos.DeveloperPublicOptions getPublicDeveloperOptions() {
        List<SystemDtos.PublicOption> departments = departmentRepository.findAllByOrderByNameAsc().stream()
                .filter(d -> !"ADMINISTRATION".equalsIgnoreCase(d.getCode()))
                .map(d -> new SystemDtos.PublicOption(d.getCode(), d.getName(), null))
                .toList();
        List<SystemDtos.PublicOption> collections = collectionRepository.findAllByOrderBySandboxAscNameAsc().stream()
                .filter(c -> !c.isSandbox())
                .map(c -> new SystemDtos.PublicOption(c.getCode(), c.getName(), c.getDescription()))
                .toList();
        return new SystemDtos.DeveloperPublicOptions(departments, collections);
    }

    @Transactional
    public SystemDtos.DeveloperApplicationResponse applyAsDeveloper(
            SystemDtos.DeveloperApplicationRequest req,
            String clientIp
    ) {
        rateLimiter.checkAccessRequestAllowed(clientIp);

        String email = AuthService.normalizeEmail(req.email());
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "An account with this email already exists. Sign in to the Developer Portal to register another system."
            );
        }

        String systemName = req.systemName().trim();
        if (apiClientRepository.findByNameIgnoreCase(systemName).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "A system named '" + systemName + "' is already registered");
        }

        Department owningDept = departmentRepository.findByCodeIgnoreCase(req.owningDepartmentCode().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown department: " + req.owningDepartmentCode()));

        Instant now = Instant.now();
        String orgName = (req.organizationName() != null && !req.organizationName().isBlank())
                ? req.organizationName().trim()
                : "Individual Developer";

        User devUser = new User(
                UUID.randomUUID(),
                req.developerName().trim(),
                email,
                null,
                "External Developer",
                UserPosition.DEVELOPER,
                null,
                UserRole.DEVELOPER,
                UserStatus.PENDING,
                now
        );
        devUser.setOrganizationName(orgName);
        userRepository.save(devUser);

        List<SystemDtos.RequestedGrantInput> requested = req.requestedGrants() != null ? req.requestedGrants() : List.of();
        SystemRegistrationStatus initialStatus = requested.isEmpty()
                ? SystemRegistrationStatus.APPROVED
                : SystemRegistrationStatus.PENDING_APPROVAL;

        SystemRegistration registration = new SystemRegistration(
                UUID.randomUUID(),
                systemName,
                owningDept.getId(),
                devUser.getName(),
                devUser.getEmail(),
                req.purpose().trim(),
                req.webhookUrl() != null && !req.webhookUrl().isBlank() ? req.webhookUrl().trim() : null,
                devUser.getId(),
                initialStatus,
                now
        );
        registration.setDeveloperUserId(devUser.getId());
        registrationRepository.save(registration);

        List<SystemRegistrationGrant> grantRows = persistRequestedGrants(registration.getId(), requested);

        auditService.recordAuth(
                "developer-apply:" + email,
                "DEVELOPER_APPLICATION_SUBMITTED",
                "Developer " + devUser.getName() + " (" + orgName + ") applied for system '" + systemName
                        + "' requesting " + grantRows.size() + " collection permission(s)"
        );

        return new SystemDtos.DeveloperApplicationResponse(
                registration.getId(),
                registration.getSystemName(),
                devUser.getEmail(),
                registration.getStatus(),
                "Application received. Collection owners will review your requested permissions, and an administrator will email your Developer Portal setup link and activate your API key."
        );
    }

    @Transactional
    public SystemDtos.RegistrationSummary createRegistration(SystemDtos.CreateRegistrationRequest req, AccessCaller caller) {
        if (!canFileInternalRegistration(caller)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Only system administrators, department heads, or registered developers can file system registrations"
            );
        }

        String systemName = req.systemName().trim();
        if (apiClientRepository.findByNameIgnoreCase(systemName).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "An API client with name '" + systemName + "' already exists");
        }

        Department owningDept = departmentRepository.findByCodeIgnoreCase(req.owningDepartmentCode().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown department: " + req.owningDepartmentCode()));

        List<SystemDtos.RequestedGrantInput> requested = req.requestedGrants() != null ? req.requestedGrants() : List.of();
        Instant now = Instant.now();

        SystemRegistrationStatus initialStatus = requested.isEmpty()
                ? SystemRegistrationStatus.APPROVED
                : SystemRegistrationStatus.PENDING_APPROVAL;

        SystemRegistration registration = new SystemRegistration(
                UUID.randomUUID(),
                systemName,
                owningDept.getId(),
                req.responsiblePersonName().trim(),
                req.responsiblePersonEmail().trim().toLowerCase(Locale.ROOT),
                req.purpose().trim(),
                req.webhookUrl() != null && !req.webhookUrl().isBlank() ? req.webhookUrl().trim() : null,
                caller.userId(),
                initialStatus,
                now
        );
        if (caller.isDeveloper()) {
            registration.setDeveloperUserId(caller.userId());
        }
        registrationRepository.save(registration);

        List<SystemRegistrationGrant> grantRows = persistRequestedGrants(registration.getId(), requested);

        auditService.recordAuth(
                caller.auditActor(),
                "SYSTEM_REGISTRATION_FILED",
                "Filed system registration '" + systemName + "' for department " + owningDept.getCode()
                        + " requesting " + grantRows.size() + " collection permission(s)"
        );

        return toRegistrationSummary(registration, grantRows, caller);
    }

    @Transactional
    public SystemDtos.RegistrationSummary createDeveloperAdditionalSystem(
            SystemDtos.DeveloperRegisterAdditionalSystemRequest req,
            AccessCaller caller
    ) {
        if (!caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only developer portal accounts can use this endpoint");
        }
        User dev = userRepository.findById(caller.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Developer account not found"));

        return createRegistration(
                new SystemDtos.CreateRegistrationRequest(
                        req.systemName(),
                        req.owningDepartmentCode(),
                        dev.getName(),
                        dev.getEmail(),
                        req.purpose(),
                        req.webhookUrl(),
                        req.requestedGrants()
                ),
                caller
        );
    }

    @Transactional(readOnly = true)
    public List<SystemDtos.RegistrationSummary> listRegistrations(AccessCaller caller) {
        if (!caller.isUser()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only authenticated users may view system registrations");
        }

        if (caller.isDeveloper()) {
            return listMyDeveloperRegistrations(caller);
        }

        Map<UUID, Set<AccessPermission>> effective = accessPolicy.effectivePermissions(caller);
        Set<UUID> managedCollections = effective.entrySet().stream()
                .filter(e -> e.getValue().contains(AccessPermission.MANAGE))
                .map(Map.Entry::getKey)
                .collect(Collectors.toSet());

        if (!caller.isSystemAdmin() && managedCollections.isEmpty()) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Only system administrators or collection managers can view system registrations"
            );
        }

        List<SystemRegistration> all = registrationRepository.findAllByOrderByCreatedAtDesc();
        if (all.isEmpty()) {
            return List.of();
        }

        List<UUID> regIds = all.stream().map(SystemRegistration::getId).toList();
        Map<UUID, List<SystemRegistrationGrant>> grantsByReg = registrationGrantRepository.findByRegistrationIdIn(regIds)
                .stream()
                .collect(Collectors.groupingBy(SystemRegistrationGrant::getRegistrationId));

        List<SystemRegistration> visible = all.stream()
                .filter(reg -> {
                    if (caller.isSystemAdmin() || caller.userId().equals(reg.getRequestedByUserId())) {
                        return true;
                    }
                    List<SystemRegistrationGrant> grants = grantsByReg.getOrDefault(reg.getId(), List.of());
                    return grants.stream().anyMatch(g -> managedCollections.contains(g.getCollectionId()));
                })
                .toList();

        return visible.stream()
                .map(reg -> toRegistrationSummary(reg, grantsByReg.getOrDefault(reg.getId(), List.of()), caller))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SystemDtos.RegistrationSummary> listMyDeveloperRegistrations(AccessCaller caller) {
        if (!caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only developer portal accounts can access this endpoint");
        }
        List<SystemRegistration> mine = registrationRepository.findByDeveloperUserIdOrderByCreatedAtDesc(caller.userId());
        if (mine.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = mine.stream().map(SystemRegistration::getId).toList();
        Map<UUID, List<SystemRegistrationGrant>> grantsByReg = registrationGrantRepository.findByRegistrationIdIn(ids)
                .stream()
                .collect(Collectors.groupingBy(SystemRegistrationGrant::getRegistrationId));

        return mine.stream()
                .map(reg -> toRegistrationSummary(reg, grantsByReg.getOrDefault(reg.getId(), List.of()), caller))
                .toList();
    }

    @Transactional(readOnly = true)
    public SystemDtos.RegistrationSummary getRegistration(UUID registrationId, AccessCaller caller) {
        if (!caller.isUser()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only authenticated users may view system registrations");
        }
        SystemRegistration reg = registrationRepository.findById(registrationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "System registration not found"));
        List<SystemRegistrationGrant> grants = registrationGrantRepository.findByRegistrationId(registrationId);

        boolean canView = caller.isSystemAdmin()
                || caller.userId().equals(reg.getRequestedByUserId())
                || caller.userId().equals(reg.getDeveloperUserId())
                || grants.stream().anyMatch(g -> accessPolicy.canApproveCollection(caller, g.getCollectionId()));
        if (!canView) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You do not have permission to view this registration");
        }
        return toRegistrationSummary(reg, grants, caller);
    }

    @Transactional
    public SystemDtos.RegistrationSummary decideRegistration(
            UUID registrationId,
            SystemDtos.ApproveRegistrationRequest req,
            AccessCaller caller
    ) {
        if (!caller.isUser() || caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only collection owners may approve or reject requested permissions");
        }

        SystemRegistration reg = registrationRepository.findById(registrationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "System registration not found"));
        if (reg.getStatus() == SystemRegistrationStatus.ACTIVATED) {
            throw new ApiException(HttpStatus.CONFLICT, "This system registration has already been activated");
        }

        List<SystemRegistrationGrant> grants = registrationGrantRepository.findByRegistrationId(registrationId);
        Map<UUID, SystemRegistrationGrant> grantMap = grants.stream()
                .collect(Collectors.toMap(SystemRegistrationGrant::getId, g -> g));
        Map<UUID, DocumentCollection> collections = collectionRepository.findAll().stream()
                .collect(Collectors.toMap(DocumentCollection::getId, c -> c));

        List<SystemDtos.GrantDecisionInput> decisions = req != null && req.decisions() != null
                ? req.decisions()
                : List.of();

        Instant now = Instant.now();
        int appliedCount = 0;

        if (decisions.isEmpty()) {
            for (SystemRegistrationGrant grant : grants) {
                if (grant.getDecision() == GrantDecisionStatus.PENDING
                        && accessPolicy.canApproveCollection(caller, grant.getCollectionId())) {
                    grant.decide(GrantDecisionStatus.APPROVED, caller.userId(), "Approved by collection owner", now);
                    appliedCount++;
                }
            }
            if (appliedCount == 0) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "You do not hold MANAGE ownership on any pending collection in this registration");
            }
        } else {
            for (SystemDtos.GrantDecisionInput input : decisions) {
                if (input.decision() == GrantDecisionStatus.PENDING) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Decision must be APPROVED or REJECTED");
                }
                SystemRegistrationGrant grant = grantMap.get(input.requestGrantId());
                if (grant == null) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown requested grant: " + input.requestGrantId());
                }
                if (!accessPolicy.canApproveCollection(caller, grant.getCollectionId())) {
                    DocumentCollection col = collections.get(grant.getCollectionId());
                    String colName = col != null ? col.getName() : grant.getCollectionId().toString();
                    throw new ApiException(HttpStatus.FORBIDDEN,
                            "Only a collection owner (MANAGE) for " + colName + " may approve or reject this permission");
                }
                grant.decide(input.decision(), caller.userId(),
                        input.note() != null ? input.note().trim() : null, now);
                appliedCount++;
            }
        }

        registrationGrantRepository.saveAll(grants);
        recomputeRegistrationStatus(reg, grants);
        registrationRepository.save(reg);

        auditService.recordAuth(
                caller.auditActor(),
                "SYSTEM_REGISTRATION_DECIDED",
                "Recorded " + appliedCount + " grant decision(s) for system '" + reg.getSystemName()
                        + "' (status=" + reg.getStatus() + ")"
        );

        return toRegistrationSummary(reg, grants, caller);
    }

    @Transactional
    public SystemDtos.IssuedApiKeyResponse activateRegistration(
            UUID registrationId,
            SystemDtos.ActivateRegistrationRequest req,
            AccessCaller caller
    ) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can activate systems and issue API keys");
        }

        SystemRegistration reg = registrationRepository.findById(registrationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "System registration not found"));
        if (reg.getStatus() == SystemRegistrationStatus.ACTIVATED) {
            throw new ApiException(HttpStatus.CONFLICT, "This system has already been activated");
        }
        if (reg.getStatus() == SystemRegistrationStatus.REJECTED) {
            throw new ApiException(HttpStatus.CONFLICT, "Cannot activate a rejected system registration");
        }
        if (apiClientRepository.findByNameIgnoreCase(reg.getSystemName()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "An API client named '" + reg.getSystemName() + "' already exists");
        }

        List<SystemRegistrationGrant> requestedGrants = registrationGrantRepository.findByRegistrationId(registrationId);
        List<SystemRegistrationGrant> approvedGrants = requestedGrants.stream()
                .filter(g -> g.getDecision() == GrantDecisionStatus.APPROVED)
                .toList();

        boolean includeSandbox = req == null || req.includeSandbox() == null || req.includeSandbox();
        if (!requestedGrants.isEmpty() && approvedGrants.isEmpty() && !includeSandbox) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "At least one requested collection permission must be approved before activation");
        }

        int expiresInDays = (req != null && req.expiresInDays() != null) ? req.expiresInDays() : DEFAULT_KEY_EXPIRY_DAYS;
        Instant now = Instant.now();
        Instant expiresAt = now.plus(expiresInDays, ChronoUnit.DAYS);

        // Provision or link Developer Portal account so the developer can log in and manage their API keys
        DeveloperOnboardingResult devOnboarding = provisionDeveloperPortalAccountIfNeeded(reg, now);

        GeneratedKey generated = generateApiKey();
        ApiClient client = new ApiClient(
                UUID.randomUUID(),
                reg.getId(),
                reg.getSystemName(),
                reg.getOwningDepartmentId(),
                reg.getResponsiblePersonName(),
                reg.getResponsiblePersonEmail(),
                reg.getPurpose(),
                reg.getWebhookUrl(),
                generated.prefix(),
                generated.hash(),
                ApiClientStatus.ACTIVE,
                expiresAt,
                caller.userId(),
                now
        );
        String webhookSecret = null;
        if (client.getWebhookUrl() != null && !client.getWebhookUrl().isBlank()) {
            webhookSecret = webhookSecretCrypto.generate();
            client.setWebhookSecretEncrypted(webhookSecretCrypto.encrypt(webhookSecret));
        }
        if (devOnboarding.developerUserId() != null) {
            client.setDeveloperUserId(devOnboarding.developerUserId());
        }
        apiClientRepository.save(client);

        for (SystemRegistrationGrant approved : approvedGrants) {
            grantIfMissing(client.getId(), approved.getCollectionId(), approved.getPermission(),
                    caller.userId(), "Approved during system onboarding (" + reg.getSystemName() + ")", now);
        }

        if (includeSandbox) {
            collectionRepository.findByCodeIgnoreCase(SANDBOX_CODE).ifPresent(sandbox -> {
                grantIfMissing(client.getId(), sandbox.getId(), AccessPermission.SUBMIT,
                        caller.userId(), "Default Sandbox testing access", now);
                grantIfMissing(client.getId(), sandbox.getId(), AccessPermission.READ,
                        caller.userId(), "Default Sandbox testing access", now);
            });
        }

        reg.setStatus(SystemRegistrationStatus.ACTIVATED);
        registrationRepository.save(reg);

        auditService.recordAuth(
                caller.auditActor(),
                "SYSTEM_ACTIVATED",
                "Activated API client '" + client.getName() + "' (prefix=" + client.getKeyPrefix()
                        + ", approvedGrants=" + approvedGrants.size() + ", sandbox=" + includeSandbox
                        + ", expiresAt=" + expiresAt + ")"
        );

        return new SystemDtos.IssuedApiKeyResponse(
                toApiClientSummary(client),
                generated.rawKey(),
                webhookSecret,
                "Store this API key securely now. It is shown only once and expires on " + expiresAt + ".",
                devOnboarding.setupUrl(),
                devOnboarding.emailSent(),
                devOnboarding.emailStatus()
        );
    }

    @Transactional(readOnly = true)
    public List<SystemDtos.ApiClientSummary> listApiClients(AccessCaller caller) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can list all API clients");
        }
        return apiClientRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toApiClientSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SystemDtos.ApiClientSummary> listMyDeveloperClients(AccessCaller caller) {
        if (!caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only developer portal accounts can access this endpoint");
        }
        return apiClientRepository.findByDeveloperUserIdOrderByCreatedAtDesc(caller.userId()).stream()
                .map(this::toApiClientSummary)
                .toList();
    }

    @Transactional
    public SystemDtos.IssuedApiKeyResponse rotateApiKey(
            UUID clientId,
            SystemDtos.RotateKeyRequest req,
            AccessCaller caller
    ) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can rotate arbitrary API keys");
        }
        ApiClient client = apiClientRepository.findById(clientId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "API client not found"));
        return performKeyRotation(client, req, caller);
    }

    @Transactional
    public SystemDtos.IssuedApiKeyResponse rotateMyDeveloperClientKey(
            UUID clientId,
            SystemDtos.RotateKeyRequest req,
            AccessCaller caller
    ) {
        if (!caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only developer portal accounts can rotate their own API keys");
        }
        ApiClient client = apiClientRepository.findById(clientId)
                .filter(c -> caller.userId().equals(c.getDeveloperUserId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "API client not found"));
        return performKeyRotation(client, req, caller);
    }

    @Transactional
    public SystemDtos.ApiClientSummary revokeApiClient(UUID clientId, AccessCaller caller) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can revoke arbitrary API clients");
        }
        ApiClient client = apiClientRepository.findById(clientId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "API client not found"));
        return performRevocation(client, caller);
    }

    @Transactional
    public SystemDtos.ApiClientSummary revokeMyDeveloperClient(UUID clientId, AccessCaller caller) {
        if (!caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only developer portal accounts can revoke their own API keys");
        }
        ApiClient client = apiClientRepository.findById(clientId)
                .filter(c -> caller.userId().equals(c.getDeveloperUserId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "API client not found"));
        return performRevocation(client, caller);
    }

    @Transactional(readOnly = true)
    public List<SystemDtos.DeveloperAccountSummary> listDeveloperAccounts(AccessCaller caller) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can list developer accounts");
        }
        List<User> devs = userRepository.findByRoleOrderByCreatedAtDesc(UserRole.DEVELOPER);
        List<ApiClient> allClients = apiClientRepository.findAll();
        Instant now = Instant.now();

        Map<UUID, List<ApiClient>> clientsByDev = allClients.stream()
                .filter(c -> c.getDeveloperUserId() != null)
                .collect(Collectors.groupingBy(ApiClient::getDeveloperUserId));

        return devs.stream()
                .map(dev -> {
                    List<ApiClient> owned = clientsByDev.getOrDefault(dev.getId(), List.of());
                    long activeCount = owned.stream().filter(c -> c.isUsableAt(now)).count();
                    return new SystemDtos.DeveloperAccountSummary(
                            dev.getId(),
                            dev.getName(),
                            dev.getEmail(),
                            dev.getOrganizationName(),
                            dev.getStatus(),
                            activeCount,
                            owned.size(),
                            dev.getCreatedAt()
                    );
                })
                .toList();
    }

    @Transactional
    public void deleteDeveloperAccount(UUID developerUserId, AccessCaller caller) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can delete developer accounts");
        }
        User dev = userRepository.findById(developerUserId)
                .filter(u -> u.getRole() == UserRole.DEVELOPER)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Developer account not found"));

        Instant now = Instant.now();

        // 1. Revoke ALL API clients owned by this developer and purge their grants immediately
        List<ApiClient> ownedClients = apiClientRepository.findByDeveloperUserIdOrderByCreatedAtDesc(dev.getId());
        for (ApiClient client : ownedClients) {
            client.setStatus(ApiClientStatus.REVOKED);
            client.setRevokedAt(now);
            client.setDeveloperUserId(null);
            accessGrantRepository.deleteByPrincipalTypeAndPrincipalId(PrincipalType.API_CLIENT, client.getId());
        }
        if (!ownedClients.isEmpty()) {
            apiClientRepository.saveAll(ownedClients);
        }

        // 2. Detach system registrations so audit history stays intact without FK violation
        List<SystemRegistration> devRegs = registrationRepository.findByDeveloperUserIdOrderByCreatedAtDesc(dev.getId());
        for (SystemRegistration reg : devRegs) {
            reg.setDeveloperUserId(null);
            if (dev.getId().equals(reg.getRequestedByUserId())) {
                reg.setRequestedByUserId(null);
            }
        }
        if (!devRegs.isEmpty()) {
            registrationRepository.saveAll(devRegs);
        }

        List<SystemRegistration> reqRegs = registrationRepository.findByRequestedByUserId(dev.getId());
        for (SystemRegistration reg : reqRegs) {
            reg.setRequestedByUserId(null);
        }
        if (!reqRegs.isEmpty()) {
            registrationRepository.saveAll(reqRegs);
        }

        // 3. Revoke active sessions and delete the developer user account permanently
        authService.revokeAllRefreshTokensForUser(dev.getId(), now);
        String email = dev.getEmail();
        String org = dev.getOrganizationName();
        userRepository.delete(dev);

        auditService.recordAuth(
                caller.auditActor(),
                "DEVELOPER_ACCOUNT_DELETED",
                "Deleted developer account " + email + " (" + org + ") and revoked " + ownedClients.size() + " API client(s)"
        );
    }

    private SystemDtos.IssuedApiKeyResponse performKeyRotation(
            ApiClient client,
            SystemDtos.RotateKeyRequest req,
            AccessCaller caller
    ) {
        if (client.getStatus() == ApiClientStatus.REVOKED) {
            throw new ApiException(HttpStatus.CONFLICT, "Cannot rotate key for a revoked API client");
        }

        int expiresInDays = (req != null && req.expiresInDays() != null) ? req.expiresInDays() : DEFAULT_KEY_EXPIRY_DAYS;
        Instant now = Instant.now();
        Instant newExpiry = now.plus(expiresInDays, ChronoUnit.DAYS);

        GeneratedKey generated = generateApiKey();
        client.setKeyPrefix(generated.prefix());
        client.setKeyHash(generated.hash());
        client.setExpiresAt(newExpiry);
        String webhookSecret = null;
        if (client.getWebhookUrl() != null && !client.getWebhookUrl().isBlank()) {
            webhookSecret = webhookSecretCrypto.generate();
            client.setWebhookSecretEncrypted(webhookSecretCrypto.encrypt(webhookSecret));
        }
        apiClientRepository.save(client);

        auditService.recordAuth(
                caller.auditActor(),
                "API_KEY_ROTATED",
                "Rotated API key for '" + client.getName() + "' (newPrefix=" + client.getKeyPrefix()
                        + ", expiresAt=" + newExpiry + ")"
        );

        return new SystemDtos.IssuedApiKeyResponse(
                toApiClientSummary(client),
                generated.rawKey(),
                webhookSecret,
                "Previous API key was invalidated immediately. Store this new key securely — it is shown only once.",
                null,
                null,
                null
        );
    }

    private SystemDtos.ApiClientSummary performRevocation(ApiClient client, AccessCaller caller) {
        if (client.getStatus() != ApiClientStatus.REVOKED) {
            client.setStatus(ApiClientStatus.REVOKED);
            client.setRevokedAt(Instant.now());
            apiClientRepository.save(client);
            auditService.recordAuth(
                    caller.auditActor(),
                    "API_KEY_REVOKED",
                    "Revoked API client '" + client.getName() + "' (prefix=" + client.getKeyPrefix() + ")"
            );
        }
        return toApiClientSummary(client);
    }

    private DeveloperOnboardingResult provisionDeveloperPortalAccountIfNeeded(SystemRegistration reg, Instant now) {
        User devUser = null;
        if (reg.getDeveloperUserId() != null) {
            devUser = userRepository.findById(reg.getDeveloperUserId()).orElse(null);
        }
        if (devUser == null) {
            Optional<User> byEmail = userRepository.findByEmailIgnoreCase(reg.getResponsiblePersonEmail());
            if (byEmail.isPresent()) {
                if (byEmail.get().getRole() == UserRole.DEVELOPER) {
                    devUser = byEmail.get();
                } else {
                    // Internal staff member owns this system; do not create a duplicate developer account
                    return new DeveloperOnboardingResult(null, null, null, null);
                }
            } else {
                // External developer email: auto-create a Developer Portal account so they can manage & rotate keys
                devUser = new User(
                        UUID.randomUUID(),
                        reg.getResponsiblePersonName(),
                        AuthService.normalizeEmail(reg.getResponsiblePersonEmail()),
                        null,
                        "External Developer",
                        UserPosition.DEVELOPER,
                        null,
                        UserRole.DEVELOPER,
                        UserStatus.INVITED,
                        now
                );
                devUser.setOrganizationName(reg.getSystemName());
                userRepository.save(devUser);
            }
            reg.setDeveloperUserId(devUser.getId());
        }

        // If developer already has an ACTIVE portal account with password, no new setup link is needed
        if (devUser.getStatus() == UserStatus.ACTIVE && devUser.getPasswordHash() != null) {
            return new DeveloperOnboardingResult(devUser.getId(), null, null, null);
        }

        devUser.setStatus(UserStatus.INVITED);
        userRepository.save(devUser);

        // Invalidate any prior unused tokens and issue a fresh one-time setup link
        List<AccountToken> unused = accountTokenRepository.findByUserIdAndUsedAtIsNull(devUser.getId());
        for (AccountToken old : unused) {
            old.setUsedAt(now);
        }
        if (!unused.isEmpty()) {
            accountTokenRepository.saveAll(unused);
        }

        String rawToken = TokenCrypto.generateOpaqueToken();
        Instant tokenExpiry = now.plus(tokenExpirationHours, ChronoUnit.HOURS);
        accountTokenRepository.save(new AccountToken(
                UUID.randomUUID(),
                devUser.getId(),
                AccountTokenType.SETUP,
                TokenCrypto.sha256Hex(rawToken),
                tokenExpiry
        ));

        String setupUrl = frontendBaseUrl + "/set-password?token=" + rawToken;
        EmailSendResult emailResult = sendDeveloperOnboardingEmail(devUser, reg.getSystemName(), setupUrl);
        String emailStatus = emailResult.sent()
                ? "Developer Portal setup link emailed to " + devUser.getEmail()
                : (emailResult.failureReason() != null ? emailResult.failureReason() : "Share setup link manually");

        return new DeveloperOnboardingResult(devUser.getId(), setupUrl, emailResult.sent(), emailStatus);
    }

    private EmailSendResult sendDeveloperOnboardingEmail(User devUser, String systemName, String setupUrl) {
        String safeName = HtmlUtils.htmlEscape(devUser.getName());
        String safeSys = HtmlUtils.htmlEscape(systemName);
        String safeUrl = HtmlUtils.htmlEscape(setupUrl);

        String html = """
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #222222; max-width: 560px; margin: 0 auto; padding: 24px;">
                  <p style="font-size: 14px; font-weight: 600; color: #0f172a; margin: 0 0 16px;">SDSS Developer Portal</p>
                  <h1 style="font-size: 20px; font-weight: 600; margin: 0 0 12px;">Hello %s,</h1>
                  <p style="font-size: 15px; line-height: 1.5; color: #3f3f3f; margin: 0 0 24px;">Your system <strong>%s</strong> has been approved and activated on the Secure Document Submission System. Use the one-time link below to set your password and sign in to your Developer Portal to manage and rotate API keys or register additional systems.</p>
                  <p style="margin: 0 0 24px;">
                    <a href="%s" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; font-size: 15px; font-weight: 500; padding: 12px 24px; border-radius: 8px;">Set Developer Portal Password</a>
                  </p>
                  <p style="font-size: 13px; color: #6a6a6a; margin: 0 0 8px;">This link expires in %d hours and can only be used once:</p>
                  <p style="font-size: 12px; word-break: break-all; color: #222222; margin: 0;">%s</p>
                </div>
                """.formatted(safeName, safeSys, safeUrl, tokenExpirationHours, safeUrl);

        String text = "Hello " + devUser.getName() + ",\n\n"
                + "Your system '" + systemName + "' has been activated on SDSS.\n"
                + "Set your Developer Portal password here (expires in " + tokenExpirationHours + " hours): " + setupUrl;

        return emailSender.send(devUser.getEmail(), "Your SDSS Developer Portal account is ready", html, text);
    }

    private boolean canFileInternalRegistration(AccessCaller caller) {
        if (!caller.isUser()) {
            return false;
        }
        if (caller.isSystemAdmin() || caller.isDeveloper()) {
            return true;
        }
        return userRepository.findById(caller.userId())
                .map(u -> u.getPosition() == UserPosition.HEAD)
                .orElse(false);
    }

    private List<SystemRegistrationGrant> persistRequestedGrants(
            UUID registrationId,
            List<SystemDtos.RequestedGrantInput> requested
    ) {
        Set<String> seenPairs = new LinkedHashSet<>();
        List<SystemRegistrationGrant> grantRows = new ArrayList<>();
        for (SystemDtos.RequestedGrantInput input : requested) {
            DocumentCollection collection = collectionRepository.findByCodeIgnoreCase(input.collectionCode().trim())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown collection: " + input.collectionCode()));
            String dedupKey = collection.getId() + ":" + input.permission().name();
            if (seenPairs.add(dedupKey)) {
                grantRows.add(new SystemRegistrationGrant(
                        UUID.randomUUID(),
                        registrationId,
                        collection.getId(),
                        input.permission()
                ));
            }
        }
        if (!grantRows.isEmpty()) {
            registrationGrantRepository.saveAll(grantRows);
        }
        return grantRows;
    }

    private void grantIfMissing(
            UUID apiClientId,
            UUID collectionId,
            AccessPermission permission,
            UUID grantedByUserId,
            String reason,
            Instant now
    ) {
        if (accessGrantRepository.findByPrincipalTypeAndPrincipalIdAndCollectionIdAndPermission(
                PrincipalType.API_CLIENT, apiClientId, collectionId, permission).isEmpty()) {
            accessGrantRepository.save(new AccessGrant(
                    UUID.randomUUID(),
                    PrincipalType.API_CLIENT,
                    apiClientId,
                    collectionId,
                    permission,
                    null,
                    grantedByUserId,
                    reason,
                    now
            ));
        }
    }

    private void recomputeRegistrationStatus(SystemRegistration reg, List<SystemRegistrationGrant> grants) {
        if (grants.isEmpty()) {
            reg.setStatus(SystemRegistrationStatus.APPROVED);
            return;
        }
        long pending = grants.stream().filter(g -> g.getDecision() == GrantDecisionStatus.PENDING).count();
        long approved = grants.stream().filter(g -> g.getDecision() == GrantDecisionStatus.APPROVED).count();
        long rejected = grants.stream().filter(g -> g.getDecision() == GrantDecisionStatus.REJECTED).count();

        if (pending > 0) {
            reg.setStatus(approved > 0
                    ? SystemRegistrationStatus.PARTIALLY_APPROVED
                    : SystemRegistrationStatus.PENDING_APPROVAL);
        } else if (approved == grants.size()) {
            reg.setStatus(SystemRegistrationStatus.APPROVED);
        } else if (rejected == grants.size()) {
            reg.setStatus(SystemRegistrationStatus.REJECTED);
        } else {
            reg.setStatus(SystemRegistrationStatus.PARTIALLY_APPROVED);
        }
    }

    private SystemDtos.RegistrationSummary toRegistrationSummary(
            SystemRegistration reg,
            List<SystemRegistrationGrant> grantRows,
            AccessCaller caller
    ) {
        Department dept = departmentRepository.findById(reg.getOwningDepartmentId()).orElse(null);
        User requester = reg.getRequestedByUserId() != null
                ? userRepository.findById(reg.getRequestedByUserId()).orElse(null)
                : null;

        Map<UUID, DocumentCollection> collections = collectionRepository.findAll().stream()
                .collect(Collectors.toMap(DocumentCollection::getId, c -> c));
        Set<UUID> deciderIds = grantRows.stream()
                .map(SystemRegistrationGrant::getDecidedByUserId)
                .filter(id -> id != null)
                .collect(Collectors.toSet());
        Map<UUID, String> deciderNames = new HashMap<>();
        if (!deciderIds.isEmpty()) {
            for (User u : userRepository.findAllById(deciderIds)) {
                deciderNames.put(u.getId(), u.getName());
            }
        }

        List<SystemDtos.RegistrationGrantSummary> grantSummaries = grantRows.stream()
                .map(g -> {
                    DocumentCollection col = collections.get(g.getCollectionId());
                    boolean canDecide = reg.getStatus() != SystemRegistrationStatus.ACTIVATED
                            && !caller.isDeveloper()
                            && accessPolicy.canApproveCollection(caller, g.getCollectionId());
                    return new SystemDtos.RegistrationGrantSummary(
                            g.getId(),
                            g.getCollectionId(),
                            col != null ? col.getCode() : "UNKNOWN",
                            col != null ? col.getName() : "Unknown Collection",
                            g.getPermission(),
                            g.getDecision(),
                            g.getDecidedByUserId(),
                            g.getDecidedByUserId() != null ? deciderNames.get(g.getDecidedByUserId()) : null,
                            g.getDecisionNote(),
                            g.getDecidedAt(),
                            canDecide
                    );
                })
                .toList();

        boolean callerCanActivate = caller.isSystemAdmin()
                && reg.getStatus() != SystemRegistrationStatus.ACTIVATED
                && reg.getStatus() != SystemRegistrationStatus.REJECTED;

        return new SystemDtos.RegistrationSummary(
                reg.getId(),
                reg.getSystemName(),
                reg.getOwningDepartmentId(),
                dept != null ? dept.getCode() : null,
                dept != null ? dept.getName() : null,
                reg.getResponsiblePersonName(),
                reg.getResponsiblePersonEmail(),
                reg.getPurpose(),
                reg.getWebhookUrl(),
                reg.getRequestedByUserId(),
                reg.getDeveloperUserId(),
                requester != null ? requester.getName() : reg.getResponsiblePersonName(),
                reg.getStatus(),
                grantSummaries,
                callerCanActivate,
                reg.getCreatedAt(),
                reg.getUpdatedAt()
        );
    }

    private SystemDtos.ApiClientSummary toApiClientSummary(ApiClient client) {
        Department dept = departmentRepository.findById(client.getOwningDepartmentId()).orElse(null);
        Map<UUID, DocumentCollection> collections = collectionRepository.findAll().stream()
                .collect(Collectors.toMap(DocumentCollection::getId, c -> c));
        Instant now = Instant.now();

        List<SystemDtos.ClientGrantSummary> grants = accessGrantRepository
                .findByPrincipalTypeAndPrincipalId(PrincipalType.API_CLIENT, client.getId())
                .stream()
                .filter(g -> g.isActiveAt(now))
                .map(g -> {
                    DocumentCollection col = collections.get(g.getCollectionId());
                    return new SystemDtos.ClientGrantSummary(
                            g.getId(),
                            g.getCollectionId(),
                            col != null ? col.getCode() : "UNKNOWN",
                            col != null ? col.getName() : "Unknown Collection",
                            col != null && col.isSandbox(),
                            g.getPermission(),
                            g.getExpiresAt()
                    );
                })
                .toList();

        return new SystemDtos.ApiClientSummary(
                client.getId(),
                client.getRegistrationId(),
                client.getDeveloperUserId(),
                client.getName(),
                client.getOwningDepartmentId(),
                dept != null ? dept.getCode() : null,
                dept != null ? dept.getName() : null,
                client.getResponsiblePersonName(),
                client.getResponsiblePersonEmail(),
                client.getPurpose(),
                client.getWebhookUrl(),
                client.getKeyPrefix(),
                client.getStatus(),
                client.getExpiresAt(),
                client.getExpiresAt() != null && !client.getExpiresAt().isAfter(now),
                client.getLastUsedAt(),
                client.getCreatedAt(),
                client.getRevokedAt(),
                grants
        );
    }

    private GeneratedKey generateApiKey() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        String hex = HexFormat.of().formatHex(bytes);
        String rawKey = "sdss_live_" + hex;
        String prefix = rawKey.substring(0, 18);
        String hash = TokenCrypto.sha256Hex(rawKey);
        return new GeneratedKey(rawKey, prefix, hash);
    }

    private record GeneratedKey(String rawKey, String prefix, String hash) {
    }

    private record DeveloperOnboardingResult(
            UUID developerUserId,
            String setupUrl,
            Boolean emailSent,
            String emailStatus
    ) {
    }
}
