package com.musickh.admin.service;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class AdminEmailServiceTests {
    @Test
    void sendsPasswordResetThroughResendWithoutReturningTheRawToken() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        AdminEmailService service = new AdminEmailService(
                "test-only-key",
                "MusicKH AI <noreply@example.test>",
                "http://admin.localhost:3000",
                builder);
        String resetLink = "http://admin.localhost:3000/admin/login/reset-password?token=one-time-test-token";

        assertTrue(service.isConfigured());
        server.expect(requestTo("https://api.resend.com/emails"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer test-only-key"))
                .andExpect(content().string(org.hamcrest.Matchers.containsString(resetLink)))
                .andRespond(withSuccess("{\"id\":\"test-email-id\"}", MediaType.APPLICATION_JSON));

        service.sendPasswordReset("admin@example.test", resetLink);
        server.verify();
    }
}
