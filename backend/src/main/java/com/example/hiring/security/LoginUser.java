package com.example.hiring.security;

import com.example.hiring.user.User;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.io.Serializable;
import java.util.Collection;
import java.util.List;

/**
 * 세션에 저장되는 인증 주체. 역할·그룹·라이선스는 요청마다 DB에서 다시 읽으므로
 * 여기서는 식별자만 의미가 있다 (관리자가 권한을 바꾸면 다음 요청부터 바로 반영).
 */
public class LoginUser implements UserDetails, Serializable {
    private final Long userId;
    private final String loginId;
    private final String password;
    private final boolean enabled;
    private final String role;

    public LoginUser(User user) {
        this.userId = user.getId();
        this.loginId = user.getLoginId();
        this.password = user.getPassword();
        this.enabled = user.isEnabled();
        this.role = user.getRole().name();
    }

    public Long getUserId() {
        return userId;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role));
    }

    @Override
    public String getPassword() {
        return password;
    }

    @Override
    public String getUsername() {
        return loginId;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }
}
