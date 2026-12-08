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

            @NotBlank(message = "Work email is required")
            @Email(message = "Enter a valid email address")
            @Size(max = 255, message = "Email must be 255 characters or fewer")
            String email,

            @NotBlank(message = "Department is required")
            @Size(max = 40, message = "Department code is invalid")
            String departmentCode,

            @NotNull(message = "Position is required")
            UserPosition position,

            UserRole role
    ) {
    }

    public record UpdateUserRequest(
            @Size(max = 120, message = "Name must be 120 characters or fewer")
            String name,

            @Size(max = 40, message = "Department code is invalid")
            String departmentCode,

            UserPosition position,

            UserRole role,

            UserStatus status
    ) {
    }

    public record DepartmentSummary(
            UUID id,
            String code,
            String name
    ) {
        public static DepartmentSummary from(Department department) {
            return new DepartmentSummary(department.getId(), department.getCode(), department.getName());
        }
    }

    public record UserSummary(
            UUID id,
            String name,
            String email,
            String departmentCode,
            String department,
            String organizationName,
            UserPosition position,
            UserRole role,
            UserStatus status,
            Instant createdAt
    ) {
        public static UserSummary from(User user, String departmentCode) {
            return new UserSummary(
                    user.getId(),
                    user.getName(),
                    user.getEmail(),
                    departmentCode,
                    user.getDepartment(),
                    user.getOrganizationName(),
                    user.getPosition(),
                    user.getRole(),
                    user.getStatus(),
                    user.getCreatedAt()
            );
        }
    }

    public record ColleagueSummary(
            UUID id,
            String name,
            String email,
            String departmentCode,
            String department,
            UserPosition position
    ) {
        public static ColleagueSummary from(User user, String departmentCode) {
            return new ColleagueSummary(
                    user.getId(),
                    user.getName(),
                    user.getEmail(),
                    departmentCode,
                    user.getDepartment(),
                    user.getPosition()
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
