package com.sdss.integration.clamav;

import com.sdss.document.port.ScanOutcome;
import com.sdss.document.port.ScanResult;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class ClamAvAdapterTest {

    @Test
    void writesValidInstreamFramingAndParsesResponses() throws Exception {
        byte[] payload = "hello-clamav".getBytes(StandardCharsets.UTF_8);
        ByteArrayOutputStream framed = new ByteArrayOutputStream();
        ClamAvAdapter.writeInstream(new ByteArrayInputStream(payload), framed);

        byte[] bytes = framed.toByteArray();
        assertThat(new String(bytes, 0, 10, StandardCharsets.US_ASCII)).isEqualTo("zINSTREAM\0");
        int chunkLength = ByteBuffer.wrap(bytes, 10, 4).getInt();
        assertThat(chunkLength).isEqualTo(payload.length);
        assertThat(new String(bytes, 14, payload.length, StandardCharsets.UTF_8)).isEqualTo("hello-clamav");
        assertThat(ByteBuffer.wrap(bytes, 14 + payload.length, 4).getInt()).isZero();

        ScanResult clean = ClamAvAdapter.parseResponse("stream: OK");
        assertThat(clean.outcome()).isEqualTo(ScanOutcome.CLEAN);

        ScanResult infected = ClamAvAdapter.parseResponse("stream: Eicar-Signature FOUND");
        assertThat(infected.outcome()).isEqualTo(ScanOutcome.INFECTED);
        assertThat(infected.threatName()).isEqualTo("Eicar-Signature");

        ScanResult empty = ClamAvAdapter.parseResponse("");
        assertThat(empty.outcome()).isEqualTo(ScanOutcome.UNAVAILABLE);
    }

    @Test
    void returnsUnavailableWhenScannerPortIsClosed() {
        ClamAvAdapter adapter = new ClamAvAdapter("127.0.0.1", 59999, 300, 300);
        ScanResult result = adapter.scan(new ByteArrayInputStream("data".getBytes(StandardCharsets.UTF_8)));
        assertThat(result.outcome()).isEqualTo(ScanOutcome.UNAVAILABLE);
    }
}
