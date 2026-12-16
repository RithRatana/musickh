package com.musickh.admin.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.admin.entity.AuditLogEntity;
import com.musickh.admin.entity.StudioControlPlaneConfigEntity;
import com.musickh.admin.repository.AuditLogRepository;
import com.musickh.admin.repository.StudioControlPlaneConfigRepository;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminCryptoService;
import com.musickh.admin.service.AdminCustomerBridgeService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Encrypted Integrations Vault backed by Admin Neon PostgreSQL (AES-256-GCM).
 * Serves /api/v1/admin/extended/integrations-vault/* for AdminIntegrationsVaultView.
 * Strictly isolated from Customer DB; payment_gateway activation is disabled by policy.
 */
@RestController
@RequestMapping("/api/v1/admin/extended/integrations-vault")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminIntegrationsVaultController {

    public static final String PROVIDER_PREFIX = "vault:provider:";
    public static final String CUSTOM_PREFIX = "vault:custom:";

    private static final List<String> SUPPORTED_PROVIDERS = List.of(
            "google_oauth",
            "facebook_oauth",
            "apple_oauth",
            "discord_oauth",
            "smtp_email",
            "cloudflare_r2",
            "runpod_gpu",
            "huggingface_hub",
            "telegram_bot",
            "cloudflare_turnstile",
            "payment_gateway"
    );

    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final StudioControlPlaneConfigRepository configs;
    private final AdminCryptoService crypto;
    private final AuditLogRepository auditLogs;
    private final ObjectMapper objectMapper;
    private final AdminCustomerBridgeService customerBridge;

    public AdminIntegrationsVaultController(
            StudioControlPlaneConfigRepository configs,
            AdminCryptoService crypto,
            AuditLogRepository auditLogs,
            ObjectMapper objectMapper,
            AdminCustomerBridgeService customerBridge
    ) {
        this.configs = configs;
        this.crypto = crypto;
        this.auditLogs = auditLogs;
        this.objectMapper = objectMapper;
        this.customerBridge = customerBridge;
    }

    @GetMapping
    public Map<String, Object> listVault(@AuthenticationPrincipal AdminPrincipal actor) {
        Map<String, Map<String, Object>> customerByProvider = new LinkedHashMap<>();
        if (customerBridge.isConfigured()) {
            try {
                Map<String, Object> remote = customerBridge.get("/integrations-vault", null, actor);
                Object rawItems = remote.get("items");
                if (rawItems instanceof List<?> list) {
                    for (Object entry : list) {
                        if (entry instanceof Map<?, ?> m && m.get("provider") != null) {
                            Map<String, Object> converted = new LinkedHashMap<>();
                            m.forEach((k, v) -> converted.put(String.valueOf(k), v));
                            customerByProvider.put(String.valueOf(m.get("provider")), converted);
                        }
                    }
                }
            } catch (Exception ignored) {
                // Keep resilient if Customer API is temporarily unreachable
            }
        }

        List<Map<String, Object>> items = new ArrayList<>();
        for (String provider : SUPPORTED_PROVIDERS) {
            Map<String, Object> local = buildProviderSafeView(provider);
            Map<String, Object> remote = customerByProvider.get(provider);
            if (!Boolean.TRUE.equals(local.get("configured")) && remote != null && Boolean.TRUE.equals(remote.get("configured"))) {
                items.add(remote);
            } else {
                items.add(local);
            }
        }

        List<Map<String, Object>> customItems = new ArrayList<>();
        try {
            for (StudioControlPlaneConfigEntity entity : configs.findAll()) {
                if (entity.getConfigKey() != null && entity.getConfigKey().startsWith(CUSTOM_PREFIX)) {
                    Map<String, Object> parsed = readJsonMap(entity.getConfigJson());
                    customItems.add(buildCustomSafeView(
                            entity.getConfigKey().substring(CUSTOM_PREFIX.length()),
                            parsed,
                            entity
                    ));
                }
            }
        } catch (Exception ignored) {
            // Keep resilient if config table cannot be scanned
        }

        boolean canEdit = actor != null && "SUPER_ADMIN".equalsIgnoreCase(actor.role());
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("custom_items", customItems);
        resp.put("can_edit", canEdit);
        return resp;
    }

    @PutMapping("/{provider}")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN')")
    public Map<String, Object> saveProvider(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable String provider,
            @RequestBody Map<String, Object> payload,
            HttpServletRequest request
    ) {
        if (!SUPPORTED_PROVIDERS.contains(provider)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unsupported integration provider.");
        }

        boolean enabled = Boolean.TRUE.equals(payload.get("enabled"));
        if ("payment_gateway".equals(provider) && enabled) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment gateway activation is disabled by platform policy."
            );
        }

        Map<String, String> publicFields = toStringMap(payload.get("public"));
        Map<String, String> incomingSecrets = toStringMap(payload.get("secrets"));

        String key = PROVIDER_PREFIX + provider;
        StudioControlPlaneConfigEntity existingEntity = configs.findById(key).orElse(null);
        Map<String, Object> existingData = existingEntity != null ? readJsonMap(existingEntity.getConfigJson()) : Map.of();
        Map<String, String> existingEncrypted = toStringMap(existingData.get("encrypted_secrets"));
        Map<String, String> existingHints = toStringMap(existingData.get("secret_hints"));

        Map<String, String> nextEncrypted = new LinkedHashMap<>(existingEncrypted);
        Map<String, String> nextHints = new LinkedHashMap<>(existingHints);

        for (Map.Entry<String, String> entry : incomingSecrets.entrySet()) {
            String field = entry.getKey();
            String rawVal = entry.getValue() == null ? "" : entry.getValue().trim();
            if (!rawVal.isEmpty()) {
                nextEncrypted.put(field, encryptValue(rawVal));
                nextHints.put(field, maskSecret(rawVal));
            }
        }

        Map<String, Object> stored = new LinkedHashMap<>();
        stored.put("provider", provider);
        stored.put("enabled", enabled);
        stored.put("public", publicFields);
        stored.put("encrypted_secrets", nextEncrypted);
        stored.put("secret_hints", nextHints);
        stored.put("updated_at", Instant.now().toString());
        stored.put("updated_by", actor != null ? actor.email() : "super_admin");

        StudioControlPlaneConfigEntity entity = existingEntity != null ? existingEntity : new StudioControlPlaneConfigEntity();
        entity.setConfigKey(key);
        entity.setActiveVersion(existingEntity != null ? existingEntity.getActiveVersion() + 1 : 1);
        entity.setUpdatedBy(actor != null ? actor.email() : "super_admin");
        entity.setUpdatedAt(Instant.now());
        entity.setConfigJson(writeJson(stored));
        configs.save(entity);

        if (customerBridge.isConfigured()) {
            Map<String, Object> bridgePayload = new LinkedHashMap<>();
            bridgePayload.put("enabled", enabled);
            bridgePayload.put("public", publicFields);

            Map<String, String> bridgeSecrets = new LinkedHashMap<>();
            for (Map.Entry<String, String> entry : nextEncrypted.entrySet()) {
                if (entry.getKey() != null && entry.getValue() != null) {
                    try {
                        bridgeSecrets.put(entry.getKey(), crypto.decryptMfaSecret(entry.getValue()));
                    } catch (Exception ignored) {
                        // A bridge sync must not serialize or log encrypted ciphertext.
                    }
                }
            }
            bridgePayload.put("secrets", bridgeSecrets);

            try {
                Map<String, Object> syncResult = customerBridge.put("/integrations-vault/" + provider, bridgePayload, actor);
                boolean syncConfigured = Boolean.TRUE.equals(syncResult.get("configured"));
                String syncSource = String.valueOf(syncResult.getOrDefault("source", "not_configured"));
                if (!syncConfigured || !"dashboard".equals(syncSource)) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_GATEWAY,
                            "Customer API did not resolve the saved vault row as dashboard configuration."
                    );
                }
            } catch (ResponseStatusException ex) {
                throw ex;
            } catch (Exception ex) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Saved in Admin vault, but Customer API vault synchronization failed."
                );
            }
        }

        recordAudit(actor, "admin.integration_vault_updated", "integration", provider, request);
        Map<String, Object> safeView = new LinkedHashMap<>(buildProviderSafeView(provider));
        safeView.put("customer_vault_sync", customerBridge.isConfigured() ? "verified" : "not_configured");
        return safeView;
    }

    @PostMapping("/test-r2")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public Map<String, Object> testR2Storage(
            @AuthenticationPrincipal AdminPrincipal actor,
            @RequestBody(required = false) Map<String, Object> payload
    ) {
        if (customerBridge.isConfigured()) {
            try {
                return customerBridge.post("/integrations-vault/test-r2", Map.of(), actor);
            } catch (Exception ex) {
                Map<String, Object> out = new LinkedHashMap<>();
                out.put("connected", false);
                out.put("configured", false);
                out.put("source", "admin_vault_bridge_unavailable");
                out.put("detail", "Customer API R2 test bridge unavailable.");
                out.put("objects", List.of());
                return out;
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("connected", false);
        out.put("configured", false);
        out.put("source", "not_configured");
        out.put("detail", "Customer API bridge is not configured.");
        out.put("objects", List.of());
        return out;
    }

    @PostMapping("/test-gpu")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public Map<String, Object> testGpuWorker(
            @AuthenticationPrincipal AdminPrincipal actor,
            @RequestBody(required = false) Map<String, Object> payload
    ) {
        Map<String, Object> safeBody = payload != null ? payload : Map.of();
        if (customerBridge.isConfigured()) {
            try {
                return customerBridge.post("/integrations-vault/test-gpu", safeBody, actor);
            } catch (Exception ignored) {
                // Fallback to direct probe below
            }
        }

        String rawUrl = safeBody.get("worker_url") != null ? safeBody.get("worker_url").toString().trim() : "";
        String sharedSecret = safeBody.get("shared_secret") != null ? safeBody.get("shared_secret").toString().trim() : "";
        if (rawUrl.isEmpty() || sharedSecret.isEmpty()) {
            Optional<StudioControlPlaneConfigEntity> opt = configs.findById(PROVIDER_PREFIX + "runpod_gpu");
            if (opt.isPresent()) {
                Map<String, Object> data = readJsonMap(opt.get().getConfigJson());
                if (rawUrl.isEmpty()) {
                    Map<String, String> pub = toStringMap(data.get("public"));
                    if (pub.get("worker_url") != null) rawUrl = pub.get("worker_url").trim();
                }
                if (sharedSecret.isEmpty()) {
                    Map<String, String> enc = toStringMap(data.get("encrypted_secrets"));
                    String encSecret = enc.get("shared_secret");
                    if (encSecret != null && !encSecret.isBlank()) {
                        try {
                            sharedSecret = crypto.decryptMfaSecret(encSecret);
                        } catch (Exception ignored) {
                        }
                    }
                }
            }
        }
        while (rawUrl.endsWith("/")) rawUrl = rawUrl.substring(0, rawUrl.length() - 1);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("worker_url", rawUrl);
        if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) {
            out.put("healthy", false);
            out.put("ready", false);
            out.put("latency_ms", null);
            out.put("cuda_available", null);
            out.put("gpu_name", null);
            out.put("models_loaded", null);
            out.put("detail", "GPU Worker URL is not configured or must start with http(s)://");
            return out;
        }

        HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
        boolean healthy = false;
        boolean ready = false;
        Integer healthStatus = null;
        Integer readyStatus = null;
        Boolean cudaAvailable = null;
        String gpuName = null;
        Object modelsLoaded = null;
        List<String> errors = new ArrayList<>();
        long startNanos = System.nanoTime();

        try {
            HttpRequest.Builder hb = HttpRequest.newBuilder().uri(URI.create(rawUrl + "/health")).timeout(Duration.ofSeconds(6)).GET();
            if (!sharedSecret.isEmpty()) hb.header("X-Worker-Secret", sharedSecret);
            HttpResponse<String> hr = client.send(hb.build(), HttpResponse.BodyHandlers.ofString());
            healthStatus = hr.statusCode();
            healthy = healthStatus >= 200 && healthStatus < 300;
            if (healthy && hr.body() != null && !hr.body().isBlank()) {
                try {
                    Map<String, Object> hJson = readJsonMap(hr.body());
                    if (hJson.containsKey("cuda_available")) cudaAvailable = Boolean.TRUE.equals(hJson.get("cuda_available"));
                    if (hJson.get("gpu_name") != null) gpuName = String.valueOf(hJson.get("gpu_name"));
                    if (hJson.containsKey("models_loaded")) modelsLoaded = hJson.get("models_loaded");
                } catch (Exception ignored) {
                }
            } else if (!healthy) {
                errors.add("/health returned HTTP " + healthStatus);
            }
        } catch (Exception ex) {
            errors.add("/health failed: " + ex.getMessage());
        }

        try {
            HttpRequest.Builder rb = HttpRequest.newBuilder().uri(URI.create(rawUrl + "/ready")).timeout(Duration.ofSeconds(6)).GET();
            if (!sharedSecret.isEmpty()) rb.header("X-Worker-Secret", sharedSecret);
            HttpResponse<String> rr = client.send(rb.build(), HttpResponse.BodyHandlers.ofString());
            readyStatus = rr.statusCode();
            ready = readyStatus >= 200 && readyStatus < 300;
            if (ready && rr.body() != null && !rr.body().isBlank()) {
                try {
                    Map<String, Object> rJson = readJsonMap(rr.body());
                    if (rJson.containsKey("ready")) ready = Boolean.TRUE.equals(rJson.get("ready"));
                    if (rJson.containsKey("cuda_available")) cudaAvailable = Boolean.TRUE.equals(rJson.get("cuda_available"));
                    if (rJson.get("gpu_name") != null) gpuName = String.valueOf(rJson.get("gpu_name"));
                    if (rJson.containsKey("models_loaded")) modelsLoaded = rJson.get("models_loaded");
                } catch (Exception ignored) {
                }
            } else if (!ready) {
                errors.add("/ready returned HTTP " + readyStatus);
            }
        } catch (Exception ex) {
            errors.add("/ready failed: " + ex.getMessage());
        }

        long latencyMs = Math.max(1L, (System.nanoTime() - startNanos) / 1_000_000L);
        out.put("healthy", healthy);
        out.put("ready", ready);
        out.put("health_status", healthStatus);
        out.put("ready_status", readyStatus);
        out.put("latency_ms", latencyMs);
        out.put("cuda_available", cudaAvailable);
        out.put("gpu_name", gpuName);
        out.put("models_loaded", modelsLoaded);
        out.put("detail", (healthy && ready) ? "GPU Worker /health and /ready checks passed." : String.join("; ", errors));
        return out;
    }

    @DeleteMapping("/{provider}")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN')")
    public Map<String, Object> clearProvider(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable String provider,
            HttpServletRequest request
    ) {
        if (!SUPPORTED_PROVIDERS.contains(provider)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unsupported integration provider.");
        }
        String key = PROVIDER_PREFIX + provider;
        if (configs.existsById(key)) {
            configs.deleteById(key);
        }
        if (customerBridge.isConfigured()) {
            try {
                customerBridge.delete("/integrations-vault/" + provider, actor);
            } catch (Exception ignored) {
                // Best-effort sync
            }
        }
        recordAudit(actor, "admin.integration_vault_cleared", "integration", provider, request);
        return buildProviderSafeView(provider);
    }

    @PostMapping("/custom")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN')")
    public Map<String, Object> saveCustomService(
            @AuthenticationPrincipal AdminPrincipal actor,
            @RequestBody Map<String, Object> payload,
            HttpServletRequest request
    ) {
        String name = String.valueOf(payload.getOrDefault("name", "")).trim();
        if (name.length() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Service name must be at least 2 characters.");
        }
        String requestedSlug = payload.get("slug") == null ? "" : String.valueOf(payload.get("slug")).trim();
        String slug = (requestedSlug.isEmpty() ? name : requestedSlug)
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9_-]+", "-")
                .replaceAll("^-+|-+$", "");
        if (slug.isEmpty()) {
            slug = "service-" + System.currentTimeMillis();
        }

        String key = CUSTOM_PREFIX + slug;
        StudioControlPlaneConfigEntity existingEntity = configs.findById(key).orElse(null);
        Map<String, Object> existingData = existingEntity != null ? readJsonMap(existingEntity.getConfigJson()) : Map.of();

        String rawSecret = String.valueOf(payload.getOrDefault("api_secret", "")).trim();
        String encryptedSecret = existingData.get("encrypted_secret") != null
                ? String.valueOf(existingData.get("encrypted_secret"))
                : "";
        String secretHint = existingData.get("secret_hint") != null
                ? String.valueOf(existingData.get("secret_hint"))
                : null;
        if (!rawSecret.isEmpty()) {
            encryptedSecret = encryptValue(rawSecret);
            secretHint = maskSecret(rawSecret);
        }

        String category = String.valueOf(payload.getOrDefault("category", "other")).trim();
        boolean enabled = !Boolean.FALSE.equals(payload.get("enabled"));
        if ("payment".equalsIgnoreCase(category) && enabled) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment service activation is disabled by platform policy."
            );
        }

        Map<String, Object> stored = new LinkedHashMap<>();
        stored.put("slug", slug);
        stored.put("name", name);
        stored.put("category", category);
        stored.put("endpoint_url", String.valueOf(payload.getOrDefault("endpoint_url", "")).trim());
        stored.put("public_key", String.valueOf(payload.getOrDefault("public_key", "")).trim());
        stored.put("notes", String.valueOf(payload.getOrDefault("notes", "")).trim());
        stored.put("enabled", enabled);
        stored.put("encrypted_secret", encryptedSecret);
        stored.put("secret_hint", secretHint);
        stored.put("updated_at", Instant.now().toString());
        stored.put("updated_by", actor != null ? actor.email() : "super_admin");

        StudioControlPlaneConfigEntity entity = existingEntity != null ? existingEntity : new StudioControlPlaneConfigEntity();
        entity.setConfigKey(key);
        entity.setActiveVersion(existingEntity != null ? existingEntity.getActiveVersion() + 1 : 1);
        entity.setUpdatedBy(actor != null ? actor.email() : "super_admin");
        entity.setUpdatedAt(Instant.now());
        entity.setConfigJson(writeJson(stored));
        configs.save(entity);

        recordAudit(actor, "admin.custom_service_saved", "custom_service", slug, request);
        return buildCustomSafeView(slug, stored, entity);
    }

    @DeleteMapping("/custom/{slug}")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN')")
    public Map<String, Object> deleteCustomService(
            @AuthenticationPrincipal AdminPrincipal actor,
            @PathVariable String slug,
            HttpServletRequest request
    ) {
        String safeSlug = slug.replaceAll("[^a-zA-Z0-9_-]", "");
        String key = CUSTOM_PREFIX + safeSlug;
        if (!configs.existsById(key)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Custom service not found.");
        }
        configs.deleteById(key);
        recordAudit(actor, "admin.custom_service_deleted", "custom_service", safeSlug, request);
        return Map.of("deleted", true, "slug", safeSlug);
    }

    private Map<String, Object> buildProviderSafeView(String provider) {
        Optional<StudioControlPlaneConfigEntity> opt = configs.findById(PROVIDER_PREFIX + provider);
        if (opt.isPresent()) {
            StudioControlPlaneConfigEntity entity = opt.get();
            Map<String, Object> data = readJsonMap(entity.getConfigJson());
            Map<String, String> pub = toStringMap(data.get("public"));
            Map<String, String> hints = toStringMap(data.get("secret_hints"));
            boolean hasAnyPublic = pub.values().stream().anyMatch(v -> v != null && !v.isBlank());
            boolean hasAnySecret = hints.values().stream().anyMatch(v -> v != null && !v.isBlank());
            boolean configured = hasAnyPublic || hasAnySecret;
            boolean enabled = !"payment_gateway".equals(provider) && Boolean.TRUE.equals(data.get("enabled"));

            Map<String, Object> view = new LinkedHashMap<>();
            view.put("provider", provider);
            view.put("enabled", enabled);
            view.put("configured", configured);
            view.put("source", configured ? "dashboard" : "not_configured");
            view.put("public", pub);
            view.put("secret_hints", hints);
            view.put("updated_at", entity.getUpdatedAt() != null ? entity.getUpdatedAt().toString() : null);
            view.put("updated_by", entity.getUpdatedBy());
            return view;
        }

        Map<String, Object> empty = new LinkedHashMap<>();
        empty.put("provider", provider);
        empty.put("enabled", false);
        empty.put("configured", false);
        empty.put("source", "not_configured");
        empty.put("public", Map.of());
        empty.put("secret_hints", Map.of());
        empty.put("updated_at", null);
        empty.put("updated_by", null);
        return empty;
    }

    private Map<String, Object> buildCustomSafeView(
            String slug,
            Map<String, Object> data,
            StudioControlPlaneConfigEntity entity
    ) {
        String endpoint = String.valueOf(data.getOrDefault("endpoint_url", ""));
        String publicKey = String.valueOf(data.getOrDefault("public_key", ""));
        String hint = data.get("secret_hint") != null ? String.valueOf(data.get("secret_hint")) : null;
        boolean configured = !endpoint.isBlank() || !publicKey.isBlank() || (hint != null && !hint.isBlank());

        Map<String, Object> view = new LinkedHashMap<>();
        view.put("slug", slug);
        view.put("name", String.valueOf(data.getOrDefault("name", slug)));
        view.put("category", String.valueOf(data.getOrDefault("category", "other")));
        view.put("enabled", Boolean.TRUE.equals(data.get("enabled")));
        view.put("endpoint_url", endpoint);
        view.put("public_key", publicKey);
        view.put("notes", String.valueOf(data.getOrDefault("notes", "")));
        view.put("secret_hint", hint);
        view.put("configured", configured);
        view.put("updated_at", entity.getUpdatedAt() != null ? entity.getUpdatedAt().toString() : null);
        view.put("updated_by", entity.getUpdatedBy());
        return view;
    }

    private String encryptValue(String raw) {
        try {
            return crypto.encryptMfaSecret(raw);
        } catch (IllegalStateException ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AES-256-GCM vault key (ADMIN_MFA_ENCRYPTION_KEY) is not configured on admin-service."
            );
        }
    }

    private String maskSecret(String raw) {
        if (raw == null || raw.isBlank()) return null;
        if (raw.length() <= 4) return "••••";
        return "••••" + raw.substring(raw.length() - 4);
    }

    private void recordAudit(
            AdminPrincipal actor,
            String action,
            String targetType,
            String targetId,
            HttpServletRequest request
    ) {
        try {
            AuditLogEntity log = new AuditLogEntity();
            if (actor != null) {
                log.setActorAdminId(actor.adminId());
            }
            log.setAction(action);
            log.setTargetType(targetType);
            log.setTargetId(targetId);
            log.setIpAddress(request != null ? request.getRemoteAddr() : null);
            log.setOutcome("SUCCESS");
            log.setEventHash(crypto.sha256(action + ":" + targetId + ":" + Instant.now().toEpochMilli()));
            auditLogs.save(log);
        } catch (Exception ignored) {
            // Do not fail vault save if audit write encounters transient error
        }
    }

    private Map<String, Object> readJsonMap(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            return objectMapper.readValue(json, MAP_TYPE);
        } catch (Exception ignored) {
            return Map.of();
        }
    }

    private String writeJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to serialize vault payload.");
        }
    }

    private Map<String, String> toStringMap(Object raw) {
        Map<String, String> out = new LinkedHashMap<>();
        if (raw instanceof Map<?, ?> m) {
            for (Map.Entry<?, ?> e : m.entrySet()) {
                if (e.getKey() != null && e.getValue() != null) {
                    out.put(String.valueOf(e.getKey()), String.valueOf(e.getValue()));
                }
            }
        }
        return out;
    }
}
