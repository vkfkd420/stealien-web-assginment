package com.example.hiring.query;

import com.example.hiring.event.SearchCondition;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;

public final class SavedQueryDto {
    private SavedQueryDto() {
    }

    public record Response(Long id, String name, SearchCondition conditions, boolean shared,
                           Long ownerId, String ownerName, boolean mine,
                           OffsetDateTime createdAt, OffsetDateTime updatedAt) {
    }

    public record SaveRequest(@NotBlank @Size(max = 100) String name,
                              @NotNull SearchCondition conditions,
                              boolean shared) {
    }
}
