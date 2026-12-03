package com.sdss.user;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sdss.audit.AuditLogRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthIntegrationTest {

    private static final String ADMIN_EMAIL = "admin@sdss.test";
    private static final String ADMIN_PASSWORD = "initial admin passphrase for tests";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AccountTokenRepository accountTokenRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @BeforeEach
    void resetLimiter() {
        authRateLimiter.resetAll();
    }

    @Test
    void seededAdminCanLogInRefreshLogoutAndListSeededDepartments() throws Exception {
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", ADMIN_EMAIL,
                                "password", ADMIN_PASSWORD
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andExpect(jsonPath("$.user.departmentCode").value("ADMINISTRATION"))
                .andExpect(jsonPath("$.user.position").value("SYSTEM_ADMIN"))
                .andReturn();

        String adminToken = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("accessToken").asText();
        Cookie refreshCookie = loginResult.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);
        assertThat(refreshCookie).isNotNull();
        assertThat(refreshCookie.isHttpOnly()).isTrue();

        // Seeded construction company departments exist
        mockMvc.perform(get("/api/v1/departments")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(7));

        // Cross-origin refresh is rejected
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("Origin", "https://evil.example")
                        .cookie(refreshCookie))
                .andExpect(status().isForbidden());

        // Valid origin refresh rotates cookie
        MvcResult refreshResult = mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("Origin", "http://localhost:5173")
                        .cookie(refreshCookie))
                .andExpect(status().isOk())
                .andReturn();

        Cookie rotatedCookie = refreshResult.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);
        assertThat(rotatedCookie).isNotNull();
        assertThat(rotatedCookie.getValue()).isNotEqualTo(refreshCookie.getValue());

        // Logout revokes the rotated refresh token
        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Origin", "http://localhost:5173")
                        .cookie(rotatedCookie))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("Origin", "http://localhost:5173")
                        .cookie(rotatedCookie))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void hrAndAdminCanOnboardPeopleNonHrStaffGets403AndDisableRevokesAccess() throws Exception {
        String adminToken = loginAsAdmin();

        // 1. Admin onboards an HR Manager
        String hrEmail = "hr.lead+" + UUID.randomUUID() + "@buildco.test";
        MvcResult hrInvite = mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Neema Hassan",
                                "email", hrEmail,
                                "departmentCode", "HR",
                                "position", "HEAD"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.departmentCode").value("HR"))
                .andExpect(jsonPath("$.user.position").value("HEAD"))
                .andExpect(jsonPath("$.user.status").value("INVITED"))
                .andReturn();

        // INVITED user cannot log in before setting password
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", hrEmail,
                                "password", "any valid passphrase here"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        String hrSetupToken = extractToken(hrInvite);
        String hrPass = "cedar brick blueprint room";
        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", hrSetupToken,
                                "password", hrPass,
                                "confirmPassword", hrPass
                        ))))
                .andExpect(status().isOk());

        // Setup link is single-use
        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", hrSetupToken,
                                "password", "another blueprint ledger room",
                                "confirmPassword", "another blueprint ledger room"
                        ))))
                .andExpect(status().isBadRequest());

        // 2. HR Manager logs in and onboards a Sales and Procurement officer
        String hrToken = loginAndGetAccessToken(hrEmail, hrPass);
        String officerEmail = "proc.officer+" + UUID.randomUUID() + "@buildco.test";
        MvcResult officerInvite = mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Juma Rashid",
                                "email", officerEmail,
                                "departmentCode", "SALES_PROCUREMENT",
                                "position", "OFFICER"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.department").value("Sales and Procurement"))
                .andReturn();

        // HR cannot create an ADMIN account
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Unauthorized Admin",
                                "email", "bad.admin+" + UUID.randomUUID() + "@buildco.test",
                                "departmentCode", "ADMINISTRATION",
                                "position", "SYSTEM_ADMIN",
                                "role", "ADMIN"
                        ))))
                .andExpect(status().isForbidden());

        // Officer sets password (also test BCrypt 72-byte check first)
        String officerSetupToken = extractToken(officerInvite);
        String tooLong = "a".repeat(73);
        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", officerSetupToken,
                                "password", tooLong,
                                "confirmPassword", tooLong
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Password must be 72 bytes or fewer"));

        String officerPass = "steel beam site invoice room";
        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", officerSetupToken,
                                "password", officerPass,
                                "confirmPassword", officerPass
                        ))))
                .andExpect(status().isOk());

        // 3. Non-HR Staff officer logs in and gets 403 on /api/v1/users
        MvcResult officerLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", officerEmail,
                                "password", officerPass
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String officerToken = objectMapper.readTree(officerLogin.getResponse().getContentAsString())
                .get("accessToken").asText();
        Cookie officerRefresh = officerLogin.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);

        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", "Bearer " + officerToken))
                .andExpect(status().isForbidden());

        // 4. HR moves officer to Finance and then disables them
        UUID officerId = UUID.fromString(objectMapper.readTree(officerInvite.getResponse().getContentAsString())
                .get("user").get("id").asText());
        mockMvc.perform(patch("/api/v1/users/" + officerId)
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "departmentCode", "FINANCE",
                                "position", "HEAD"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.departmentCode").value("FINANCE"))
                .andExpect(jsonPath("$.position").value("HEAD"));

        mockMvc.perform(patch("/api/v1/users/" + officerId)
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "DISABLED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISABLED"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", officerEmail,
                                "password", officerPass
                        ))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("Origin", "http://localhost:5173")
                        .cookie(officerRefresh))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void expiredSetupTokenFails() throws Exception {
        String adminToken = loginAsAdmin();
        String invitedEmail = "expired+" + UUID.randomUUID() + "@buildco.test";

        MvcResult inviteRes = mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Nadia Juma",
                                "email", invitedEmail,
                                "departmentCode", "FINANCE",
                                "position", "OFFICER"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode json = objectMapper.readTree(inviteRes.getResponse().getContentAsString());
        UUID userId = UUID.fromString(json.get("user").get("id").asText());
        String rawExpiredToken = "expired-raw-token-" + UUID.randomUUID();
        accountTokenRepository.save(new AccountToken(
                UUID.randomUUID(),
                userId,
                AccountTokenType.SETUP,
                TokenCrypto.sha256Hex(rawExpiredToken),
                Instant.now().minus(1, ChronoUnit.HOURS)
        ));

        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", rawExpiredToken,
                                "password", "silver harbor quiet ledger",
                                "confirmPassword", "silver harbor quiet ledger"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This link is invalid or has expired"));
    }

    @Test
    void fiveFailedLoginsTriggerTemporaryLockout() throws Exception {
        String targetEmail = "lockout+" + UUID.randomUUID() + "@buildco.test";
        String body = objectMapper.writeValueAsString(Map.of(
                "email", targetEmail,
                "password", "wrong passphrase attempt"
        ));

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isUnauthorized());
        }

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void forgotPasswordIsAntiEnumerationAndCreatesResetTokenOnlyForActiveUsers() throws Exception {
        String unknownEmail = "nobody+" + UUID.randomUUID() + "@buildco.test";
        MvcResult unknownRes = mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", unknownEmail))))
                .andExpect(status().isAccepted())
                .andReturn();

        MvcResult activeRes = mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", ADMIN_EMAIL))))
                .andExpect(status().isAccepted())
                .andReturn();

        assertThat(activeRes.getResponse().getContentAsString())
                .isEqualTo(unknownRes.getResponse().getContentAsString());

        User admin = userRepository.findByEmailIgnoreCase(ADMIN_EMAIL).orElseThrow();
        var unusedTokens = accountTokenRepository.findByUserIdAndUsedAtIsNull(admin.getId());
        assertThat(unusedTokens).hasSize(1);
        assertThat(unusedTokens.get(0).getType()).isEqualTo(AccountTokenType.RESET);
        assertThat(auditLogRepository.findTop100ByOrderByCreatedAtDesc())
                .extracting("action")
                .contains("PASSWORD_RESET_REQUESTED");
    }

    private String loginAsAdmin() throws Exception {
        return loginAndGetAccessToken(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    private String loginAndGetAccessToken(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", password
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("accessToken").asText();
    }

    private String extractToken(MvcResult res) throws Exception {
        String url = objectMapper.readTree(res.getResponse().getContentAsString())
                .get("actionUrl").asText();
        return url.substring(url.indexOf("token=") + 6);
    }
}
