package com.sdss.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByRole(UserRole role);
    List<User> findByStatusOrderByCreatedAtDesc(UserStatus status);
    List<User> findByRequestReasonIsNotNullOrderByCreatedAtDesc();
    List<User> findAllByOrderByCreatedAtDesc();
}
