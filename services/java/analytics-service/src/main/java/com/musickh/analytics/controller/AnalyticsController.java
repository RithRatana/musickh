package com.musickh.analytics.controller;

import com.musickh.analytics.service.ReadOnlyAnalyticsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {
    private final ReadOnlyAnalyticsService analyticsService;

    public AnalyticsController(ReadOnlyAnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/summary")
    public Map<String, Object> summary() {
        return analyticsService.getPlatformSummary();
    }
}
