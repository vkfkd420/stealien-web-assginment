package com.example.hiring.security;

import com.example.hiring.common.ApiException;
import com.example.hiring.user.User;
import com.example.hiring.user.UserRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** 요청마다 로그인 사용자를 DB에서 다시 읽는다. 비활성화된 사용자는 기존 세션도 즉시 차단된다. */
@Component
public class CurrentUserProvider {
    private final UserRepository userRepository;

    public CurrentUserProvider(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User require() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof LoginUser loginUser)) {
            throw ApiException.unauthorized("로그인이 필요합니다.");
        }
        return userRepository.findById(loginUser.getUserId())
            .filter(User::isEnabled)
            .orElseThrow(() -> ApiException.unauthorized("사용할 수 없는 계정입니다. 다시 로그인해 주세요."));
    }
}
