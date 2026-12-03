package com.sdss.user;

import com.sdss.common.error.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;

@Component
public class PasswordPolicyValidator {

    public static final int MIN_LENGTH = 15;
    public static final int MAX_BCRYPT_BYTES = 72;

    private static final Set<String> COMMON_PASSWORDS = Set.of(
            "password1234567",
            "password12345678",
            "123456789012345",
            "1234567890123456",
            "qwertyuiopasdfg",
            "qwertyuiop12345",
            "letmein12345678",
            "welcome12345678",
            "administrator12",
            "administrator123",
            "correcthorsebatterystaple",
            "correct horse battery staple",
            "this is my password",
            "change me please",
            "password password",
            "aaaaaaaaaaaaaaaa",
            "000000000000000",
            "111111111111111"
    );

    public void validate(String password, String email) {
        if (password == null || password.length() < MIN_LENGTH) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Password must be at least 15 characters long"
            );
        }

        int utf8Bytes = password.getBytes(StandardCharsets.UTF_8).length;
        if (utf8Bytes > MAX_BCRYPT_BYTES) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Password must be 72 bytes or fewer"
            );
        }

        if (password.isBlank()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Password cannot contain only spaces"
            );
        }

        String normalized = password.trim().toLowerCase(Locale.ROOT);
        if (COMMON_PASSWORDS.contains(normalized)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "This password is too common. Choose a less predictable passphrase"
            );
        }

        if (email != null && !email.isBlank()) {
            String lowerEmail = email.trim().toLowerCase(Locale.ROOT);
            if (normalized.equals(lowerEmail)) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Password cannot be the same as your email address"
                );
            }
        }
    }
}
