package com.example.hiring.user;

import com.example.hiring.app.App;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class UserDto {
    private UserDto() {
    }

    public record Response(Long id, String loginId, String name, Role role, Long groupId, String groupName,
                           boolean enabled, List<Long> licenseAppIds) {
        public static Response from(User user) {
            return new Response(
                user.getId(),
                user.getLoginId(),
                user.getName(),
                user.getRole(),
                user.getGroupId(),
                user.getGroup() == null ? null : user.getGroup().getName(),
                user.isEnabled(),
                user.getLicenses().stream().map(App::getId).sorted().toList()
            );
        }
    }

    public record CreateRequest(
        @NotBlank @Size(min = 3, max = 50) @Pattern(regexp = "^[a-z0-9._-]+$", message = "영문 소문자, 숫자, '.', '_', '-' 만 사용할 수 있습니다.")
        String loginId,
        @NotBlank @Size(min = 8, max = 100) String password,
        @NotBlank @Size(max = 50) String name,
        @NotNull Role role,
        Long groupId
    ) {
    }

    /** password 가 비어 있으면 변경하지 않는다. role, groupId 변경은 ADMIN 만 가능하다. */
    public record UpdateRequest(
        @NotBlank @Size(max = 50) String name,
        @Size(min = 8, max = 100) String password,
        @NotNull Role role,
        Long groupId,
        boolean enabled
    ) {
    }

    public record LicenseRequest(@NotNull List<Long> appIds) {
    }
}
