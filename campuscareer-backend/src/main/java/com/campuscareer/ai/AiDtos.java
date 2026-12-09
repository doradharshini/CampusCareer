package com.campuscareer.ai;

import java.util.List;

/**
 * The JSON shapes exchanged with the Python AI service (camelCase on both sides).
 * Grouped in one file because they are small and only make sense together.
 */
public final class AiDtos {

    private AiDtos() {
    }

    // ---------- resume parsing ----------
    public record ResumeParseRequest(String text) {}

    public record Education(String institution, String degree, String year) {}

    public record Experience(String company, String title, String startDate, String endDate, String summary) {}

    public record ParsedResume(String fullName, String email, String phone, String headline, String summary,
                               List<String> skills, List<Education> education, List<Experience> experience,
                               Double totalYearsExperience, String mode) {}

    // ---------- embeddings ----------
    public record EmbedRequest(List<String> texts) {}

    public record EmbedResponse(List<float[]> vectors, int dim, String provider) {}

    // ---------- question answering ----------
    public record QaChunk(String id, String title, String content) {}

    public record QaRequest(String question, List<QaChunk> chunks) {}

    public record QaAnswer(String answer, List<String> citedIds, String mode) {}

    // ---------- referral drafting ----------
    public record StudentInfo(String fullName, String department, Integer graduationYear, String headline, List<String> skills) {}

    public record AlumniInfo(String fullName, String company, String jobTitle) {}

    public record JobInfo(String company, String title, String url) {}

    public record ReferralDraftRequest(StudentInfo student, AlumniInfo alumni, JobInfo job, String note) {}

    public record DraftResult(String message, String mode) {}

    // ---------- health ----------
    public record AiHealth(String status, String mode, String embeddingProvider) {}
}
