package com.sdss.integration.health;

import com.sdss.common.health.ComponentHealthProbe;
import com.sdss.common.health.HealthDtos;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.Statement;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;

@Component
public class LiveComponentHealthProbe implements ComponentHealthProbe {

    private static final int PROBE_TIMEOUT_MS = 2500;
    private static final byte[] CLAMAV_PING = "zPING\0".getBytes(StandardCharsets.US_ASCII);

    private final DataSource dataSource;
    private final String seaweedEndpoint;
    private final String clamAvHost;
    private final int clamAvPort;
    private final String tikaBaseUrl;
    private final String tesseractBaseUrl;
    private final String ntfyBaseUrl;
    private final HttpClient httpClient;

    public LiveComponentHealthProbe(
            DataSource dataSource,
            @Value("${sdss.seaweedfs.endpoint:http://localhost:8333}") String seaweedEndpoint,
            @Value("${sdss.clamav.host:localhost}") String clamAvHost,
            @Value("${sdss.clamav.port:3310}") int clamAvPort,
            @Value("${sdss.tika.base-url:http://localhost:9998}") String tikaBaseUrl,
            @Value("${sdss.tesseract.base-url:http://localhost:8884}") String tesseractBaseUrl,
            @Value("${sdss.ntfy.base-url:http://localhost:8090}") String ntfyBaseUrl
    ) {
        this.dataSource = dataSource;
        this.seaweedEndpoint = trimSlash(seaweedEndpoint);
        this.clamAvHost = clamAvHost;
        this.clamAvPort = clamAvPort;
        this.tikaBaseUrl = trimSlash(tikaBaseUrl);
        this.tesseractBaseUrl = trimSlash(tesseractBaseUrl);
        this.ntfyBaseUrl = trimSlash(ntfyBaseUrl);
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(PROBE_TIMEOUT_MS))
                .build();
    }

    @Override
    public List<HealthDtos.ComponentStatus> probeAll() {
        List<CompletableFuture<HealthDtos.ComponentStatus>> futures = List.of(
                CompletableFuture.supplyAsync(this::probePostgres),
                CompletableFuture.supplyAsync(this::probeSeaweedFs),
                CompletableFuture.supplyAsync(this::probeClamAv),
                CompletableFuture.supplyAsync(this::probeTika),
                CompletableFuture.supplyAsync(this::probeTesseract),
                CompletableFuture.supplyAsync(this::probeNtfy)
        );
        return futures.stream().map(CompletableFuture::join).toList();
    }

    private HealthDtos.ComponentStatus probePostgres() {
        return timed("postgres", "PostgreSQL", "Database", "JDBC DataSource", () -> {
            try (Connection connection = dataSource.getConnection();
                 Statement statement = connection.createStatement()) {
                statement.setQueryTimeout(2);
                statement.execute("SELECT 1");
                String product = connection.getMetaData().getDatabaseProductName();
                String version = connection.getMetaData().getDatabaseProductVersion();
                return ProbeOutcome.up(product + " " + version);
            } catch (Exception ex) {
                return ProbeOutcome.down("Database connection failed");
            }
        });
    }

    private HealthDtos.ComponentStatus probeSeaweedFs() {
        return timed("seaweedfs", "SeaweedFS S3", "Object Storage", safeEndpoint(seaweedEndpoint), () -> {
            try {
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(seaweedEndpoint + "/"))
                        .timeout(Duration.ofMillis(PROBE_TIMEOUT_MS))
                        .GET()
                        .build();
                HttpResponse<Void> response = httpClient.send(request, HttpResponse.BodyHandlers.discarding());
                int code = response.statusCode();
                if (code < 500) {
                    return ProbeOutcome.up("S3 gateway responding (HTTP " + code + ")");
                }
                return ProbeOutcome.down("S3 gateway returned HTTP " + code);
            } catch (Exception ex) {
                return ProbeOutcome.down("S3 gateway unreachable");
            }
        });
    }

    private HealthDtos.ComponentStatus probeClamAv() {
        String target = clamAvHost + ":" + clamAvPort;
        return timed("clamav", "ClamAV", "Malware Scanner", target, () -> {
            try (Socket socket = new Socket()) {
                socket.connect(new InetSocketAddress(clamAvHost, clamAvPort), PROBE_TIMEOUT_MS);
                socket.setSoTimeout(PROBE_TIMEOUT_MS);
                socket.getOutputStream().write(CLAMAV_PING);
                socket.getOutputStream().flush();
                String reply = readClamReply(socket.getInputStream());
                if (reply.toUpperCase().contains("PONG")) {
                    return ProbeOutcome.up("clamd responded PONG");
                }
                return ProbeOutcome.down("Unexpected clamd response");
            } catch (Exception ex) {
                return ProbeOutcome.down("clamd TCP socket unreachable");
            }
        });
    }

    private HealthDtos.ComponentStatus probeTika() {
        return timed("tika", "Apache Tika", "Text Extraction", safeEndpoint(tikaBaseUrl), () -> {
            try {
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(tikaBaseUrl + "/version"))
                        .timeout(Duration.ofMillis(PROBE_TIMEOUT_MS))
                        .GET()
                        .build();
                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() >= 200 && response.statusCode() < 300) {
                    String body = response.body() == null ? "" : response.body().trim();
                    return ProbeOutcome.up(body.isEmpty() ? "HTTP " + response.statusCode() : body);
                }
                return ProbeOutcome.down("HTTP " + response.statusCode());
            } catch (Exception ex) {
                return ProbeOutcome.down("Tika REST server unreachable");
            }
        });
    }

    private HealthDtos.ComponentStatus probeTesseract() {
        return timed("tesseract", "Tesseract OCR", "Optical Character Recognition", safeEndpoint(tesseractBaseUrl), () -> {
            try {
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(tesseractBaseUrl + "/"))
                        .timeout(Duration.ofMillis(PROBE_TIMEOUT_MS))
                        .GET()
                        .build();
                HttpResponse<Void> response = httpClient.send(request, HttpResponse.BodyHandlers.discarding());
                if (response.statusCode() < 500) {
                    return ProbeOutcome.up("OCR server responding (HTTP " + response.statusCode() + ")");
                }
                return ProbeOutcome.down("HTTP " + response.statusCode());
            } catch (Exception ex) {
                return ProbeOutcome.down("Tesseract server unreachable");
            }
        });
    }

    private HealthDtos.ComponentStatus probeNtfy() {
        return timed("ntfy", "ntfy Broker", "Notifications", safeEndpoint(ntfyBaseUrl), () -> {
            try {
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(ntfyBaseUrl + "/v1/health"))
                        .timeout(Duration.ofMillis(PROBE_TIMEOUT_MS))
                        .GET()
                        .build();
                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() >= 200 && response.statusCode() < 300) {
                    return ProbeOutcome.up("Healthy (HTTP " + response.statusCode() + ")");
                }
                return ProbeOutcome.down("HTTP " + response.statusCode());
            } catch (Exception ex) {
                return ProbeOutcome.down("ntfy server unreachable");
            }
        });
    }

    private HealthDtos.ComponentStatus timed(
            String key,
            String name,
            String category,
            String target,
            Supplier<ProbeOutcome> supplier
    ) {
        long start = System.nanoTime();
        ProbeOutcome outcome = supplier.get();
        long latencyMs = Math.max(1, (System.nanoTime() - start) / 1_000_000L);
        return new HealthDtos.ComponentStatus(
                key,
                name,
                category,
                target,
                outcome.up() ? "UP" : "DOWN",
                latencyMs,
                outcome.detail()
        );
    }

    private static String readClamReply(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        int b;
        while ((b = in.read()) != -1 && b != 0 && out.size() < 64) {
            out.write(b);
        }
        return out.toString(StandardCharsets.US_ASCII).trim();
    }

    private static String trimSlash(String value) {
        if (value == null) return "";
        return value.replaceAll("/+$", "");
    }

    private static String safeEndpoint(String value) {
        try {
            URI uri = URI.create(value);
            return uri.getScheme() + "://" + uri.getHost() + (uri.getPort() < 0 ? "" : ":" + uri.getPort());
        } catch (RuntimeException ex) {
            return "unconfigured";
        }
    }

    private record ProbeOutcome(boolean up, String detail) {
        static ProbeOutcome up(String detail) {
            return new ProbeOutcome(true, detail);
        }

        static ProbeOutcome down(String detail) {
            return new ProbeOutcome(false, detail);
        }
    }
}
