package com.campuscareer.profile;

import com.campuscareer.common.Caller;
import com.campuscareer.common.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Profiles and the alumni directory. Any logged-in user may use these. */
@RestController
public class ProfileController {

    private final ProfileService service;

    public ProfileController(ProfileService service) {
        this.service = service;
    }

    @GetMapping("/api/profiles/me")
    public ProfileResponse mine(@AuthenticationPrincipal Jwt jwt) {
        return service.getMine(Caller.from(jwt));
    }

    @PutMapping("/api/profiles/me")
    public ProfileResponse updateMine(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateProfileRequest request) {
        return service.upsertMine(Caller.from(jwt), request);
    }

    @GetMapping("/api/profiles/{userId}")
    public ProfileResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long userId) {
        return service.get(Caller.from(jwt), userId);
    }

    @GetMapping("/api/directory")
    public PageResponse<DirectoryEntry> directory(@RequestParam(required = false) String q,
                                                  @RequestParam(required = false) String skill,
                                                  @RequestParam(required = false) String company,
                                                  @RequestParam(required = false) Integer graduationYear,
                                                  @RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "12") int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100), Sort.by("fullName"));
        return service.searchAlumni(q, skill, company, graduationYear, pageable);
    }
}
