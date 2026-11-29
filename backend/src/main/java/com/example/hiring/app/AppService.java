package com.example.hiring.app;

import com.example.hiring.common.ApiException;
import com.example.hiring.common.JsonLines;
import com.example.hiring.security.AccessScope;
import com.example.hiring.security.Authz;
import com.example.hiring.security.CurrentUserProvider;
import com.example.hiring.user.Role;
import com.example.hiring.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class AppService {
    private static final Set<String> OS_TYPES = Set.of("aos", "ios");

    private final AppRepository appRepository;
    private final CurrentUserProvider currentUserProvider;

    public AppService(AppRepository appRepository, CurrentUserProvider currentUserProvider) {
        this.appRepository = appRepository;
        this.currentUserProvider = currentUserProvider;
    }

    @Transactional(readOnly = true)
    public List<AppDto.Response> list() {
        return accessibleApps(currentUserProvider.require());
    }

    /** ADMIN 은 비활성 앱을 포함한 전체, 나머지는 조회 권한이 있는 앱만. */
    @Transactional(readOnly = true)
    public List<AppDto.Response> accessibleApps(User user) {
        AccessScope scope = AccessScope.of(user);
        List<App> apps = scope.all()
            ? appRepository.findAllByOrderByPackageNameAsc()
            : appRepository.findAllByIdInOrderByPackageNameAsc(scope.appIds());
        return apps.stream().map(AppDto.Response::from).toList();
    }

    @Transactional
    public AppDto.Response create(AppDto.CreateRequest request) {
        Authz.requireRole(currentUserProvider.require(), Role.ADMIN);
        if (appRepository.existsByPackageName(request.packageName())) {
            throw ApiException.conflict("이미 등록된 패키지명입니다: " + request.packageName());
        }
        App app = appRepository.save(new App(request.packageName(), request.appName(), request.osType()));
        return AppDto.Response.from(app);
    }

    @Transactional
    public AppDto.Response update(Long id, AppDto.UpdateRequest request) {
        Authz.requireRole(currentUserProvider.require(), Role.ADMIN);
        App app = appRepository.findById(id).orElseThrow(() -> ApiException.notFound("앱을 찾을 수 없습니다."));
        app.setAppName(request.appName());
        app.setEnabled(request.enabled());
        return AppDto.Response.from(app);
    }

    @Transactional
    public AppDto.ImportResult importApps(List<JsonLines.Line> lines) {
        Authz.requireRole(currentUserProvider.require(), Role.ADMIN);
        return importLines(lines);
    }

    /**
     * 이벤트 JSONL 에서 package_name, app_name, osType 을 추출해 미등록 앱만 등록한다.
     * 같은 package_name 은 처음 나온 줄의 값을 사용한다.
     */
    @Transactional
    public AppDto.ImportResult importLines(List<JsonLines.Line> lines) {
        int created = 0;
        int skipped = 0;
        List<AppDto.LineError> errors = new ArrayList<>();
        Set<String> seen = new HashSet<>();

        for (JsonLines.Line line : lines) {
            if (!line.isValid()) {
                errors.add(new AppDto.LineError(line.lineNumber(), line.error()));
                continue;
            }
            String packageName = JsonLines.text(line.node(), "package_name");
            String appName = JsonLines.text(line.node(), "app_name");
            String osType = JsonLines.text(line.node(), "osType");
            if (packageName == null || appName == null || osType == null || !OS_TYPES.contains(osType)) {
                errors.add(new AppDto.LineError(line.lineNumber(), "package_name, app_name, osType(aos|ios) 값이 필요합니다."));
                continue;
            }
            if (!seen.add(packageName)) {
                continue;
            }
            if (appRepository.existsByPackageName(packageName)) {
                skipped++;
                continue;
            }
            appRepository.save(new App(packageName, appName, osType));
            created++;
        }
        return new AppDto.ImportResult(created, skipped, errors);
    }
}
