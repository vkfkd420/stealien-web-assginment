package com.example.hiring.security;

import com.example.hiring.common.ApiException;
import com.example.hiring.user.Role;
import com.example.hiring.user.User;

import java.util.Arrays;

public final class Authz {
    private Authz() {
    }

    public static void requireRole(User user, Role... roles) {
        if (Arrays.stream(roles).noneMatch(role -> role == user.getRole())) {
            throw ApiException.forbidden("권한이 없습니다.");
        }
    }
}
