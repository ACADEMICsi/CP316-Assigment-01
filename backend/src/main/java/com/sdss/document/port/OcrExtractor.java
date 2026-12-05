package com.sdss.document.port;

import java.io.InputStream;

public interface OcrExtractor {
    String extractText(InputStream file, String mimeType);
}
