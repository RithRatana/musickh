package com.musickh.payment.service;

import com.musickh.payment.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "payment-service",
                "UP",
                "1.0.0",
                List.of("payments"),
                Instant.now()
        );
    }

    public boolean verifyHmacSignature(String payload, String expectedHex, String secret) {
        if (payload == null || expectedHex == null || secret == null || secret.isBlank()) {
            return false;
        }
        try {
            javax.crypto.Mac mac = javax.crypto.Mac.getInstance("HmacSHA256");
            mac.init(new javax.crypto.spec.SecretKeySpec(secret.getBytes(java.nio.charset.StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(payload.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : raw) {
                sb.append(String.format("%02x", b));
            }
            return java.security.MessageDigest.isEqual(
                    sb.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8),
                    expectedHex.toLowerCase().getBytes(java.nio.charset.StandardCharsets.UTF_8)
            );
        } catch (Exception e) {
            return false;
        }
    }
}
