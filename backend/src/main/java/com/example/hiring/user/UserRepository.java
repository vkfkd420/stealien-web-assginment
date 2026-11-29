package com.example.hiring.user;

import com.example.hiring.group.Group;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByLoginId(String loginId);

    boolean existsByLoginId(String loginId);

    List<User> findAllByOrderByIdAsc();

    List<User> findAllByGroupOrderByIdAsc(Group group);

    long countByGroup(Group group);
}
