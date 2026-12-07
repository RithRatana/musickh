package com.musickh.credit.service;

import com.musickh.credit.dto.ServiceStatusResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class DomainCoreService {
    public ServiceStatusResponse getStatus() {
        return new ServiceStatusResponse(
                "credit-service",
                "UP",
                "1.0.0",
                List.of("credits", "credit_transactions"),
                Instant.now()
        );
    }

    public long computeDeductedBalance(long currentBalance, long deduction) {
        if (deduction <= 0) {
            throw new IllegalArgumentException("Deduction must be positive");
        }
        if (currentBalance < deduction) {
            throw new IllegalArgumentException("Insufficient credits");
        }
        return currentBalance - deduction;
    }
}
