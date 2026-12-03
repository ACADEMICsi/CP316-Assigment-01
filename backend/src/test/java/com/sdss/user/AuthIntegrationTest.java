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
    private UserRepository userRepository;

    @Autowired
    private AccountTokenRepository accountTokenRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @BeforeEach
    void resetLimiter() {
        authRateLimiter.resetAll();
    }

    @Test
    void seededAdminCanLogInAndRefreshAndLogoutRevokesRefreshToken() throws Exception {
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", ADMIN_EMAIL,
                                "password", ADMIN_PASSWORD
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andReturn();

        Cookie refreshCookie = loginResult.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);
        assertThat(refreshCookie).isNotNull();
        assertThat(refreshCookie.isHttpOnly()).isTrue();

        // Cross-origin refresh is rejected
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("Origin", "https://evil.example")
                        .cookie(refreshCookie))
                .andExpect(status().isForbidden());

        // Valid origin refresh rotates cookie and issues new access token
        MvcResult refreshResult = mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("Origin", "http://localhost:5173")
                        .cookie(refreshCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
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

        assertThat(auditLogRepository.findTop100ByOrderByCreatedAtDesc())
                .extracting("action")
                .contains("LOGIN_SUCCESS", "LOGOUT");
    }

    @Test
    void pendingRejectedAndDisabledUsersCannotLogInAndStaffGets403OnAdminApis() throws Exception {
        String adminToken = loginAsAdmin();
        String staffEmail = "amara.kone+" + UUID.randomUUID() + "@org.test";

        // 1. Submit access request (public)
        MvcResult firstReq = mockMvc.perform(post("/api/v1/auth/access-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Amara Kone",
                                "email", staffEmail,
                                "department", "Operations",
                                "reason", "Need to upload monthly vendor compliance PDFs."
                        ))))
                .andExpect(status().isAccepted())
                .andReturn();

        // Duplicate request returns identical response body
        MvcResult dupReq = mockMvc.perform(post("/api/v1/auth/access-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Amara Kone",
                                "email", staffEmail,
                                "department", "Operations",
                                "reason", "Submitting a duplicate request for the same email."
                        ))))
                .andExpect(status().isAccepted())
                .andReturn();
        assertThat(dupReq.getResponse().getContentAsString())
                .isEqualTo(firstReq.getResponse().getContentAsString());

        // PENDING user cannot log in
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", staffEmail,
                                "password", "any valid passphrase here"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        User pendingUser = userRepository.findByEmailIgnoreCase(staffEmail).orElseThrow();
        assertThat(pendingUser.getRole()).isEqualTo(UserRole.STAFF);
        assertThat(pendingUser.getStatus()).isEqualTo(UserStatus.PENDING);

        // 2. Admin approves request -> one-time setup link
        MvcResult approveRes = mockMvc.perform(post("/api/v1/access-requests/" + pendingUser.getId() + "/approve")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actionUrl").isNotEmpty())
                .andReturn();

        String setupUrl = objectMapper.readTree(approveRes.getResponse().getContentAsString())
                .get("actionUrl").asText();
        String rawToken = setupUrl.substring(setupUrl.indexOf("token=") + 6);

        // Short password (<15 chars) rejected
        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", rawToken,
                                "password", "short123",
                                "confirmPassword", "short123"
                        ))))
                .andExpect(status().isBadRequest());

        // >72 bytes rejected clearly for BCrypt limit
        String tooLong = "a".repeat(73);
        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", rawToken,
                                "password", tooLong,
                                "confirmPassword", tooLong
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Password must be 72 bytes or fewer"));

        // Valid passphrase with spaces succeeds once
        String staffPass = "clear cedar ledger room";
        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", rawToken,
                                "password", staffPass,
                                "confirmPassword", staffPass
                        ))))
                .andExpect(status().isOk());

        // Reusing the same setup link fails
        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", rawToken,
                                "password", "another clear ledger room",
                                "confirmPassword", "another clear ledger room"
                        ))))
                .andExpect(status().isBadRequest());

        // 3. Active STAFF logs in and receives 403 on admin APIs
        MvcResult staffLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", staffEmail,
                                "password", staffPass
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String staffToken = objectMapper.readTree(staffLogin.getResponse().getContentAsString())
                .get("accessToken").asText();
        Cookie staffRefresh = staffLogin.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);

        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/access-requests")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        // 4. Admin disables staff user -> login fails and refresh token is revoked
        mockMvc.perform(patch("/api/v1/users/" + pendingUser.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "DISABLED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISABLED"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", staffEmail,
                                "password", staffPass
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("Origin", "http://localhost:5173")
                        .cookie(staffRefresh))
                .andExpect(status().isUnauthorized());

        // 5. Rejected user cannot log in
        String rejectedEmail = "rejected+" + UUID.randomUUID() + "@org.test";
        mockMvc.perform(post("/api/v1/auth/access-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Tariq Mussa",
                                "email", rejectedEmail,
                                "department", "External",
                                "reason", "Requesting document repository access."
                        ))))
                .andExpect(status().isAccepted());
        User rejectedUser = userRepository.findByEmailIgnoreCase(rejectedEmail).orElseThrow();
        mockMvc.perform(post("/api/v1/access-requests/" + rejectedUser.getId() + "/reject")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", rejectedEmail,
                                "password", "any valid passphrase here"
                        ))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void expiredSetupTokenFails() throws Exception {
        String adminToken = loginAsAdmin();
        String invitedEmail = "expired+" + UUID.randomUUID() + "@org.test";

        MvcResult inviteRes = mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Nadia Juma",
                                "email", invitedEmail,
                                "department", "Finance",
                                "role", "STAFF"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode json = objectMapper.readTree(inviteRes.getResponse().getContentAsString());
        UUID userId = UUID.fromString(json.get("user").get("id").asText());
        String rawExpiredToken = "expired-raw-token-" + UUID.randomUUID();
        AccountToken expired = new AccountToken(
                UUID.randomUUID(),
                userId,
                AccountTokenType.SETUP,
                TokenCrypto.sha256Hex(rawExpiredToken),
                Instant.now().minus(1, ChronoUnit.HOURS)
        );
        accountTokenRepository.save(expired);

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
        String targetEmail = "lockout+" + UUID.randomUUID() + "@org.test";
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
        String unknownEmail = "nobody+" + UUID.randomUUID() + "@org.test";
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
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", ADMIN_EMAIL,
                                "password", ADMIN_PASSWORD
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("accessToken").asText();
    }
}
