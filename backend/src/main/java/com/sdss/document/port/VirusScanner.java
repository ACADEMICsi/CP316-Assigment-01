package com.sdss.document.port;

import java.io.InputStream;

public interface VirusScanner {
    ScanResult scan(InputStream file);
}
