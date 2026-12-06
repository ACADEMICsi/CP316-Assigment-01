
package com.sdss.document.port;

import org.springframework.core.io.Resource;

import java.io.InputStream;
import java.util.UUID;

public interface FileStorage {

    String storeInQuarantine(
            InputStream data,
            String normalizedExtension,
            String collectionCode,
            UUID documentId);

    String promoteToUploads(String quarantineRelativePath);

    InputStream openStream(String relativePath);

    Resource loadAsResource(String relativePath);

    void deleteIfExists(String relativePath);
}
