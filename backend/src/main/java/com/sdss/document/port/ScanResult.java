package com.sdss.document.port;

public record ScanResult(
        ScanOutcome outcome,
        String threatName,
        String message
) {
    public static ScanResult clean(String message) {
        return new ScanResult(ScanOutcome.CLEAN, null, message);
    }

    public static ScanResult infected(String threatName, String message) {
        return new ScanResult(ScanOutcome.INFECTED, threatName, message);
    }

    public static ScanResult unavailable(String message) {
        return new ScanResult(ScanOutcome.UNAVAILABLE, null, message);
    }
}
