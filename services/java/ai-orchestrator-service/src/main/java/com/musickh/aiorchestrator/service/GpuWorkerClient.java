package com.musickh.aiorchestrator.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.aiorchestrator.config.GpuWorkerProperties;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.util.Map;
import java.util.UUID;

/** Authenticated, bounded HTTP boundary to the canonical apps/workers GPU server. */
@Service
public class GpuWorkerClient {
    private final RestClient client;
    private final GpuWorkerProperties properties;
    private final URI baseUri;
    private final ObjectMapper objectMapper;

    public GpuWorkerClient(RestClient gpuWorkerRestClient, GpuWorkerProperties properties, URI gpuWorkerBaseUri,
                           ObjectMapper objectMapper) {
        this.client = gpuWorkerRestClient;
        this.properties = properties;
        this.baseUri = gpuWorkerBaseUri;
        this.objectMapper = objectMapper;
    }

    public WorkerReadiness readiness(String correlationId) {
        requireConfigured();
        try {
            ResponseEntity<String> response = client.get()
                    .uri(baseUri.resolve("/ready"))
                    .headers(headers -> addHeaders(headers, correlationId))
                    .retrieve()
                    .toEntity(String.class);
            Map<String, Object> body = objectMapper.readValue(response.getBody() == null ? "{}" : response.getBody(),
                    new TypeReference<>() {});
            return new WorkerReadiness(Boolean.TRUE.equals(body.get("ready")), response.getStatusCode().value(), body);
        } catch (Exception ex) {
            throw new GpuWorkerUnavailableException("GPU worker readiness check failed", ex);
        }
    }

    public byte[] separate(AudioPayload audio, String engineName, String stemsMode, String correlationId) {
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        addFile(form, "audio", audio);
        form.add("engine_name", engineName);
        form.add("stems_mode", stemsMode);
        return postMultipart("/infer/separate", form, correlationId);
    }

    public byte[] rvc(AudioPayload audio, String modelPath, String indexPath, int pitchShift,
                      String language, String correlationId) {
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        addFile(form, "audio", audio);
        form.add("model_path", modelPath);
        form.add("index_path", indexPath == null ? "" : indexPath);
        form.add("pitch_shift", pitchShift);
        form.add("language", language);
        return postMultipart("/infer/rvc", form, correlationId);
    }

    public byte[] soulx(AudioPayload audio, AudioPayload reference, String modelPath, int pitchShift,
                        String correlationId) {
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        addFile(form, "audio", audio);
        addFile(form, "reference", reference);
        form.add("model_path", modelPath);
        form.add("pitch_shift", pitchShift);
        return postMultipart("/infer/soulx-svc", form, correlationId);
    }

    private byte[] postMultipart(String path, MultiValueMap<String, Object> form, String correlationId) {
        requireConfigured();
        try {
            return client.post()
                    .uri(baseUri.resolve(path))
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .headers(headers -> addHeaders(headers, correlationId))
                    .body(form)
                    .retrieve()
                    .onStatus(status -> true, (request, response) -> {
                        throw new GpuWorkerHttpException(response.getStatusCode().value(), response.getStatusText());
                    })
                    .body(byte[].class);
        } catch (GpuWorkerHttpException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new GpuWorkerUnavailableException("GPU worker request failed", ex);
        }
    }

    private void requireConfigured() {
        if (!properties.configured()) {
            throw new GpuWorkerUnavailableException("GPU worker URL, secret, and enablement are required.");
        }
    }

    private void addHeaders(org.springframework.http.HttpHeaders headers, String correlationId) {
        headers.set("X-Worker-Secret", properties.sharedSecret());
        headers.set("X-Correlation-Id", correlationId == null || correlationId.isBlank()
                ? UUID.randomUUID().toString() : correlationId);
    }

    private static void addFile(MultiValueMap<String, Object> form, String field, AudioPayload payload) {
        form.add(field, new ByteArrayResource(payload.bytes()) {
            @Override public String getFilename() { return payload.filename(); }
        });
    }

    public record AudioPayload(String filename, byte[] bytes, MediaType contentType) {
        public AudioPayload {
            if (filename == null || filename.isBlank() || bytes == null || bytes.length == 0) {
                throw new IllegalArgumentException("Audio payload must have a filename and non-empty bytes.");
            }
        }
    }

    public record WorkerReadiness(boolean ready, int statusCode, Map<String, Object> details) {}

    public static class GpuWorkerUnavailableException extends RuntimeException {
        public GpuWorkerUnavailableException(String message) { super(message); }
        public GpuWorkerUnavailableException(String message, Throwable cause) { super(message, cause); }
    }

    public static class GpuWorkerHttpException extends RuntimeException {
        public GpuWorkerHttpException(int status, String message) { super("GPU worker HTTP " + status + ": " + message); }
    }
}
