package com.musickh.admin.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {
    private final InternalServiceAuthFilter internalServiceAuthFilter;
    private final AdminSessionAuthFilter adminSessionAuthFilter;
    private final AdminCsrfFilter adminCsrfFilter;

    public SecurityConfig(InternalServiceAuthFilter internalServiceAuthFilter, AdminSessionAuthFilter adminSessionAuthFilter, AdminCsrfFilter adminCsrfFilter) {
        this.internalServiceAuthFilter = internalServiceAuthFilter;
        this.adminSessionAuthFilter = adminSessionAuthFilter;
        this.adminCsrfFilter = adminCsrfFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .addFilterBefore(internalServiceAuthFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterAfter(adminSessionAuthFilter, InternalServiceAuthFilter.class)
            .addFilterAfter(adminCsrfFilter, AdminSessionAuthFilter.class)
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/actuator/health", "/actuator/info", "/v3/api-docs/**", "/swagger-ui/**", "/api/v1/admin/status",
                        "/api/v1/admin/auth/login", "/api/v1/admin/auth/recovery/**").permitAll()
                .anyRequest().authenticated()
            );
        return http.build();
    }
}
