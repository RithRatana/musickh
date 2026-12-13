package com.musickh.music;

import com.musickh.music.service.MusicLibraryService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MusicServiceTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private MusicLibraryService libraryService;

    @Test
    void statusEndpointReturnsUpWithCorrelationId() throws Exception {
        mockMvc.perform(get("/api/v1/music/status"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andExpect(jsonPath("$.service").value("music-service"));
    }

    @Test
    void enforcesOwnershipAndSoftDeleteOnLibrary() {
        UUID owner = UUID.randomUUID();
        UUID other = UUID.randomUUID();
        var song = libraryService.createRecord(owner, "Khmer Sunset", "Khmer ballad", "Ballad", UUID.randomUUID());
        assertEquals(1, libraryService.listLibrary(owner, "Khmer", PageRequest.of(0, 10)).getTotalElements());

        assertThrows(SecurityException.class, () -> libraryService.softDeleteSong(song.getId(), other));
        libraryService.softDeleteSong(song.getId(), owner);
        assertEquals(0, libraryService.listLibrary(owner, "", PageRequest.of(0, 10)).getTotalElements());
    }
}
