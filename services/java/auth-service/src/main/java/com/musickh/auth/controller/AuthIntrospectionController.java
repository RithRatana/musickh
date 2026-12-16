package com.musickh.auth.controller;

import com.musickh.auth.service.SessionIntrospectionService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthIntrospectionController {
    public record IntrospectRequest(@NotBlank String tokenHash, @NotBlank String requiredScope) {}

    private final SessionIntrospectionService introspectionService;

    public AuthIntrospectionController(SessionIntrospectionService introspectionService) {
        this.introspectionService = introspectionService;
    }

    @PostMapping("/introspect")
    public SessionIntrospectionService.IntrospectionResult introspect(@Valid @RequestBody IntrospectRequest req) {
        return introspectionService.introspect(req.tokenHash(), req.requiredScope());
    }
}
