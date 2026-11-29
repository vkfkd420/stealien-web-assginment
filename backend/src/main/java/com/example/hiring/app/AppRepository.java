package com.example.hiring.app;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AppRepository extends JpaRepository<App, Long> {
    Optional<App> findByPackageName(String packageName);

    boolean existsByPackageName(String packageName);

    List<App> findAllByOrderByPackageNameAsc();

    List<App> findAllByIdInOrderByPackageNameAsc(Collection<Long> ids);
}
