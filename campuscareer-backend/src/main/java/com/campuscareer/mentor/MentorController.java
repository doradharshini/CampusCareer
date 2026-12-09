package com.campuscareer.mentor;

import com.campuscareer.common.Caller;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class MentorController {

    private final MentorMatchService service;

    public MentorController(MentorMatchService service) {
        this.service = service;
    }

    @GetMapping("/api/mentors/matches")
    @PreAuthorize("hasRole('STUDENT')")
    public List<MentorMatch> matches(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "10") int limit) {
        return service.matches(Caller.from(jwt), limit);
    }
}
