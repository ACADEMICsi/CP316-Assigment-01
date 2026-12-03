package com.sdss.user;

import com.sdss.common.error.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.util.List;

@Component
public class OriginValidator {

    private final List<String> allowedOrigins;

    public OriginValidator(@Value("${sdss.cors.allowed-origins:http://localhost:5173}") List<String> allowedOrigins) {
        this.allowedOrigins = allowedOrigins;
    }

    public void validateCookieRequestOrigin(HttpServletRequest request) {
        String origin = request.getHeader("Origin");
        if (origin != null && !origin.isBlank()) {
            if (!allowedOrigins.contains(origin.trim())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Request origin is not allowed");
            }
            return;
        }

        String referer = request.getHeader("Referer");
        if (referer != null && !referer.isBlank()) {
            String refererOrigin = extractOrigin(referer);
            if (refererOrigin == null || !allowedOrigins.contains(refererOrigin)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Request referer is not allowed");
            }
        }
    }

    private String extractOrigin(String url) {
        try {
            URI uri = URI.create(url);
            if (uri.getScheme() == null || uri.getHost() == null) {
                return null;
            }
            return uri.getPort() == -1
                    ? uri.getScheme() + "://" + uri.getHost()
                    : uri.getScheme() + "://" + uri.getHost() + ":" + uri.getPort();
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
