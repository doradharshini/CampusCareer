package com.campuscareer.resume;

import com.campuscareer.common.Caller;
import com.campuscareer.profile.ProfileResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/resumes")
@PreAuthorize("hasAnyRole('STUDENT', 'ALUMNI')")
public class ResumeController {

    private final ResumeService service;

    public ResumeController(ResumeService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<ResumeResponse> upload(@AuthenticationPrincipal Jwt jwt,
                                                 @RequestParam("file") MultipartFile file) throws IOException {
        ResumeResponse response = service.upload(Caller.from(jwt), file.getOriginalFilename(), file.getBytes());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/me")
    public List<ResumeResponse> mine(@AuthenticationPrincipal Jwt jwt) {
        return service.mine(Caller.from(jwt));
    }

    @GetMapping("/{id}")
    public ResumeResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return service.get(Caller.from(jwt), id);
    }

    @PostMapping("/{id}/apply-to-profile")
    public ProfileResponse apply(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return service.applyToProfile(Caller.from(jwt), id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        service.delete(Caller.from(jwt), id);
        return ResponseEntity.noContent().build();
    }
}
