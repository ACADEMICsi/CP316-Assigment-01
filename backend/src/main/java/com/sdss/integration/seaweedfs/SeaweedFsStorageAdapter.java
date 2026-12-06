
package com.sdss.integration.seaweedfs;

import org.springframework.beans.factory.annotation.Autowired;
import com.sdss.common.error.ApiException;
import com.sdss.document.port.FileStorage;
import jakarta.annotation.PreDestroy;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import software.amazon.awssdk.auth.credentials.AnonymousCredentialsProvider;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.client.config.ClientOverrideConfiguration;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.time.Duration;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Component
@Profile("!test")
public class SeaweedFsStorageAdapter implements FileStorage {

    private final S3Client s3Client;
    private final String quarantineBucket;
    private final String cleanBucket;
    private final Set<String> verifiedBuckets = ConcurrentHashMap.newKeySet();

    @Autowired
    public SeaweedFsStorageAdapter(
            @Value("${sdss.seaweedfs.endpoint:http://localhost:8333}") String endpoint,

            @Value("${sdss.seaweedfs.region:us-east-1}") String region,

            @Value("${sdss.seaweedfs.access-key:}") String accessKey,

            @Value("${sdss.seaweedfs.secret-key:}") String secretKey,

            @Value("${sdss.seaweedfs.quarantine-bucket:quarantine}") String quarantineBucket,

            @Value("${sdss.seaweedfs.clean-bucket:clean}") String cleanBucket) {

        this.quarantineBucket = quarantineBucket;
        this.cleanBucket = cleanBucket;

        if (accessKey.isBlank() != secretKey.isBlank()) {
            throw new IllegalArgumentException(
                    "Both SeaweedFS credentials must be configured together");
        }

        this.s3Client = S3Client.builder()
                .endpointOverride(URI.create(endpoint))
                .region(Region.of(region))
                .credentialsProvider(
                        accessKey.isBlank()
                                ? AnonymousCredentialsProvider.create()
                                : StaticCredentialsProvider.create(
                                        AwsBasicCredentials.create(
                                                accessKey, secretKey)))
                .serviceConfiguration(
                        S3Configuration.builder()
                                .pathStyleAccessEnabled(true)
                                .build())
                .overrideConfiguration(
                        ClientOverrideConfiguration.builder()
                                .apiCallTimeout(Duration.ofSeconds(20))
                                .apiCallAttemptTimeout(Duration.ofSeconds(8))
                                .build())
                .build();
    }

    // Constructor for unit testing
    SeaweedFsStorageAdapter(
            S3Client s3Client,
            String quarantineBucket,
            String cleanBucket) {

        this.s3Client = s3Client;
        this.quarantineBucket = quarantineBucket;
        this.cleanBucket = cleanBucket;
    }

    @Override
    public String storeInQuarantine(
            InputStream data,
            String normalizedExtension,
            String collectionCode,
            UUID documentId) {

        String key = buildObjectKey(
                collectionCode,
                documentId,
                normalizedExtension);

        try {
            ensureBucketExists(quarantineBucket);

            byte[] bytes = data.readAllBytes();

            s3Client.putObject(
                    request -> request
                            .bucket(quarantineBucket)
                            .key(key),
                    RequestBody.fromBytes(bytes));

            return quarantineBucket + "/" + key;

        } catch (SdkException | IOException ex) {
            throw storageUnavailable();
        }
    }

    @Override
    public String promoteToUploads(String quarantineRelativePath) {

        StorageLocation source = parseLocation(quarantineRelativePath);

        if (!quarantineBucket.equals(source.bucket())) {
            throw new IllegalArgumentException(
                    "Document is not in quarantine");
        }

        try {
            ensureBucketExists(cleanBucket);

            byte[] bytes = s3Client.getObjectAsBytes(
                    request -> request
                            .bucket(source.bucket())
                            .key(source.key()))
                    .asByteArray();

            s3Client.putObject(
                    request -> request
                            .bucket(cleanBucket)
                            .key(source.key()),
                    RequestBody.fromBytes(bytes));

            try {
                s3Client.deleteObject(
                        request -> request
                                .bucket(source.bucket())
                                .key(source.key()));
            } catch (SdkException ex) {
                // Attempt to roll back the clean copy.
                try {
                    s3Client.deleteObject(
                            request -> request
                                    .bucket(cleanBucket)
                                    .key(source.key()));
                } catch (SdkException cleanupFailure) {
                    ex.addSuppressed(cleanupFailure);
                }

                throw ex;
            }

            return cleanBucket + "/" + source.key();

        } catch (SdkException ex) {
            throw storageUnavailable();
        }
    }

