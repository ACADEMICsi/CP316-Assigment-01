
package com.sdss.integration.seaweedfs;

import com.sdss.common.error.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.http.HttpStatus;

import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class SeaweedFsStorageAdapterTest {

    private S3Client s3Client;
    private SeaweedFsStorageAdapter adapter;

    private final byte[] fileBytes = "%PDF-1.4 sample document"
            .getBytes(StandardCharsets.UTF_8);

    @BeforeEach
    void setUp() {
        s3Client = mock(S3Client.class);

        adapter = new SeaweedFsStorageAdapter(
                s3Client,
                "quarantine",
                "clean");
    }

    // Test 1: Correct object key and quarantine bucket

    @Test
    void storesDocumentInQuarantineWithCorrectObjectKey() {

        UUID documentId = UUID.randomUUID();
        YearMonth date = YearMonth.now(ZoneOffset.UTC);

        String expectedKey = String.format(
                "CLIENT_CONTRACTS/%04d/%02d/%s.pdf",
                date.getYear(),
                date.getMonthValue(),
                documentId);

        doAnswer(invocation -> {
            Consumer<PutObjectRequest.Builder> consumer = invocation.getArgument(0);

            PutObjectRequest.Builder builder = PutObjectRequest.builder();

            consumer.accept(builder);

            PutObjectRequest request = builder.build();

            assertThat(request.bucket())
                    .isEqualTo("quarantine");

            assertThat(request.key())
                    .isEqualTo(expectedKey);

            return PutObjectResponse.builder().build();

        }).when(s3Client).putObject(
                org.mockito.ArgumentMatchers.<Consumer<PutObjectRequest.Builder>>any(),
                any(RequestBody.class));

        String path = adapter.storeInQuarantine(
                new ByteArrayInputStream(fileBytes),
                "pdf",
                "CLIENT_CONTRACTS",
                documentId);

        assertThat(path)
                .isEqualTo("quarantine/" + expectedKey);

        verify(s3Client).putObject(
                org.mockito.ArgumentMatchers.<Consumer<PutObjectRequest.Builder>>any(),
                any(RequestBody.class));
    }

    // Test 2: Clean document promotion

    @Test
    void promotesDocumentToCleanBucket() {

        String key = "CLIENT_CONTRACTS/2026/12/test.pdf";

        when(s3Client.getObjectAsBytes(
                org.mockito.ArgumentMatchers.<Consumer<GetObjectRequest.Builder>>any())).thenReturn(
                        ResponseBytes.fromByteArray(
                                GetObjectResponse.builder().build(),
                                fileBytes));

        doAnswer(invocation -> {

            Consumer<PutObjectRequest.Builder> consumer = invocation.getArgument(0);

            PutObjectRequest.Builder builder = PutObjectRequest.builder();

            consumer.accept(builder);

            assertThat(builder.build().bucket())
                    .isEqualTo("clean");

            assertThat(builder.build().key())
                    .isEqualTo(key);

            return PutObjectResponse.builder().build();

        }).when(s3Client).putObject(
                org.mockito.ArgumentMatchers.<Consumer<PutObjectRequest.Builder>>any(),
                any(RequestBody.class));

        doAnswer(invocation -> {

            Consumer<DeleteObjectRequest.Builder> consumer = invocation.getArgument(0);

            DeleteObjectRequest.Builder builder = DeleteObjectRequest.builder();

            consumer.accept(builder);

            assertThat(builder.build().bucket())
                    .isEqualTo("quarantine");

            assertThat(builder.build().key())
                    .isEqualTo(key);

            return DeleteObjectResponse.builder().build();

        }).when(s3Client).deleteObject(
                org.mockito.ArgumentMatchers.<Consumer<DeleteObjectRequest.Builder>>any());

        String result = adapter.promoteToUploads(
                "quarantine/" + key);

        assertThat(result).isEqualTo("clean/" + key);

        InOrder order = inOrder(s3Client);

        order.verify(s3Client).getObjectAsBytes(
                org.mockito.ArgumentMatchers.<Consumer<GetObjectRequest.Builder>>any());

        order.verify(s3Client).putObject(
                org.mockito.ArgumentMatchers.<Consumer<PutObjectRequest.Builder>>any(),
                any(RequestBody.class));

        order.verify(s3Client).deleteObject(
                org.mockito.ArgumentMatchers.<Consumer<DeleteObjectRequest.Builder>>any());
    }

    // Test 3: Delete infected document

    @Test
    void deletesInfectedDocumentFromQuarantine() {

        String key = "PROJECT_SITE_DOCS/2026/12/eicar.txt";

        doAnswer(invocation -> {

            Consumer<DeleteObjectRequest.Builder> consumer = invocation.getArgument(0);

            DeleteObjectRequest.Builder builder = DeleteObjectRequest.builder();

            consumer.accept(builder);

            assertThat(builder.build().bucket())
                    .isEqualTo("quarantine");

            assertThat(builder.build().key())
                    .isEqualTo(key);

            return DeleteObjectResponse.builder().build();

        }).when(s3Client).deleteObject(
                org.mockito.ArgumentMatchers.<Consumer<DeleteObjectRequest.Builder>>any());

        adapter.deleteIfExists("quarantine/" + key);

        verify(s3Client).deleteObject(
                org.mockito.ArgumentMatchers.<Consumer<DeleteObjectRequest.Builder>>any());
    }

    // Test 4: Storage unavailable

    @Test
    void returns503WhenStorageIsUnavailable() {

        when(s3Client.headBucket(
                org.mockito.ArgumentMatchers.<Consumer<HeadBucketRequest.Builder>>any())).thenThrow(
                        S3Exception.builder()
                                .statusCode(503)
                                .message("Storage unavailable")
                                .build());

        assertThatThrownBy(() -> adapter.storeInQuarantine(
                        new ByteArrayInputStream(fileBytes),
                        "pdf",
                        "CLIENT_CONTRACTS",
                        UUID.randomUUID()))
                .isInstanceOfSatisfying(ApiException.class, exception -> {
                    assertThat(exception.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(exception.getMessage())
                            .isEqualTo("Document storage is currently unavailable. Please try again later.");
                });

        verify(s3Client, never()).putObject(
                org.mockito.ArgumentMatchers.<Consumer<PutObjectRequest.Builder>>any(),
                any(RequestBody.class));
    }

    // Test 5: Block quarantine downloads

    @Test
    void blocksDownloadFromQuarantine() {

        assertThatThrownBy(() -> adapter.loadAsResource(
                        "quarantine/CLIENT_CONTRACTS/2026/12/test.pdf"))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verifyNoInteractions(s3Client);
    }

    // Test 6: Bucket existence check is cached after first verification

    @Test
    void cachesVerifiedBucketAfterFirstCheck() {
        adapter.storeInQuarantine(
                new ByteArrayInputStream(fileBytes),
                "pdf",
                "CLIENT_CONTRACTS",
                UUID.randomUUID());
        adapter.storeInQuarantine(
                new ByteArrayInputStream(fileBytes),
                "pdf",
                "CLIENT_CONTRACTS",
                UUID.randomUUID());

        verify(s3Client, times(1)).headBucket(
                org.mockito.ArgumentMatchers.<Consumer<HeadBucketRequest.Builder>>any());
        verify(s3Client, times(2)).putObject(
                org.mockito.ArgumentMatchers.<Consumer<PutObjectRequest.Builder>>any(),
                any(RequestBody.class));
    }

    // Test 6: Reject invalid collection codes

    @Test
    void rejectsInvalidCollectionCode() {

        assertThatThrownBy(
                () -> adapter.storeInQuarantine(
                        new ByteArrayInputStream(fileBytes),
                        "pdf",
                        "../invalid",
                        UUID.randomUUID()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Invalid collection code");

        verifyNoInteractions(s3Client);
    }

    // Test 8: Move clean document between collections

    @Test
    void movesCleanDocumentToTargetCollectionObjectKey() {
        UUID docId = UUID.randomUUID();
        String sourceKey = "TENDERS/2026/12/" + docId + ".pdf";
        YearMonth now = YearMonth.now(ZoneOffset.UTC);
        String expectedTargetKey = String.format(
                "CLIENT_CONTRACTS/%04d/%02d/%s.pdf",
                now.getYear(),
                now.getMonthValue(),
                docId);

        when(s3Client.getObjectAsBytes(
                org.mockito.ArgumentMatchers.<Consumer<GetObjectRequest.Builder>>any()))
                .thenReturn(ResponseBytes.fromByteArray(GetObjectResponse.builder().build(), fileBytes));

        String moved = adapter.moveCleanObject("clean/" + sourceKey, "CLIENT_CONTRACTS", docId);

        assertThat(moved).isEqualTo("clean/" + expectedTargetKey);
        verify(s3Client).putObject(
                org.mockito.ArgumentMatchers.<Consumer<PutObjectRequest.Builder>>any(),
                any(RequestBody.class));
        verify(s3Client).deleteObject(
                org.mockito.ArgumentMatchers.<Consumer<DeleteObjectRequest.Builder>>any());
    }
}
