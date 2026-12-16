package com.musickh.payment;

import com.musickh.payment.service.DomainCoreService;
import com.musickh.payment.service.PaymentProcessingService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PaymentServiceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private DomainCoreService domainCoreService;
    @Autowired private PaymentProcessingService paymentService;

    private String hmacHex(String payload, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] raw = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte b : raw) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/payments/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("payment-service"));
    }

    @Test
    void verifiesHmacReplayProtectionAndIdempotentWebhookStateMachine() throws Exception {
        UUID userId = UUID.randomUUID();
        String ref = "mock-intent-" + userId;
        String secret = "test-webhook-secret";
        String body = "{\"ref\":\"" + ref + "\"}";
        paymentService.createIntent(userId, new BigDecimal("9.99"), "USD", "mock-test-adapter", ref);

        // Stale timestamp (>300s) rejected for replay protection
        long staleTs = Instant.now().getEpochSecond() - 600;
        String staleSig = hmacHex(staleTs + "." + body, secret);
        assertThrows(SecurityException.class, () ->
                paymentService.processVerifiedWebhook(ref, "SUCCEEDED", body, staleSig, staleTs, secret));

        // Bad signature rejected
        long nowTs = Instant.now().getEpochSecond();
        assertThrows(SecurityException.class, () ->
                paymentService.processVerifiedWebhook(ref, "SUCCEEDED", body, "badhex", nowTs, secret));

        // Valid webhook succeeds and duplicate delivery is idempotent
        String validSig = hmacHex(nowTs + "." + body, secret);
        var p1 = paymentService.processVerifiedWebhook(ref, "SUCCEEDED", body, validSig, nowTs, secret);
        assertEquals("SUCCEEDED", p1.getStatus());
        var p2 = paymentService.processVerifiedWebhook(ref, "SUCCEEDED", body, validSig, nowTs, secret);
        assertEquals("SUCCEEDED", p2.getStatus());

        // Valid refund transition works
        var p3 = paymentService.processVerifiedWebhook(ref, "REFUNDED", body, validSig, nowTs, secret);
        assertEquals("REFUNDED", p3.getStatus());
    }
}
