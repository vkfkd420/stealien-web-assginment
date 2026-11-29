package com.example.hiring.group;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GroupRepository extends JpaRepository<Group, Long> {
    boolean existsByName(String name);

    Optional<Group> findByName(String name);

    List<Group> findAllByOrderByIdAsc();
}
