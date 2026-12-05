package com.sdss.document.port;

import java.io.InputStream;

public interface TextExtractor {
    String extract(InputStream file, String mimeType);
}
