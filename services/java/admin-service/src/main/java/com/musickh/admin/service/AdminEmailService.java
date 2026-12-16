package com.musickh.admin.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;

@Service
public class AdminEmailService {
    private final String from;
    private final String adminUrl;
    private final RestClient resend;
    private final boolean configured;

    public AdminEmailService(
            @Value("${musickh.email.resend-api-key:}") String apiKey,
            @Value("${musickh.email.from:}") String from,
            @Value("${musickh.admin.url:http://admin.localhost:3000}") String adminUrl,
            RestClient.Builder restClientBuilder
    ) {
        this.from = from;
        this.adminUrl = adminUrl;
        this.configured = apiKey != null && !apiKey.isBlank()
                && from != null && !from.isBlank()
                && adminUrl != null && !adminUrl.isBlank();
        this.resend = restClientBuilder
                .baseUrl("https://api.resend.com")
                .defaultHeader("Authorization", "Bearer " + apiKey)
                .build();
    }

    public boolean isConfigured() {
        return configured;
    }

    public void sendPasswordReset(String recipient, String resetLink) {
        if (!isConfigured()) {
            throw new IllegalStateException("Admin email delivery is not configured.");
        }
        String text = "A password reset was requested for your MusicKH AI Admin account. "
                + "Use this one-time link within 15 minutes:\n\n" + resetLink
                + "\n\nIf you did not request this, you can ignore this email.";
        String html = "<p>A password reset was requested for your MusicKH AI Admin account.</p>"
                + "<p><a href=\"" + escapeHtml(resetLink) + "\">Reset your password</a></p>"
                + "<p>This one-time link expires in 15 minutes. If you did not request this, ignore this email.</p>";
        try {
            resend.post()
                    .uri("/emails")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new ResendEmail(from, List.of(recipient), "MusicKH AI Admin password reset", html, text))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException exception) {
            throw new EmailDeliveryException();
        }
    }

    public String resetPageUrl(String rawToken) {
        String baseUrl = adminUrl.replaceAll("/+$", "");
        return baseUrl + "/admin/login/reset-password?token="
                + org.springframework.web.util.UriUtils.encodeQueryParam(
                        rawToken, java.nio.charset.StandardCharsets.UTF_8);
    }

    private static String escapeHtml(String value) {
        return value.replace("&", "&amp;").replace("\"", "&quot;")
                .replace("<", "&lt;").replace(">", "&gt;");
    }

    private record ResendEmail(String from, List<String> to, String subject, String html, String text) {}

    public static final class EmailDeliveryException extends RuntimeException {
        public EmailDeliveryException() {
            super("Admin email delivery failed.");
        }
    }
}
