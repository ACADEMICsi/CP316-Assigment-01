package com.sdss.integration.clamav;

import com.sdss.document.port.ScanResult;
import com.sdss.document.port.VirusScanner;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;

@Component
public class ClamAvAdapter implements VirusScanner {

    private static final Logger log = LoggerFactory.getLogger(ClamAvAdapter.class);
    private static final byte[] INSTREAM_CMD = "zINSTREAM\0".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] ZERO_CHUNK = new byte[]{0, 0, 0, 0};
    private static final int CHUNK_SIZE = 8192;

    private final String host;
    private final int port;
    private final int connectTimeoutMs;
    private final int readTimeoutMs;

    public ClamAvAdapter(
            @Value("${sdss.clamav.host:localhost}") String host,
            @Value("${sdss.clamav.port:3310}") int port,
            @Value("${sdss.clamav.connect-timeout-ms:3000}") int connectTimeoutMs,
            @Value("${sdss.clamav.timeout-ms:10000}") int readTimeoutMs
    ) {
        this.host = host;
        this.port = port;
        this.connectTimeoutMs = connectTimeoutMs;
        this.readTimeoutMs = readTimeoutMs;
    }

    @Override
    public ScanResult scan(InputStream file) {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), connectTimeoutMs);
            socket.setSoTimeout(readTimeoutMs);

            writeInstream(file, socket.getOutputStream());
            String response = readResponse(socket.getInputStream());
            return parseResponse(response);
        } catch (IOException ex) {
            log.warn("ClamAV scan unavailable at {}:{}: {}", host, port, ex.getMessage());
            return ScanResult.unavailable("ClamAV scanner unavailable (" + ex.getMessage() + "). File held in quarantine.");
        }
    }

    static void writeInstream(InputStream file, OutputStream out) throws IOException {
        out.write(INSTREAM_CMD);
        byte[] buffer = new byte[CHUNK_SIZE];
        int bytesRead;
        while ((bytesRead = file.read(buffer)) != -1) {
            byte[] lengthPrefix = ByteBuffer.allocate(4).putInt(bytesRead).array();
            out.write(lengthPrefix);
            out.write(buffer, 0, bytesRead);
        }
        out.write(ZERO_CHUNK);
        out.flush();
    }

    static String readResponse(InputStream in) throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        int b;
        while ((b = in.read()) != -1) {
            if (b == 0) {
                break;
            }
            baos.write(b);
        }
        return baos.toString(StandardCharsets.UTF_8).trim();
    }

    static ScanResult parseResponse(String response) {
        if (response == null || response.isBlank()) {
            return ScanResult.unavailable("Empty response received from ClamAV.");
        }
        if (response.endsWith("OK")) {
            return ScanResult.clean("Clean: no malware signatures detected by ClamAV.");
        }
        if (response.contains("FOUND")) {
            String threat = extractThreatName(response);
            return ScanResult.infected(threat, "Malware signature detected: " + threat);
        }
        return ScanResult.unavailable("Unexpected ClamAV response: " + response);
    }

    private static String extractThreatName(String response) {
        int colonIdx = response.indexOf(':');
        int foundIdx = response.lastIndexOf("FOUND");
        if (colonIdx >= 0 && foundIdx > colonIdx) {
            String extracted = response.substring(colonIdx + 1, foundIdx).trim();
            if (!extracted.isEmpty()) {
                return extracted;
            }
        }
        return "UNKNOWN_THREAT";
    }
}
