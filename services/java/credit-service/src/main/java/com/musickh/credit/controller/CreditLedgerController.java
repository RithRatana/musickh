package com.musickh.credit.controller;

import com.musickh.credit.entity.CreditTransactionEntity;
import com.musickh.credit.service.CreditLedgerService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/credits")
public class CreditLedgerController {
    public record CreditMutationRequest(@Min(1) int amount, @NotBlank String idempotencyKey, String description) {}

    private final CreditLedgerService ledgerService;

    public CreditLedgerController(CreditLedgerService ledgerService) {
        this.ledgerService = ledgerService;
    }

    @GetMapping("/balance")
    public Map<String, Object> myBalance(@RequestHeader("X-Actor-Id") UUID actorId) {
        return Map.of("userId", actorId, "balance", ledgerService.getBalance(actorId));
    }

    @PostMapping("/reserve")
    public CreditTransactionEntity reserve(@RequestHeader("X-Actor-Id") UUID actorId, @Valid @RequestBody CreditMutationRequest req) {
        return ledgerService.reserveOrDeduct(actorId, req.amount(), req.idempotencyKey(), "RESERVE", req.description());
    }

    @PostMapping("/refund")
    public CreditTransactionEntity refund(@RequestHeader("X-Actor-Id") UUID actorId, @Valid @RequestBody CreditMutationRequest req) {
        return ledgerService.releaseOrRefund(actorId, req.amount(), req.idempotencyKey(), req.description());
    }
}
