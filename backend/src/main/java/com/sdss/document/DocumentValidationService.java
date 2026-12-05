package com.sdss.document;

import com.sdss.common.error.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class DocumentValidationService {

    private static final Map<String, Set<String>> ALLOWED_TYPES = Map.of(
            "pdf", Set.of("application/pdf", "application/octet-stream"),
            "docx", Set.of(
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "application/zip",
                    "application/octet-stream"
            ),
            "txt", Set.of("text/plain", "application/octet-stream"),
            "png", Set.of("image/png", "application/octet-stream"),
            "jpg", Set.of("image/jpeg", "image/jpg", "application/octet-stream"),
            "jpeg", Set.of("image/jpeg", "image/jpg", "application/octet-stream")
    );

    private static final Map<String, String> CANONICAL_MIME_BY_EXT = Map.of(
            "pdf", "application/pdf",
            "docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "txt", "text/plain",
            "png", "image/png",
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg"
    );

    private final long maxFileSizeBytes;

    public DocumentValidationService(@Value("${sdss.storage.max-file-size-bytes:10485760}") long maxFileSizeBytes) {
        this.maxFileSizeBytes = maxFileSizeBytes;
    }

    public ValidatedFile validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select a non-empty file to upload");
        }
        if (file.getSize() > maxFileSizeBytes) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "File exceeds the maximum allowed size of 10 MB");
        }

        String rawName = file.getOriginalFilename();
        if (rawName == null || rawName.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file must have a valid filename");
        }

        String safeFileName = Path.of(rawName).getFileName().toString()
                .replaceAll("[\\r\\n\\t\\u0000]", "")
                .trim();
        if (safeFileName.isEmpty() || safeFileName.length() > 255) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid filename length");
        }

        int dotIndex = safeFileName.lastIndexOf('.');
        if (dotIndex <= 0 || dotIndex == safeFileName.length() - 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported file type. Allowed formats: PDF, DOCX, TXT, PNG, JPG, JPEG");
        }

        String extension = safeFileName.substring(dotIndex + 1).toLowerCase(Locale.ROOT);
        Set<String> allowedMimes = ALLOWED_TYPES.get(extension);
        if (allowedMimes == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported file type '." + extension + "'. Allowed formats: PDF, DOCX, TXT, PNG, JPG, JPEG"
            );
        }

        String rawContentType = file.getContentType();
        String normalizedMime = rawContentType == null ? "" : rawContentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
        if (!normalizedMime.isEmpty() && !allowedMimes.contains(normalizedMime)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Content-Type '" + normalizedMime + "' does not match '." + extension + "'"
            );
        }

        String resolvedMime = normalizedMime.isEmpty() || "application/octet-stream".equals(normalizedMime)
                ? CANONICAL_MIME_BY_EXT.get(extension)
                : normalizedMime;

        return new ValidatedFile(safeFileName, extension, resolvedMime, file.getSize());
    }

    public record ValidatedFile(
            String sanitizedFileName,
            String extension,
            String mimeType,
            long sizeBytes
    ) {
    }
}
