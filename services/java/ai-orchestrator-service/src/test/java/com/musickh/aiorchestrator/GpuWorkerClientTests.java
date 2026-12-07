package com.musickh.aiorchestrator;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.aiorchestrator.config.GpuWorkerProperties;
import com.musickh.aiorchestrator.service.GpuWorkerClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.net.URI;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class GpuWorkerClientTests {
    @Test
    void readinessUsesWorkerSecretAndCorrelationId() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        GpuWorkerClient client = new GpuWorkerClient(
                builder.build(),
                new GpuWorkerProperties("http://gpu.internal", "secret", 1000, 1000, true),
                URI.create("http://gpu.internal"),
                new ObjectMapper());

        server.expect(requestTo("http://gpu.internal/ready"))
                .andExpect(header("X-Worker-Secret", "secret"))
                .andExpect(header("X-Correlation-Id", "corr-1"))
                .andRespond(withSuccess("{\"ready\":true,\"checks\":{\"cuda_available\":true}}", MediaType.APPLICATION_JSON));

        var result = client.readiness("corr-1");
        assertTrue(result.ready());
        assertEquals(200, result.statusCode());
        server.verify();
    }

    @Test
    void missingSecretFailsClosedBeforeNetworkRequest() {
        var client = new GpuWorkerClient(
                RestClient.builder().build(),
                new GpuWorkerProperties("http://gpu.internal", "", 1000, 1000, true),
                URI.create("http://gpu.internal"),
                new ObjectMapper());

        assertThrows(GpuWorkerClient.GpuWorkerUnavailableException.class, () -> client.readiness("corr-2"));
    }
}
