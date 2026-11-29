package com.example.hiring.group;

import com.example.hiring.app.App;
import com.example.hiring.app.AppRepository;
import com.example.hiring.common.ApiException;
import com.example.hiring.security.Authz;
import com.example.hiring.security.CurrentUserProvider;
import com.example.hiring.user.Role;
import com.example.hiring.user.User;
import com.example.hiring.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

@Service
public class GroupService {
    private final GroupRepository groupRepository;
    private final UserRepository userRepository;
    private final AppRepository appRepository;
    private final CurrentUserProvider currentUserProvider;

    public GroupService(GroupRepository groupRepository, UserRepository userRepository,
                        AppRepository appRepository, CurrentUserProvider currentUserProvider) {
        this.groupRepository = groupRepository;
        this.userRepository = userRepository;
        this.appRepository = appRepository;
        this.currentUserProvider = currentUserProvider;
    }

    /** ADMIN 은 전체 그룹, GROUP_ADMIN 은 자기 그룹만 (사용자 라이선스 부여 시 그룹 라이선스 확인용). */
    @Transactional(readOnly = true)
    public List<GroupDto.Response> list() {
        User me = currentUserProvider.require();
        Authz.requireRole(me, Role.ADMIN, Role.GROUP_ADMIN);
        List<Group> groups = me.getRole() == Role.ADMIN
            ? groupRepository.findAllByOrderByIdAsc()
            : List.of(me.getGroup());
        return groups.stream().map(this::toResponse).toList();
    }

    @Transactional
    public GroupDto.Response create(GroupDto.SaveRequest request) {
        Authz.requireRole(currentUserProvider.require(), Role.ADMIN);
        if (groupRepository.existsByName(request.name())) {
            throw ApiException.conflict("이미 존재하는 그룹명입니다.");
        }
        return toResponse(groupRepository.save(new Group(request.name())));
    }

    @Transactional
    public GroupDto.Response update(Long id, GroupDto.SaveRequest request) {
        Authz.requireRole(currentUserProvider.require(), Role.ADMIN);
        Group group = find(id);
        groupRepository.findByName(request.name())
            .filter(other -> !Objects.equals(other.getId(), id))
            .ifPresent(other -> {
                throw ApiException.conflict("이미 존재하는 그룹명입니다.");
            });
        group.setName(request.name());
        return toResponse(group);
    }

    /** 소속 사용자(비활성 포함)가 있으면 삭제할 수 없다. */
    @Transactional
    public void delete(Long id) {
        Authz.requireRole(currentUserProvider.require(), Role.ADMIN);
        Group group = find(id);
        if (userRepository.countByGroup(group) > 0) {
            throw ApiException.conflict("소속 사용자가 있는 그룹은 삭제할 수 없습니다. 사용자를 먼저 이동해 주세요.");
        }
        groupRepository.delete(group);
    }

    /**
     * 그룹 라이선스를 지정한 목록으로 교체한다.
     * 새로 추가하는 앱은 활성 상태여야 하고, 회수한 앱은 소속 사용자의 개인 라이선스에서도 함께 회수한다.
     */
    @Transactional
    public GroupDto.Response setLicenses(Long id, GroupDto.LicenseRequest request) {
        Authz.requireRole(currentUserProvider.require(), Role.ADMIN);
        Group group = find(id);
        Set<Long> requestedIds = new HashSet<>(request.appIds());
        List<App> apps = appRepository.findAllById(requestedIds);
        if (apps.size() != requestedIds.size()) {
            throw ApiException.badRequest("존재하지 않는 앱이 포함되어 있습니다.");
        }
        Set<Long> currentIds = new HashSet<>();
        group.getLicenses().forEach(app -> currentIds.add(app.getId()));
        for (App app : apps) {
            if (!currentIds.contains(app.getId()) && !app.isEnabled()) {
                throw ApiException.badRequest("비활성화된 앱은 라이선스로 부여할 수 없습니다: " + app.getPackageName());
            }
        }

        group.getLicenses().clear();
        group.getLicenses().addAll(apps);
        for (User member : userRepository.findAllByGroupOrderByIdAsc(group)) {
            member.getLicenses().removeIf(app -> !requestedIds.contains(app.getId()));
        }
        return toResponse(group);
    }

    private Group find(Long id) {
        return groupRepository.findById(id).orElseThrow(() -> ApiException.notFound("그룹을 찾을 수 없습니다."));
    }

    private GroupDto.Response toResponse(Group group) {
        return GroupDto.Response.from(group, userRepository.countByGroup(group));
    }
}
