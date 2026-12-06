package com.sdss.integration.storage;

import org.springframework.context.annotation.Profile;
import com.sdss.common.error.ApiException;
import com.sdss.document.port.FileStorage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Component
@Profile("test")
public class LocalFileStorageAdapter implements FileStorage {

    private static final String QUARANTINE_PREFIX = "quarantine/";
    private static final String UPLOADS_PREFIX = "uploads/";

    private final Path quarantineRoot;
    private final Path uploadsRoot;

    public LocalFileStorageAdapter(
            @Value("${sdss.storage.quarantine-dir:../quarantine}") String quarantineDir,
            @Value("${sdss.storage.uploads-dir:../uploads}") String uploadsDir) {
        this.quarantineRoot = Path.of(quarantineDir).toAbsolutePath().normalize();
        this.uploadsRoot = Path.of(uploadsDir).toAbsolutePath().normalize();
    }

    @Override
    public String storeInQuarantine(
            InputStream data,
            String normalizedExtension,
            String collectionCode,
            UUID documentId) {
        try {
            Files.createDirectories(quarantineRoot);
            String uuidFilename = documentId + "." + normalizedExtension;
            Path target = resolveUnder(quarantineRoot, uuidFilename);
            Files.copy(data, target, StandardCopyOption.REPLACE_EXISTING);
            return QUARANTINE_PREFIX + uuidFilename;
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Storage service could not stage file in quarantine");
        }
    }

    @Override
    public String promoteToUploads(String quarantineRelativePath) {
        if (quarantineRelativePath == null || !quarantineRelativePath.startsWith(QUARANTINE_PREFIX)) {
            throw new IllegalArgumentException("Expected a quarantine relative path");
        }
        String fileName = quarantineRelativePath.substring(QUARANTINE_PREFIX.length());
        Path source = resolveUnder(quarantineRoot, fileName);
        try {
            Files.createDirectories(uploadsRoot);
            Path destination = resolveUnder(uploadsRoot, fileName);
            Files.move(source, destination, StandardCopyOption.REPLACE_EXISTING);
            return UPLOADS_PREFIX + fileName;
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Failed to move clean file out of quarantine");
        }
    }

    @Override
    public String moveCleanObject(String currentCleanRelativePath, String targetCollectionCode, UUID documentId) {
        if (currentCleanRelativePath == null || !currentCleanRelativePath.startsWith(UPLOADS_PREFIX)) {
            throw new ApiException(HttpStatus.CONFLICT, "Only clean accepted documents can be moved between collections");
        }
        // In test local storage, clean files stay under uploads/<documentId>.<ext>
        return currentCleanRelativePath;
    }

    @Override
    public InputStream openStream(String relativePath) {
        Path path = resolveRelative(relativePath);
        try {
            return Files.newInputStream(path);
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Stored document file is no longer available");
        }
    }

    @Override
    public Resource loadAsResource(String relativePath) {
        Path path = resolveRelative(relativePath);
        try {
            Resource resource = new UrlResource(path.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Stored document file could not be read");
            }
            return resource;
        } catch (MalformedURLException ex) {
            throw new IllegalStateException("Invalid storage URI", ex);
        }
    }

    @Override
    public void deleteIfExists(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) {
            return;
        }
        try {
            Path target = resolveRelative(relativePath);
            Files.deleteIfExists(target);
        } catch (IOException ignored) {
            // Best-effort cleanup
        }
    }

    private Path resolveRelative(String relativePath) {
        if (relativePath.startsWith(QUARANTINE_PREFIX)) {
            return resolveUnder(quarantineRoot, relativePath.substring(QUARANTINE_PREFIX.length()));
        }
        if (relativePath.startsWith(UPLOADS_PREFIX)) {
            return resolveUnder(uploadsRoot, relativePath.substring(UPLOADS_PREFIX.length()));
        }
        throw new IllegalArgumentException("Unsupported storage zone prefix");
    }

    private Path resolveUnder(Path root, String fileName) {
        Path resolved = root.resolve(fileName).normalize();
        if (!resolved.startsWith(root)) {
            throw new SecurityException("Path traversal attempt detected");
        }
        return resolved;
    }
}
