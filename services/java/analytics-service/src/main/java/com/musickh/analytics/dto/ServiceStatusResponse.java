package com.musickh.analytics.dto;

import java.time.Instant;
import java.util.List;

public record ServiceStatusResponse(
        String service,
        String status,
        String version,
        List<String> ownedTables,
        Instant timestamp
) {}
