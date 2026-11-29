package com.example.hiring.user;

import com.example.hiring.app.App;
import com.example.hiring.common.ApiException;
import com.example.hiring.group.Group;
import com.example.hiring.group.GroupRepository;
import com.example.hiring.security.Authz;
import com.example.hiring.security.CurrentUserProvider;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * ADMIN: 모든 그룹의 GROUP_ADMIN / USER 를 관리한다.
 * GROUP_ADMIN: 자기 그룹의 USER 만 관리한다 (생성, 이름·비밀번호·활성 여부 변경, 개인 라이선스 부여).
 */
@Service
public class UserService {
    private final UserRepository userRepository;
    private final GroupRepository groupRepository;
    private final PasswordEncoder passwordEncoder;
    private final CurrentUserProvider currentUserProvider;

    public UserService(UserRepository userRepository, GroupRepository groupRepository,
                       PasswordEncoder passwordEncoder, CurrentUserProvider currentUserProvider) {
        this.userRepository = userRepository;
        this.groupRepository = groupRepository;
        this.passwordEncoder = passwordEncoder;
        this.currentUserProvider = currentUserProvider;
    }

    @Transactional(readOnly = true)
    public List<UserDto.Response> list() {
        User me = currentUserProvider.require();
        Authz.requireRole(me, Role.ADMIN, Role.GROUP_ADMIN);
        List<User> users = me.getRole() == Role.ADMIN
            ? userRepository.findAllByOrderByIdAsc()
            : userRepository.findAllByGroupOrderByIdAsc(me.getGroup());
        return users.stream().map(UserDto.Response::from).toList();
    }

    @Transactional
    public UserDto.Response create(UserDto.CreateRequest request) {
        User me = currentUserProvider.require();
        Authz.requireRole(me, Role.ADMIN, Role.GROUP_ADMIN);

        Group group;
        if (me.getRole() == Role.ADMIN) {
            requireManagedRole(request.role());
            group = findGroup(request.groupId());
        } else {
            if (request.role() != Role.USER) {
                throw ApiException.forbidden("그룹관리자는 일반 사용자만 생성할 수 있습니다.");
            }
            if (request.groupId() != null && !Objects.equals(request.groupId(), me.getGroupId())) {
                throw ApiException.forbidden("자기 그룹에만 사용자를 생성할 수 있습니다.");
            }
            group = me.getGroup();
        }
        if (userRepository.existsByLoginId(request.loginId())) {
            throw ApiException.conflict("이미 사용 중인 아이디입니다.");
        }
        User user = new User(request.loginId(), passwordEncoder.encode(request.password()),
            request.name(), request.role(), group);
        return UserDto.Response.from(userRepository.save(user));
    }

    @Transactional
    public UserDto.Response update(Long id, UserDto.UpdateRequest request) {
        User me = currentUserProvider.require();
        Authz.requireRole(me, Role.ADMIN, Role.GROUP_ADMIN);
        User target = findManageable(me, id);

        if (me.getRole() == Role.ADMIN) {
            requireManagedRole(request.role());
            Group group = findGroup(request.groupId());
            // 그룹마다 보유 라이선스가 다르고, GROUP_ADMIN 은 그룹 전체를 조회하므로 개인 라이선스를 초기화한다.
            if (!Objects.equals(group.getId(), target.getGroupId()) || request.role() != target.getRole()) {
                target.getLicenses().clear();
            }
            target.setRole(request.role());
            target.setGroup(group);
        } else if (request.role() != target.getRole()
            || (request.groupId() != null && !Objects.equals(request.groupId(), target.getGroupId()))) {
            throw ApiException.forbidden("그룹관리자는 역할과 소속 그룹을 변경할 수 없습니다.");
        }

        if (Objects.equals(me.getId(), target.getId()) && !request.enabled()) {
            throw ApiException.badRequest("자기 자신은 비활성화할 수 없습니다.");
        }
        target.setName(request.name());
        target.setEnabled(request.enabled());
        if (request.password() != null && !request.password().isBlank()) {
            target.setPassword(passwordEncoder.encode(request.password()));
        }
        return UserDto.Response.from(target);
    }

    /**
     * 개인 라이선스를 지정한 목록으로 교체한다. USER 에게만 부여하며, 소속 그룹 라이선스 안에서만 고를 수 있다.
     * 새로 추가하는 앱은 활성 상태여야 한다.
     */
    @Transactional
    public UserDto.Response setLicenses(Long id, UserDto.LicenseRequest request) {
        User me = currentUserProvider.require();
        Authz.requireRole(me, Role.ADMIN, Role.GROUP_ADMIN);
        User target = findManageable(me, id);
        if (target.getRole() != Role.USER) {
            throw ApiException.badRequest("개인 라이선스는 일반 사용자에게만 부여합니다. 그룹관리자는 그룹 라이선스 전체를 조회합니다.");
        }

        Map<Long, App> groupApps = target.getGroup().getLicenses().stream()
            .collect(Collectors.toMap(App::getId, Function.identity()));
        Set<Long> currentIds = target.getLicenses().stream().map(App::getId).collect(Collectors.toSet());
        Set<App> next = new HashSet<>();
        for (Long appId : new HashSet<>(request.appIds())) {
            App app = groupApps.get(appId);
            if (app == null) {
                throw ApiException.badRequest("그룹이 보유하지 않은 앱 라이선스는 부여할 수 없습니다.");
            }
            if (!currentIds.contains(appId) && !app.isEnabled()) {
                throw ApiException.badRequest("비활성화된 앱은 라이선스로 부여할 수 없습니다: " + app.getPackageName());
            }
            next.add(app);
        }
        target.getLicenses().clear();
        target.getLicenses().addAll(next);
        return UserDto.Response.from(target);
    }

    /** ADMIN 계정은 이 API로 변경할 수 없고, GROUP_ADMIN 은 자기 그룹의 USER 만 다룰 수 있다. */
    private User findManageable(User me, Long id) {
        User target = userRepository.findById(id).orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
        if (target.getRole() == Role.ADMIN) {
            throw ApiException.forbidden("관리자 계정은 변경할 수 없습니다.");
        }
        if (me.getRole() == Role.GROUP_ADMIN
            && (target.getRole() != Role.USER || !Objects.equals(target.getGroupId(), me.getGroupId()))) {
            throw ApiException.forbidden("자기 그룹의 일반 사용자만 관리할 수 있습니다.");
        }
        return target;
    }

    private void requireManagedRole(Role role) {
        if (role == Role.ADMIN) {
            throw ApiException.badRequest("관리자 계정은 생성하거나 지정할 수 없습니다.");
        }
    }

    private Group findGroup(Long groupId) {
        if (groupId == null) {
            throw ApiException.badRequest("소속 그룹을 지정해야 합니다.");
        }
        return groupRepository.findById(groupId).orElseThrow(() -> ApiException.badRequest("존재하지 않는 그룹입니다."));
    }
}
