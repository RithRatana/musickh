package com.musickh.admin.dto;

import jakarta.validation.constraints.*;
import java.util.UUID;

public final class AdminAuthDtos {
    private AdminAuthDtos() {}
    public record LoginRequest(@Email @NotBlank @Size(max = 320) String email, @NotBlank @Size(max = 200) String password,
                               String totpCode, String recoveryCode, boolean rememberSession) {}
    public record LoginResponse(boolean authenticated, boolean mfaRequired, boolean mfaEnrollmentRequired,
                                String adminId, String email, String displayName, String role, String csrfToken) {}
    public record RecoveryRequest(@Email @NotBlank @Size(max = 320) String email) {}
    public record ResetPasswordRequest(@NotBlank @Size(max = 512) String token, @NotBlank @Size(min = 12, max = 200) String password) {}
    public record MfaVerifyRequest(@NotBlank @Pattern(regexp = "\\d{6}") String code) {}
    public record MfaEnrollmentResponse(String secret, String otpauthUri) {}
    public record AccountResponse(UUID id, String email, String displayName, String status, boolean mfaRequired) {}
    public record AccountStatusRequest(@NotBlank @Pattern(regexp = "ACTIVE|SUSPENDED|DISABLED|INVITED") String status) {}
}
