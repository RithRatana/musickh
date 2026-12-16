package com.musickh.payment.service;

import java.math.BigDecimal;

public interface PaymentProviderAdapter {
    String providerName();
    boolean isConfigured();
    String createIntentReference(BigDecimal amountUsd, String currency, String idempotencyKey);
}
