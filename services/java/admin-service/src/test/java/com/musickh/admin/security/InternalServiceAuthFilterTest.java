package com.musickh.admin.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class InternalServiceAuthFilterTest {

    @Test
    void rejectsMissingInternalServiceToken() {
        assertThrows(IllegalStateException.class, () -> new InternalServiceAuthFilter(null));
        assertThrows(IllegalStateException.class, () -> new InternalServiceAuthFilter(""));
        assertThrows(IllegalStateException.class, () -> new InternalServiceAuthFilter("   "));
    }

    @Test
    void acceptsConfiguredInternalServiceToken() {
        assertDoesNotThrow(() -> new InternalServiceAuthFilter("configured-test-token"));
    }
}
