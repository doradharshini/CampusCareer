package com.campuscareer.referral;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class ReferralDtos {

    private ReferralDtos() {
    }

    public record CreateReferralRequest(
            @NotNull Long alumniId,
            @NotBlank @Size(max = 120) String company,
            @NotBlank @Size(max = 120) String jobTitle,
            @Size(max = 500) @Pattern(regexp = "^$|^https?://.+", message = "must start with http:// or https://") String jobUrl,
            @NotBlank @Size(min = 20, max = 2000) String message) {}

    public record DraftReferralRequest(
            @NotNull Long alumniId,
            @NotBlank @Size(max = 120) String company,
            @NotBlank @Size(max = 120) String jobTitle,
            @Size(max = 500) String jobUrl,
            @Size(max = 500) String note) {}

    public record ActionRequest(@Size(max = 1000) String note) {}

    public record DraftResponse(String message, String mode) {}

    public record StudentSide(Long userId, String fullName, String email) {}

    public record AlumniSide(Long userId, String fullName, String company, String jobTitle, String email) {}

    public record ReferralResponse(Long id, StudentSide student, AlumniSide alumni, String company, String jobTitle,
                                   String jobUrl, String message, String responseNote, ReferralStatus status,
                                   List<ReferralAction> allowedActions, Instant createdAt, Instant updatedAt) {}
}
