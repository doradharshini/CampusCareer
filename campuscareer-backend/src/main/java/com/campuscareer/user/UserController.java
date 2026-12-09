package com.campuscareer.user;

import com.campuscareer.audit.AuditService;
import com.campuscareer.common.Caller;
import com.campuscareer.common.PageResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;

/** HTTP layer for users. Only an ADMIN may use it (checked before any method runs). */
@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasRole('ADMIN')")
public class UserController {

    private static final int MAX_PAGE_SIZE = 100;

    private final UserService userService;
    private final AuditService auditService;

    public UserController(UserService userService, AuditService auditService) {
        this.userService = userService;
        this.auditService = auditService;
    }

    /** Invite a user. 201 Created + Location header pointing at the new user. */
    @PostMapping
    public ResponseEntity<InvitedUserResponse> invite(@AuthenticationPrincipal Jwt jwt,
                                                      @Valid @RequestBody CreateUserRequest request) {
        InvitedUserResponse invited = userService.invite(request);
        auditService.record(Caller.from(jwt).id(), "USER_INVITED", "USER", invited.user().id(),
                invited.user().email() + " as " + invited.user().role());
        return ResponseEntity.created(URI.create("/api/users/" + invited.user().id())).body(invited);
    }

    @GetMapping("/{id}")
    public UserResponse get(@PathVariable Long id) {
        return userService.get(id);
    }

    @PostMapping("/{id}/reinvite")
    public InvitedUserResponse reinvite(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        InvitedUserResponse response = userService.reinvite(id);
        auditService.record(Caller.from(jwt).id(), "USER_REINVITED", "USER", id, response.user().email());
        return response;
    }

    @PostMapping("/{id}/status")
    public UserResponse changeStatus(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
                                     @Valid @RequestBody ChangeStatusRequest request) {
        Long actorId = Caller.from(jwt).id();
        UserResponse response = userService.changeStatus(actorId, id, request.status());
        auditService.record(actorId, "USER_STATUS_CHANGED", "USER", id, response.email() + " -> " + request.status());
        return response;
    }

    /** List users, newest first. Optional filter: ?role=ALUMNI. Paging: ?page=0&size=20. */
    @GetMapping
    public PageResponse<UserResponse> list(@RequestParam(required = false) UserRole role,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "20") int size) {
        int safeSize = Math.clamp(size, 1, MAX_PAGE_SIZE); // never let a caller ask for a million rows
        int safePage = Math.max(page, 0);
        return userService.list(role, PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt")));
    }
}
