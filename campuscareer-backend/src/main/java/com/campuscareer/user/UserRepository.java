package com.campuscareer.user;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/** Spring Data writes the SQL for these methods from their names. */
public interface UserRepository extends JpaRepository<User, Long> {

    boolean existsByEmail(String email);

    boolean existsByRole(UserRole role);

    Optional<User> findByEmail(String email);

    Optional<User> findByActivationTokenHash(String activationTokenHash);

    Page<User> findByRole(UserRole role, Pageable pageable);

    long countByRole(UserRole role);

    long countByStatus(UserStatus status);
}
