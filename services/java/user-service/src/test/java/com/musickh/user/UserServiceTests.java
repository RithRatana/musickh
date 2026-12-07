package com.musickh.user;

import com.musickh.user.service.UserProfileBusinessService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UserServiceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private UserProfileBusinessService profileService;

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/users/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("user-service"));
    }

    @Test
    void enforcesOwnershipAndPreventsIdor() {
        UUID userA = UUID.randomUUID();
        UUID userB = UUID.randomUUID();
        profileService.upsertProfile(userA, "Rith", "Khmer music creator", "km", "dark");

        var own = profileService.getProfileForActor(userA, userA, "user");
        assertEquals("Rith", own.getDisplayName());

        assertThrows(SecurityException.class, () -> profileService.getProfileForActor(userA, userB, "user"));
        var byAdmin = profileService.getProfileForActor(userA, userB, "admin");
        assertEquals("Rith", byAdmin.getDisplayName());
    }
}
