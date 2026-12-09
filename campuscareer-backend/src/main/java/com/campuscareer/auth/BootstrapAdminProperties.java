package com.campuscareer.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Settings under campuscareer.bootstrap-admin: the very first admin account. */
@ConfigurationProperties("campuscareer.bootstrap-admin")
public record BootstrapAdminProperties(String email, String password) {
}
