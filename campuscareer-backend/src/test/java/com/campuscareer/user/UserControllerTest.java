package com.campuscareer.user;

import com.campuscareer.audit.AuditService;
import com.campuscareer.auth.SecurityConfig;
import com.campuscareer.common.ConflictException;
import com.campuscareer.common.NotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.time.Instant;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Web layer only: the service is a fake (mock), so no database is needed. Our real security rules are loaded. */
@WebMvcTest(UserController.class)
@Import(SecurityConfig.class)
class UserControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    UserService userService;

    @MockitoBean
    AuditService auditService;

    private static RequestPostProcessor as(String role) {
        // a pretend, already-verified token: subject = user id 1, plus the role claim our code reads
        return jwt().jwt(j -> j.subject("1").claim("role", role))
                    .authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }

    private static final String VALID_BODY = """
            {"email":"asha.student@example.com","role":"STUDENT"}
            """;

    @Test
    void adminInvitesAndGets201WithLocationAndToken() throws Exception {
        UserResponse user = new UserResponse(7L, "asha.student@example.com", UserRole.STUDENT, UserStatus.INVITED, Instant.parse("2026-12-03T10:00:00Z"));
        when(userService.invite(any())).thenReturn(new InvitedUserResponse(user, "raw-token", Instant.parse("2026-12-06T10:00:00Z")));

        mockMvc.perform(post("/api/users").with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON).content(VALID_BODY))
               .andExpect(status().isCreated())
               .andExpect(header().string("Location", "/api/users/7"))
               .andExpect(jsonPath("$.user.status").value("INVITED"))
               .andExpect(jsonPath("$.activationToken").value("raw-token"))
               .andExpect(jsonPath("$.user.passwordHash").doesNotExist());
    }

    @Test
    void withoutTokenReturns401() throws Exception {
        mockMvc.perform(post("/api/users").contentType(MediaType.APPLICATION_JSON).content(VALID_BODY))
               .andExpect(status().isUnauthorized());

        verify(userService, never()).invite(any());
    }

    @Test
    void studentCannotInviteReturns403() throws Exception {
        mockMvc.perform(post("/api/users").with(as("STUDENT")).contentType(MediaType.APPLICATION_JSON).content(VALID_BODY))
               .andExpect(status().isForbidden());

        verify(userService, never()).invite(any());
    }

    @Test
    void alumnusCannotListUsersReturns403() throws Exception {
        mockMvc.perform(get("/api/users").with(as("ALUMNI")))
               .andExpect(status().isForbidden());
    }

    @Test
    void inviteWithBadEmailReturns400AndNeverCallsService() throws Exception {
        mockMvc.perform(post("/api/users").with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"not-an-email","role":"STUDENT"}
                        """))
               .andExpect(status().isBadRequest())
               .andExpect(jsonPath("$.errors.email").exists());

        verify(userService, never()).invite(any());
    }

    @Test
    void unknownRoleReturns400ProblemDetail() throws Exception {
        mockMvc.perform(post("/api/users").with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"asha.student@example.com","role":"PRINCIPAL"}
                        """))
               .andExpect(status().isBadRequest())
               .andExpect(jsonPath("$.title").value("Bad Request"));
    }

    @Test
    void duplicateEmailReturns409() throws Exception {
        when(userService.invite(any())).thenThrow(new ConflictException("A user with this email already exists"));

        mockMvc.perform(post("/api/users").with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON).content(VALID_BODY))
               .andExpect(status().isConflict());
    }

    @Test
    void unknownUserReturns404() throws Exception {
        when(userService.get(99L)).thenThrow(new NotFoundException("User 99 not found"));

        mockMvc.perform(get("/api/users/99").with(as("ADMIN")))
               .andExpect(status().isNotFound())
               .andExpect(jsonPath("$.detail").value("User 99 not found"));
    }
}
