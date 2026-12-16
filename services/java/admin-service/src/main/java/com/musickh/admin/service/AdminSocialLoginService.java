package com.musickh.admin.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.musickh.admin.entity.StudioControlPlaneConfigEntity;
import com.musickh.admin.entity.StudioControlPlaneVersionEntity;
import com.musickh.admin.repository.StudioControlPlaneConfigRepository;
import com.musickh.admin.repository.StudioControlPlaneVersionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

@Service
public class AdminSocialLoginService {
    public static final String CONFIG_KEY = "social_login_providers";

    private final StudioControlPlaneConfigRepository configRepository;
    private final StudioControlPlaneVersionRepository versionRepository;
    private final AdminStepUpService stepUpService;
    private final AdminRbacGovernanceService auditService;
    private final ObjectMapper objectMapper;
    private final AtomicReference<SocialLoginAdminConfigDto> cache = new AtomicReference<>();

    public AdminSocialLoginService(
            StudioControlPlaneConfigRepository configRepository,
            StudioControlPlaneVersionRepository versionRepository,
            AdminStepUpService stepUpService,
            AdminRbacGovernanceService auditService,
            ObjectMapper objectMapper
    ) {
        this.configRepository = configRepository;
        this.versionRepository = versionRepository;
        this.stepUpService = stepUpService;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public SocialLoginAdminConfigDto getAdminConfig() {
        SocialLoginAdminConfigDto cached = cache.get();
        if (cached != null) {
            return cached;
        }
        SocialLoginAdminConfigDto loaded = loadFromDatabase();
        cache.compareAndSet(null, loaded);
        return loaded;
    }

    @Transactional(readOnly = true)
    public PublicSocialLoginDto getPublicAvailability() {
        SocialLoginAdminConfigDto cfg = getAdminConfig();
        return new PublicSocialLoginDto(cfg.google(), cfg.apple());
    }

    @Transactional
    public SocialLoginAdminConfigDto updateConfig(
            UUID actorId,
            UUID sessionId,
            String actorEmail,
            String mfaCode,
            ProviderSetting google,
            ProviderSetting apple,
            String reason,
            String ipAddress
    ) {
        stepUpService.requireFreshMfa(actorId, sessionId, mfaCode, ipAddress);

        if (google == null || apple == null) {
            throw new IllegalArgumentException("Both google and apple provider settings are required.");
        }
        String cleanReason = (reason == null || reason.isBlank())
                ? "Updated social login provider availability"
                : reason.trim();

        ProvidersPayload payload = new ProvidersPayload(google.normalized(), apple.normalized());
        String serialized;
        try {
            serialized = objectMapper.writeValueAsString(payload);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to serialize social login provider configuration.");
        }

        StudioControlPlaneConfigEntity config = configRepository.findById(CONFIG_KEY).orElse(null);
        int nextVersion = 1;
        if (config == null) {
            config = new StudioControlPlaneConfigEntity();
            config.setConfigKey(CONFIG_KEY);
        } else {
            nextVersion = config.getActiveVersion() + 1;
        }
        String updatedBy = actorEmail != null && !actorEmail.isBlank() ? actorEmail : actorId.toString();
        Instant now = Instant.now();
        config.setActiveVersion(nextVersion);
        config.setConfigJson(serialized);
        config.setUpdatedBy(updatedBy);
        config.setUpdatedAt(now);
        configRepository.save(config);

        StudioControlPlaneVersionEntity version = new StudioControlPlaneVersionEntity();
        version.setId(UUID.randomUUID().toString());
        version.setConfigKey(CONFIG_KEY);
        version.setVersionNumber(nextVersion);
        version.setConfigJson(serialized);
        version.setChangeReason(cleanReason);
        version.setChangedBy(updatedBy);
        version.setCreatedAt(now);
        versionRepository.save(version);

        auditService.recordAudit(
                actorId,
                "admin.auth_settings.social_login.updated",
                "studio_control_plane_configs",
                CONFIG_KEY + "@v" + nextVersion,
                ipAddress
        );

        SocialLoginAdminConfigDto updated = new SocialLoginAdminConfigDto(
                payload.google(), payload.apple(), nextVersion, updatedBy, now
        );
        cache.set(updated);
        return updated;
    }

    public void evictCache() {
        cache.set(null);
    }

    private SocialLoginAdminConfigDto loadFromDatabase() {
        StudioControlPlaneConfigEntity config = configRepository.findById(CONFIG_KEY).orElse(null);
        if (config == null) {
            ProviderSetting defaults = ProviderSetting.defaults();
            return new SocialLoginAdminConfigDto(defaults, defaults, 1, "system-default", Instant.now());
        }
        try {
            ProvidersPayload parsed = objectMapper.readValue(config.getConfigJson(), ProvidersPayload.class);
            ProviderSetting google = parsed.google() != null ? parsed.google().normalized() : ProviderSetting.defaults();
            ProviderSetting apple = parsed.apple() != null ? parsed.apple().normalized() : ProviderSetting.defaults();
            return new SocialLoginAdminConfigDto(
                    google, apple, config.getActiveVersion(), config.getUpdatedBy(), config.getUpdatedAt()
            );
        } catch (Exception ex) {
            ProviderSetting defaults = ProviderSetting.defaults();
            return new SocialLoginAdminConfigDto(
                    defaults, defaults, config.getActiveVersion(), config.getUpdatedBy(), config.getUpdatedAt()
            );
        }
    }

    public record ProviderSetting(
            boolean enabled,
            boolean showButton,
            boolean allowLogin,
            boolean allowSignUp
    ) {
        public static ProviderSetting defaults() {
            return new ProviderSetting(true, true, true, true);
        }

        public ProviderSetting normalized() {
            if (!enabled) {
                return new ProviderSetting(false, false, false, false);
            }
            return new ProviderSetting(true, showButton, allowLogin, allowSignUp);
        }
    }

    public record ProvidersPayload(ProviderSetting google, ProviderSetting apple) {}

    public record PublicSocialLoginDto(ProviderSetting google, ProviderSetting apple) {}

    public record SocialLoginAdminConfigDto(
            ProviderSetting google,
            ProviderSetting apple,
            int version,
            String updatedBy,
            Instant updatedAt
    ) {}
}
