package com.sdss.integration.tika;

import com.sdss.document.port.TextExtractor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.io.InputStream;

@Component
public class TikaAdapter implements TextExtractor {

    private final RestClient client;

    public TikaAdapter(
            @Value("${sdss.tika.base-url:http://localhost:9998}") String baseUrl,
            @Value("${sdss.tika.connect-timeout-ms:3000}") int connectTimeoutMs,
            @Value("${sdss.tika.timeout-ms:15000}") int readTimeoutMs
    ) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(connectTimeoutMs);
        requestFactory.setReadTimeout(readTimeoutMs);
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(requestFactory).build();
    }

    @Override
    public String extract(InputStream file, String mimeType) {
        try {
            byte[] bytes = file.readAllBytes();
            return client.put()
                    .uri("/tika")
                    .contentType(MediaType.parseMediaType(mimeType))
                    .accept(MediaType.TEXT_PLAIN)
                    .body(bytes)
                    .retrieve()
                    .body(String.class);
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to read document for text extraction", ex);
        }
    }
}