    @Override
    public String moveCleanObject(
            String currentCleanRelativePath,
            String targetCollectionCode,
            UUID documentId) {

        StorageLocation source = parseLocation(currentCleanRelativePath);

        if (!cleanBucket.equals(source.bucket())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Only clean accepted documents can be moved between collections");
        }

        int dot = source.key().lastIndexOf('.');
        String ext = (dot >= 0 && dot < source.key().length() - 1)
                ? source.key().substring(dot + 1)
                : "bin";
        String targetKey = buildObjectKey(targetCollectionCode, documentId, ext);
        if (targetKey.equals(source.key())) {
            return currentCleanRelativePath;
        }

        try {
            ensureBucketExists(cleanBucket);

            byte[] bytes = s3Client.getObjectAsBytes(
                    request -> request
                            .bucket(cleanBucket)
                            .key(source.key()))
                    .asByteArray();

            s3Client.putObject(
                    request -> request
                            .bucket(cleanBucket)
                            .key(targetKey),
                    RequestBody.fromBytes(bytes));

            try {
                s3Client.deleteObject(
                        request -> request
                                .bucket(cleanBucket)
                                .key(source.key()));
            } catch (SdkException ex) {
                try {
                    s3Client.deleteObject(
                            request -> request
                                    .bucket(cleanBucket)
                                    .key(targetKey));
                } catch (SdkException cleanupFailure) {
                    ex.addSuppressed(cleanupFailure);
                }
                throw ex;
            }

            return cleanBucket + "/" + targetKey;

        } catch (SdkException ex) {
            throw storageUnavailable();
        }
    }

    @Override
    public InputStream openStream(String relativePath) {
        return new ByteArrayInputStream(readObject(relativePath));
    }

    @Override
    public Resource loadAsResource(String relativePath) {

        StorageLocation location = parseLocation(relativePath);

        if (!cleanBucket.equals(location.bucket())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Document is not available for download");
        }

        return new ByteArrayResource(readObject(relativePath));
    }

    @Override
    public void deleteIfExists(String relativePath) {

        if (relativePath == null || relativePath.isBlank()) {
            return;
        }

        StorageLocation location = parseLocation(relativePath);

        try {
            s3Client.deleteObject(
                    request -> request
                            .bucket(location.bucket())
                            .key(location.key()));

        } catch (S3Exception ex) {
            if (ex.statusCode() != 404) {
                throw storageUnavailable();
            }
        } catch (SdkException ex) {
            throw storageUnavailable();
        }
    }

    private byte[] readObject(String relativePath) {

        StorageLocation location = parseLocation(relativePath);

        try {
            return s3Client.getObjectAsBytes(
                    request -> request
                            .bucket(location.bucket())
                            .key(location.key()))
                    .asByteArray();

        } catch (S3Exception ex) {

            if (ex.statusCode() == 404) {
                throw new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Stored document not found");
            }

            throw storageUnavailable();

        } catch (SdkException ex) {
            throw storageUnavailable();
        }
    }

    private synchronized void ensureBucketExists(String bucket) {
        if (verifiedBuckets.contains(bucket)) {
            return;
        }
        try {
            s3Client.headBucket(
                    request -> request.bucket(bucket));
            verifiedBuckets.add(bucket);
        } catch (S3Exception ex) {

            if (ex.statusCode() != 404) {
                throw ex;
            }

            s3Client.createBucket(
                    request -> request.bucket(bucket));
            verifiedBuckets.add(bucket);
        }
    }

    private String buildObjectKey(
            String collectionCode,
            UUID documentId,
            String extension) {

        if (collectionCode == null
                || !collectionCode.matches("[A-Z0-9_]+")) {
            throw new IllegalArgumentException(
                    "Invalid collection code");
        }

        String normalizedExtension = extension.startsWith(".")
                ? extension.substring(1)
                : extension;

        if (!normalizedExtension.matches("[a-zA-Z0-9]+")) {
            throw new IllegalArgumentException(
                    "Invalid file extension");
        }

        YearMonth date = YearMonth.now(ZoneOffset.UTC);

        return String.format(
                "%s/%04d/%02d/%s.%s",
                collectionCode,
                date.getYear(),
                date.getMonthValue(),
                documentId,
                normalizedExtension);
    }

    private StorageLocation parseLocation(String relativePath) {

        if (relativePath == null || relativePath.isBlank()) {
            throw new IllegalArgumentException(
                    "Invalid storage path");
        }

        int separator = relativePath.indexOf('/');

        if (separator <= 0
                || separator == relativePath.length() - 1) {
            throw new IllegalArgumentException(
                    "Invalid storage path");
        }

        String bucket = relativePath.substring(0, separator);
        String key = relativePath.substring(separator + 1);

        if (!bucket.equals(quarantineBucket)
                && !bucket.equals(cleanBucket)) {
            throw new IllegalArgumentException(
                    "Unknown storage bucket");
        }

        return new StorageLocation(bucket, key);
    }

    private ApiException storageUnavailable() {
        return new ApiException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Document storage is currently unavailable. Please try again later.");
    }

    @PreDestroy
    public void close() {
        s3Client.close();
    }

    private record StorageLocation(
            String bucket,
            String key) {
    }
}
