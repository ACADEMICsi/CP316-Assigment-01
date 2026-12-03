package com.sdss.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            String email,

            @NotBlank(message = "Password is required")
            String password
    ) {
    }

    public record AccessRequestSubmission(
            @NotBlank(message = "Full name is required")
            @Size(max = 120, message = "Name must be 120 characters or fewer")
            String name,

            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            @Size(max = 255, message = "Email must be 255 characters or fewer")
            String email,

            @NotBlank(message = "Department is required")
            @Size(max = 120, message = "Department must be 120 characters or fewer")
            String department,

            @NotBlank(message = "Reason for access is required")
            @Size(min = 10, max = 1000, message = "Provide a brief reason between 10 and 1000 characters")
            String reason
    ) {
    }

    public record SetupPasswordRequest(
            @NotBlank(message = "Setup token is required")
            String token,

            @NotBlank(message = "Password is required")
            String password,

            @NotBlank(message = "Please confirm your password")
            String confirmPassword
    ) {
    }

    public record ForgotPasswordRequest(
            @NotBlank(message = "Work email is required")
            @Email(message = "Enter a valid email address")
            String email
    ) {
    }

    public record InviteUserRequest(
            @NotBlank(message = "Full name is required")
            @Size(max = 120, message = "Name must be 120 characters or fewer")
            String name,

            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            @Size(max = 255, message = "Email must be 255 characters or fewer")
            String email,

            @Size(max = 120, message = "Department must be 120 characters or fewer")
            String department,

            @NotNull(message = "Role is required")
            UserRole role
    ) {
    }

    public record UpdateUserRequest(
            @Size(max = 120, message = "Name must be 120 characters or fewer")
            String name,

            @Size(max = 120, message = "Department must be 120 characters or fewer")
            String department,

            UserRole role,

            UserStatus status
    ) {
    }

    public record UserSummary(
            UUID id,
            String name,
            String email,
            String department,
            UserRole role,
            UserStatus status,
            String requestReason,
            Instant createdAt
    ) {
        public static UserSummary from(User user) {
            return new UserSummary(
                    user.getId(),
                    user.getName(),
                    user.getEmail(),
                    user.getDepartment(),
                    user.getRole(),
                    user.getStatus(),
                    user.getRequestReason(),
                    user.getCreatedAt()
            );
        }
    }

    public record AuthResponse(
            String accessToken,
            long expiresInSeconds,
            UserSummary user
    ) {
    }

    public record MessageResponse(String message) {
    }

    public record ActionLinkResponse(
            UserSummary user,
            String actionUrl,
            Instant expiresAt,
            boolean emailSent,
            String emailStatusMessage
    ) {
    }
}
