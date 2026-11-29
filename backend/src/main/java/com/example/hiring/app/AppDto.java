package com.example.hiring.app;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class AppDto {
    private AppDto() {
    }

    public record Response(Long id, String packageName, String appName, String osType, boolean enabled) {
        public static Response from(App app) {
            return new Response(app.getId(), app.getPackageName(), app.getAppName(), app.getOsType(), app.isEnabled());
        }
    }

    public record CreateRequest(
        @NotBlank @Size(max = 200) @Pattern(regexp = "^[A-Za-z0-9_.]+$", message = "영문, 숫자, '.', '_' 만 사용할 수 있습니다.")
        String packageName,
        @NotBlank @Size(max = 100) String appName,
        @NotBlank @Pattern(regexp = "^(aos|ios)$", message = "aos 또는 ios 여야 합니다.") String osType
    ) {
    }

    public record UpdateRequest(@NotBlank @Size(max = 100) String appName, boolean enabled) {
    }

    public record ImportResult(int created, int skipped, List<LineError> errors) {
    }

    public record LineError(int line, String message) {
    }
}
