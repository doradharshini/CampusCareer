package com.campuscareer.auth;

import com.campuscareer.user.ActivateRequest;
import com.campuscareer.user.UserService;
import com.campuscareer.common.BadRequestException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AuthController.class)
@Import(SecurityConfig.class)
class AuthControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    AuthService authService;

    @MockitoBean
    UserService userService;

    @Test
    void loginIsPublicAndReturnsToken() throws Exception {
        when(authService.login(any())).thenReturn(new TokenResponse("jwt-value", "Bearer", 900));

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"asha@example.com","password":"correct-password"}
                        """))
               .andExpect(status().isOk())
               .andExpect(jsonPath("$.accessToken").value("jwt-value"))
               .andExpect(jsonPath("$.tokenType").value("Bearer"));
    }

    @Test
    void badLoginReturns401WithGenericMessage() throws Exception {
        when(authService.login(any())).thenThrow(new BadCredentialsException("Invalid email or password"));

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"asha@example.com","password":"wrong-password"}
                        """))
               .andExpect(status().isUnauthorized())
               .andExpect(jsonPath("$.detail").value("Invalid email or password"));
    }

    @Test
    void loginWithBlankPasswordReturns400() throws Exception {
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"asha@example.com","password":""}
                        """))
               .andExpect(status().isBadRequest());
    }

    @Test
    void activateIsPublicAndReturns204() throws Exception {
        mockMvc.perform(post("/api/auth/activate").contentType(MediaType.APPLICATION_JSON).content("""
                        {"token":"abc","password":"a-strong-password"}
                        """))
               .andExpect(status().isNoContent());
    }

    @Test
    void activateWithShortPasswordReturns400() throws Exception {
        mockMvc.perform(post("/api/auth/activate").contentType(MediaType.APPLICATION_JSON).content("""
                        {"token":"abc","password":"short"}
                        """))
               .andExpect(status().isBadRequest())
               .andExpect(jsonPath("$.errors.password").exists());
    }

    @Test
    void activateWithBadTokenReturns400() throws Exception {
        doThrow(new BadRequestException("Activation link is invalid or has expired")).when(userService).activate(any(ActivateRequest.class));

        mockMvc.perform(post("/api/auth/activate").contentType(MediaType.APPLICATION_JSON).content("""
                        {"token":"bad","password":"a-strong-password"}
                        """))
               .andExpect(status().isBadRequest());
    }

    @Test
    void meNeedsAToken() throws Exception {
        mockMvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void meReadsTheTokenClaims() throws Exception {
        mockMvc.perform(get("/api/auth/me").with(jwt().jwt(j -> j.subject("5").claim("email", "ravi@example.com").claim("role", "ALUMNI"))))
               .andExpect(status().isOk())
               .andExpect(jsonPath("$.id").value(5))
               .andExpect(jsonPath("$.email").value("ravi@example.com"))
               .andExpect(jsonPath("$.role").value("ALUMNI"));
    }
}
