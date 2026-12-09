package com.campuscareer.referral;

import com.campuscareer.common.Caller;
import com.campuscareer.referral.ReferralDtos.ActionRequest;
import com.campuscareer.referral.ReferralDtos.CreateReferralRequest;
import com.campuscareer.referral.ReferralDtos.DraftReferralRequest;
import com.campuscareer.referral.ReferralDtos.DraftResponse;
import com.campuscareer.referral.ReferralDtos.ReferralResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/referrals")
public class ReferralController {

    private final ReferralService service;

    public ReferralController(ReferralService service) {
        this.service = service;
    }

    @PostMapping
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<ReferralResponse> create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateReferralRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(Caller.from(jwt), request));
    }

    @PostMapping("/draft")
    @PreAuthorize("hasRole('STUDENT')")
    public DraftResponse draft(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DraftReferralRequest request) {
        return service.draft(Caller.from(jwt), request);
    }

    @GetMapping
    public List<ReferralResponse> list(@AuthenticationPrincipal Jwt jwt,
                                       @RequestParam String box,
                                       @RequestParam(required = false) ReferralStatus status) {
        return service.list(Caller.from(jwt), box, status);
    }

    @GetMapping("/{id}")
    public ReferralResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return service.get(Caller.from(jwt), id);
    }

    @PostMapping("/{id}/accept")
    @PreAuthorize("hasRole('ALUMNI')")
    public ReferralResponse accept(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @Valid @RequestBody(required = false) ActionRequest body) {
        return service.act(Caller.from(jwt), id, ReferralAction.ACCEPT, note(body));
    }

    @PostMapping("/{id}/decline")
    @PreAuthorize("hasRole('ALUMNI')")
    public ReferralResponse decline(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @Valid @RequestBody(required = false) ActionRequest body) {
        return service.act(Caller.from(jwt), id, ReferralAction.DECLINE, note(body));
    }

    @PostMapping("/{id}/refer")
    @PreAuthorize("hasRole('ALUMNI')")
    public ReferralResponse refer(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @Valid @RequestBody(required = false) ActionRequest body) {
        return service.act(Caller.from(jwt), id, ReferralAction.REFER, note(body));
    }

    @PostMapping("/{id}/withdraw")
    @PreAuthorize("hasRole('STUDENT')")
    public ReferralResponse withdraw(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @Valid @RequestBody(required = false) ActionRequest body) {
        return service.act(Caller.from(jwt), id, ReferralAction.WITHDRAW, note(body));
    }

    private static String note(ActionRequest body) {
        return body == null ? null : body.note();
    }
}
