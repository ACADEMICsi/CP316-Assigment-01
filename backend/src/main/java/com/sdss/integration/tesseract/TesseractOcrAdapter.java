package com.sdss.integration.tesseract;

import com.fasterxml.jackson.databind.JsonNode;
import com.sdss.document.port.OcrExtractor;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;

@Component
public class TesseractOcrAdapter implements OcrExtractor {

    private final int maxPdfPages;
    private final RestClient client;

    public TesseractOcrAdapter(
            @Value("${sdss.tesseract.base-url:http://localhost:8884}") String baseUrl,
            @Value("${sdss.tesseract.connect-timeout-ms:3000}") int connectTimeoutMs,
            @Value("${sdss.tesseract.timeout-ms:30000}") int readTimeoutMs,
            @Value("${sdss.tesseract.max-pdf-pages:20}") int maxPdfPages
    ) {
        this.maxPdfPages = maxPdfPages;
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(connectTimeoutMs);
        requestFactory.setReadTimeout(readTimeoutMs);
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(requestFactory).build();
    }

    @Override
    public String extractText(InputStream file, String mimeType) {
        Path source = null;
        try {
            source = Files.createTempFile("sdss-ocr-source-", extensionFor(mimeType));
            Files.copy(file, source, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            if ("application/pdf".equalsIgnoreCase(mimeType)) {
                return extractPdf(source);
            }
            return recognize(source, mimeType);
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to prepare document for OCR", ex);
        } finally {
            deleteQuietly(source);
        }
    }

    private String extractPdf(Path source) throws IOException {
        StringBuilder text = new StringBuilder();
        try (PDDocument document = Loader.loadPDF(source.toFile())) {
            if (document.getNumberOfPages() > maxPdfPages) {
                throw new IllegalArgumentException("PDF exceeds the OCR page limit (" + maxPdfPages + " pages)");
            }
            PDFRenderer renderer = new PDFRenderer(document);
            for (int page = 0; page < document.getNumberOfPages(); page++) {
                Path pageImage = Files.createTempFile("sdss-ocr-page-", ".png");
                try {
                    BufferedImage image = renderer.renderImageWithDPI(page, 150);
                    ImageIO.write(image, "png", pageImage.toFile());
                    if (!text.isEmpty()) text.append('\n');
                    text.append(recognize(pageImage, "image/png"));
                } finally {
                    deleteQuietly(pageImage);
                }
            }
        }
        return text.toString();
    }

    private String recognize(Path file, String mimeType) {
        MultiValueMap<String, Object> parts = new LinkedMultiValueMap<>();
        HttpHeaders fileHeaders = new HttpHeaders();
        fileHeaders.setContentType(MediaType.parseMediaType(mimeType));
        HttpHeaders optionsHeaders = new HttpHeaders();
        optionsHeaders.setContentType(MediaType.APPLICATION_JSON);
        parts.add("options", new HttpEntity<>("{\"languages\":[\"eng\"]}", optionsHeaders));
        parts.add("file", new HttpEntity<>(new FileSystemResource(file), fileHeaders));
        JsonNode response = client.post()
                .uri("/tesseract")
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(parts)
                .retrieve()
                .body(JsonNode.class);
        JsonNode data = response == null ? null : response.path("data");
        if (data == null || data.path("exit").path("code").asInt(-1) != 0) {
            String details = data == null ? "No OCR response" : data.path("stderr").asText("OCR failed");
            throw new IllegalStateException("Tesseract OCR failed: " + details);
        }
        return data.path("stdout").asText("");
    }

    private static String extensionFor(String mimeType) {
        return "application/pdf".equalsIgnoreCase(mimeType) ? ".pdf" : ".img";
    }

    private static void deleteQuietly(Path path) {
        if (path == null) return;
        try {
            Files.deleteIfExists(path);
        } catch (IOException ignored) {
            // Best effort cleanup for temporary OCR files.
        }
    }
}
