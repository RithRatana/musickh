package com.musickh.admin.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

@Component
public class InternalServiceAuthFilter extends OncePerRequestFilter {
    public static final String TOKEN_HEADER = "X-Internal-Token";
    public static final String ACTOR_ROLE_HEADER = "X-Actor-Role";

    private final String expectedToken;

    public InternalServiceAuthFilter(
            @Value("${musickh.security.internal-service-token}") String expectedToken
    ) {
        if (expectedToken == null || expectedToken.isBlank()) {
            throw new IllegalStateException("INTERNAL_SERVICE_TOKEN must be configured for admin-service");
        }
        this.expectedToken = expectedToken.trim();
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String provided = request.getHeader(TOKEN_HEADER);
        if (provided != null && MessageDigest.isEqual(
                expectedToken.getBytes(StandardCharsets.UTF_8),
                provided.getBytes(StandardCharsets.UTF_8)
        )) {
            String role = request.getHeader(ACTOR_ROLE_HEADER);
            String authority = (role == null || role.isBlank()) ? "ROLE_INTERNAL" : "ROLE_" + role.trim().toUpperCase();
            var auth = new UsernamePasswordAuthenticationToken("internal-gateway", null, List.of(new SimpleGrantedAuthority(authority)));
            SecurityContextHolder.getContext().setAuthentication(auth);
        }
        filterChain.doFilter(request, response);
    }
}
