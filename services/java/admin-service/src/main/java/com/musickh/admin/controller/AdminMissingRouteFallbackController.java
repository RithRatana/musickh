package com.musickh.admin.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AdminMissingRouteFallbackController {

    @GetMapping("/api/v1/admin/{*path}")
    public ResponseEntity<Map<String, Object>> missingAdminGet() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("items", List.of());
        body.put("fallback", true);
        body.put("message", "No dedicated admin route is registered for this read-only request.");
        return ResponseEntity.ok(body);
    }

    @RequestMapping(
        value = "/api/v1/admin/{*path}",
        method = {
            org.springframework.web.bind.annotation.RequestMethod.POST,
            org.springframework.web.bind.annotation.RequestMethod.PUT,
            org.springframework.web.bind.annotation.RequestMethod.PATCH,
            org.springframework.web.bind.annotation.RequestMethod.DELETE
        }
    )
    public ResponseEntity<Map<String, Object>> missingAdminMutation() {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
            "message", "Admin mutation endpoint is not registered.",
            "fallback", true
        ));
    }
}
