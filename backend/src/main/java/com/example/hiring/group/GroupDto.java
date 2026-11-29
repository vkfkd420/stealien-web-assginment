package com.example.hiring.group;

import com.example.hiring.app.App;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class GroupDto {
    private GroupDto() {
    }

    public record Response(Long id, String name, List<Long> licenseAppIds, long memberCount) {
        public static Response from(Group group, long memberCount) {
            return new Response(
                group.getId(),
                group.getName(),
                group.getLicenses().stream().map(App::getId).sorted().toList(),
                memberCount
            );
        }
    }

    public record SaveRequest(@NotBlank @Size(max = 50) String name) {
    }

    public record LicenseRequest(@NotNull List<Long> appIds) {
    }
}
