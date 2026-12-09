package com.campuscareer.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/**
 * One row of the users table. Flyway (V1, V2) creates the table;
 * Hibernate only checks that this class matches it (ddl-auto: validate).
 */
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) // BIGSERIAL: the database picks the id
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash")
    private String passwordHash; // null until the user activates the account

    @Enumerated(EnumType.STRING) // store "ALUMNI", never the position number 1
    @Column(nullable = false, length = 20)
    private UserRole role;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserStatus status;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "activation_token_hash", length = 64)
    private String activationTokenHash;

    @Column(name = "activation_expires_at")
    private Instant activationExpiresAt;

    /** JPA needs an empty constructor. protected = only JPA should use it. */
    protected User() {
    }

    /** A new user is invited: no password yet, and a one-time token to set one. */
    public static User invite(String email, UserRole role, ActivationToken token) {
        User user = new User();
        user.email = email;
        user.role = role;
        user.status = UserStatus.INVITED;
        user.activationTokenHash = token.hash();
        user.activationExpiresAt = token.expiresAt();
        return user;
    }

    /** Used once at startup to create the first admin. */
    public static User activeAdmin(String email, String passwordHash) {
        User user = new User();
        user.email = email;
        user.role = UserRole.ADMIN;
        user.status = UserStatus.ACTIVE;
        user.passwordHash = passwordHash;
        return user;
    }

    /** Used by the demo seeder: an already active user of any role. */
    public static User active(String email, UserRole role, String passwordHash) {
        User user = activeAdmin(email, passwordHash);
        user.role = role;
        return user;
    }

    /** A new invite link for someone who lost or let the old one expire. The old token stops working. */
    public void reissueActivation(ActivationToken token) {
        if (status != UserStatus.INVITED) {
            throw new IllegalStateException("Only invited users can get a new activation link");
        }
        this.activationTokenHash = token.hash();
        this.activationExpiresAt = token.expiresAt();
    }

    /** Admin switch. A disabled user cannot log in (AuthService checks ACTIVE). */
    public void changeStatus(UserStatus newStatus) {
        if (newStatus == UserStatus.INVITED) {
            throw new IllegalArgumentException("Status can only be set to ACTIVE or DISABLED");
        }
        if (newStatus == UserStatus.ACTIVE && passwordHash == null) {
            throw new IllegalStateException("This user has not set a password yet");
        }
        this.status = newStatus;
    }

    /** True only for an invited user whose token has not expired. */
    public boolean canActivate(Instant now) {
        return status == UserStatus.INVITED
                && activationTokenHash != null
                && activationExpiresAt != null
                && now.isBefore(activationExpiresAt);
    }

    /** Set the password and switch the account on. The token is burned so it cannot be reused. */
    public void activate(String newPasswordHash) {
        this.passwordHash = newPasswordHash;
        this.status = UserStatus.ACTIVE;
        this.activationTokenHash = null;
        this.activationExpiresAt = null;
    }

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public UserRole getRole() { return role; }
    public UserStatus getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
}
