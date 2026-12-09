package com.campuscareer.profile;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record UpdateProfileRequest(
        @NotBlank @Size(max = 120) String fullName,
        @Size(max = 200) String headline,
        @Size(max = 4000) String bio,
        @Size(max = 100) String department,
        @Min(1950) @Max(2100) Integer graduationYear,
        @Size(max = 255) @Pattern(regexp = "^$|^https?://.+", message = "must start with http:// or https://") String linkedinUrl,
        @Size(max = 30) List<@Size(max = 60) String> skills,
        @Valid AlumniDetails alumni) {
}
