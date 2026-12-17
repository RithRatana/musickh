package com.musickh.admin.controller;

import com.musickh.admin.security.AdminPrincipal;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import java.lang.reflect.Method;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class AdminControlPlaneAuthorizationTest {

    @Test
    void controlPlaneConfigurationMutationRequiresSuperAdminAuthority() throws NoSuchMethodException {
        Method mutation = AdminControlPlaneController.class.getMethod(
                "updateControlPlaneConfig", AdminPrincipal.class, Map.class);

        PreAuthorize authorization = mutation.getAnnotation(PreAuthorize.class);

        assertNotNull(authorization);
        assertEquals(
                "hasAuthority('ROLE_ADMIN') and hasAuthority('ROLE_SUPER_ADMIN')",
                authorization.value());
    }
}
