package com.musickh.admin.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.admin.entity.AuditLogEntity;
import com.musickh.admin.entity.StudioControlPlaneConfigEntity;
import com.musickh.admin.repository.AuditLogRepository;
import com.musickh.admin.repository.StudioControlPlaneConfigRepository;
import com.musickh.admin.security.AdminPrincipal;
import com.musickh.admin.service.AdminCryptoService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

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
            "discord_oauth",
            "smtp_email",
            "cloudflare_r2",
            "runpod_gpu",
            "payment_gateway"
    );

    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final StudioControlPlaneConfigRepository configs;
    private final AdminCryptoService crypto;
    private final AuditLogRepository auditLogs;
    private final ObjectMapper objectMapper;

    public AdminIntegrationsVaultController(
            StudioControlPlaneConfigRepository configs,
            AdminCryptoService crypto,
            AuditLogRepository auditLogs,
            ObjectMapper objectMapper
    ) {
        this.configs = configs;
        this.crypto = crypto;
        this.auditLogs = auditLogs;
        this.objectMapper = objectMapper;
    }

    @GetMapping
    public Map<String, Object> listVault(@AuthenticationPrincipal AdminPrincipal actor) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (String provider : SUPPORTED_PROVIDERS) {
            items.add(buildProviderSafeView(provider));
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

        recordAudit(actor, "admin.integration_vault_updated", "integration", provider, request);
        return buildProviderSafeView(provider);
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
