package com.musickh.admin.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

import java.util.UUID;

public final class AdminCopyrightDtos {
    private AdminCopyrightDtos() {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record TakedownReviewRequest(
            @NotBlank(message = "status is required")
            @Pattern(
                    regexp = "^(under_review|actioned|rejected)$",
                    message = "status must be one of: under_review, actioned, rejected"
            )
            String status,

            @JsonProperty("review_notes")
            String reviewNotes,

            @JsonProperty("deactivate_voice_model_id")
            UUID deactivateVoiceModelId
    ) {
    }
}
