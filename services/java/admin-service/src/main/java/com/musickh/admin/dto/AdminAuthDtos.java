package com.musickh.admin.dto;

import jakarta.validation.constraints.*;
import java.util.UUID;

public final class AdminAuthDtos {
    private AdminAuthDtos() {}
    public record LoginRequest(@Email @NotBlank String email, @NotBlank @Size(max = 200) String password,
                               String totpCode, String recoveryCode, boolean rememberSession) {}
    public record LoginResponse(boolean authenticated, boolean mfaRequired, boolean mfaEnrollmentRequired,
                                String adminId, String email, String displayName, String role) {}
    public record RecoveryRequest(@Email @NotBlank String email) {}
    public record ResetPasswordRequest(@NotBlank String token, @NotBlank @Size(min = 12, max = 200) String password) {}
    public record MfaVerifyRequest(@NotBlank @Pattern(regexp = "\\d{6}") String code) {}
    public record MfaEnrollmentResponse(String secret, String otpauthUri) {}
    public record AccountResponse(UUID id, String email, String displayName, String status, boolean mfaRequired) {}
    public record AccountStatusRequest(@NotBlank @Pattern(regexp = "ACTIVE|SUSPENDED|DISABLED|INVITED") String status) {}
}
