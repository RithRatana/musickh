package com.musickh.credit;

import com.musickh.credit.service.CreditLedgerService;
import com.musickh.credit.service.DomainCoreService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CreditServiceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private DomainCoreService domainCoreService;
    @Autowired private CreditLedgerService ledgerService;

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/credits/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("credit-service"));
    }

    @Test
    void rejectsOverdraftCreditDeduction() {
        assertEquals(70L, domainCoreService.computeDeductedBalance(100L, 30L));
        assertThrows(IllegalArgumentException.class, () -> domainCoreService.computeDeductedBalance(10L, 25L));
    }

    @Test
    void handlesConcurrentDeductionsWithoutNegativeBalanceAndEnforcesIdempotency() throws Exception {
        UUID userId = UUID.randomUUID();
        ledgerService.grantCredits(userId, 50, "grant-" + userId, "Initial balance");

        // Idempotent duplicate deduction charges only once
        var tx1 = ledgerService.reserveOrDeduct(userId, 10, "idem-dup-" + userId, "RESERVE", "Song gen");
        var tx2 = ledgerService.reserveOrDeduct(userId, 10, "idem-dup-" + userId, "RESERVE", "Song gen");
        assertEquals(tx1.getId(), tx2.getId());
        assertEquals(40, ledgerService.getBalance(userId));

        // 10 concurrent threads each trying to deduct 10 credits from remaining 40 -> at most 4 succeed, balance == 0
        ExecutorService pool = Executors.newFixedThreadPool(10);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger successes = new AtomicInteger(0);
        AtomicInteger rejections = new AtomicInteger(0);
        Future<?>[] futures = new Future<?>[10];
        for (int i = 0; i < 10; i++) {
            final int idx = i;
            futures[i] = pool.submit(() -> {
                try {
                    start.await();
                    ledgerService.reserveOrDeduct(userId, 10, "conc-" + userId + "-" + idx, "DEDUCT", "Concurrent test");
                    successes.incrementAndGet();
                } catch (Exception e) {
                    rejections.incrementAndGet();
                }
            });
        }
        start.countDown();
        for (Future<?> f : futures) f.get(10, TimeUnit.SECONDS);
        pool.shutdown();

        int finalBalance = ledgerService.getBalance(userId);
        assertTrue(finalBalance >= 0, "Balance must never go negative");
        assertEquals(40 - (successes.get() * 10), finalBalance);
        assertEquals(4, successes.get());
        assertEquals(6, rejections.get());

        // Refund restores credits cleanly
        ledgerService.releaseOrRefund(userId, 10, "refund-" + userId, "Failed job refund");
        assertEquals(10, ledgerService.getBalance(userId));
    }
}
