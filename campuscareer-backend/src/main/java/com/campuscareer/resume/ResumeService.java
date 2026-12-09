package com.campuscareer.resume;

import com.campuscareer.ai.AiClient;
import com.campuscareer.ai.AiDtos.ParsedResume;
import com.campuscareer.common.AiUnavailableException;
import com.campuscareer.common.BadRequestException;
import com.campuscareer.common.Caller;
import com.campuscareer.common.NotFoundException;
import com.campuscareer.profile.ProfileResponse;
import com.campuscareer.profile.ProfileService;
import com.campuscareer.resume.ResumeTextExtractor.FileKind;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

/**
 * Upload -> store file -> extract text -> AI parses it -> save JSON.
 * Deliberately NOT one big transaction: we never hold a database transaction open while waiting
 * seconds for the AI. Each save is its own short transaction.
 */
@Service
public class ResumeService {

    static final long MAX_BYTES = 2L * 1024 * 1024;

    private final ResumeRepository resumes;
    private final ResumeStorage storage;
    private final ResumeTextExtractor extractor;
    private final AiClient ai;
    private final ProfileService profileService;
    private final JsonMapper json;

    public ResumeService(ResumeRepository resumes, ResumeStorage storage, ResumeTextExtractor extractor, AiClient ai,
                         ProfileService profileService, JsonMapper json) {
        this.resumes = resumes;
        this.storage = storage;
        this.extractor = extractor;
        this.ai = ai;
        this.profileService = profileService;
        this.json = json;
    }

    public ResumeResponse upload(Caller caller, String filename, byte[] bytes) {
        if (bytes.length == 0) {
            throw new BadRequestException("The file is empty");
        }
        if (bytes.length > MAX_BYTES) {
            throw new BadRequestException("Resume must be at most 2 MB");
        }
        FileKind kind = detectKind(filename, bytes);
        String text = extractor.extract(bytes, kind); // fails fast (400) before anything is stored

        String safeName = filename == null || filename.isBlank() ? "resume" : filename.replaceAll("[\\\\/]", "_");
        String key = storage.save(bytes, kind == FileKind.PDF ? ".pdf" : ".txt");
        Resume resume = resumes.save(new Resume(caller.id(), truncate(safeName, 255),
                kind == FileKind.PDF ? "application/pdf" : "text/plain", bytes.length, key));

        ParsedResume parsed = null;
        try {
            parsed = ai.parseResume(text);
            resume.markParsed(json.writeValueAsString(parsed), Instant.now());
        } catch (AiUnavailableException e) {
            resume.markFailed("AI parsing is unavailable right now. Delete and upload again later.", Instant.now());
        }
        resumes.save(resume);
        return ResumeResponse.from(resume, parsed);
    }

    @Transactional(readOnly = true)
    public List<ResumeResponse> mine(Caller caller) {
        return resumes.findByUserIdOrderByUploadedAtDesc(caller.id()).stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public ResumeResponse get(Caller caller, Long id) {
        return toResponse(owned(caller, id));
    }

    public ProfileResponse applyToProfile(Caller caller, Long id) {
        Resume resume = owned(caller, id);
        ParsedResume parsed = parse(resume);
        if (parsed == null) {
            throw new BadRequestException("This resume has not been parsed");
        }
        List<String> skills = parsed.skills() == null ? List.of() : parsed.skills();
        return profileService.mergeFromResume(caller, parsed.fullName(), parsed.headline(), skills);
    }

    @Transactional
    public void delete(Caller caller, Long id) {
        Resume resume = owned(caller, id);
        resumes.delete(resume);
        storage.delete(resume.getStorageKey());
    }

    /** Someone else's resume looks exactly like a missing one (404), so ids cannot be probed. */
    private Resume owned(Caller caller, Long id) {
        return resumes.findById(id)
                .filter(r -> r.getUserId().equals(caller.id()))
                .orElseThrow(() -> new NotFoundException("Resume " + id + " not found"));
    }

    private ResumeResponse toResponse(Resume r) {
        return ResumeResponse.from(r, parse(r));
    }

    private ParsedResume parse(Resume r) {
        return r.getParsedJson() == null ? null : json.readValue(r.getParsedJson(), ParsedResume.class);
    }

    /** Trust the bytes, not the file name: a real PDF starts with "%PDF-". */
    static FileKind detectKind(String filename, byte[] bytes) {
        String name = filename == null ? "" : filename.toLowerCase(Locale.ROOT);
        boolean looksPdf = bytes.length >= 5 && new String(bytes, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-");
        if (name.endsWith(".pdf")) {
            if (!looksPdf) {
                throw new BadRequestException("This file is not a real PDF");
            }
            return FileKind.PDF;
        }
        if (name.endsWith(".txt") && !looksPdf) {
            return FileKind.TEXT;
        }
        throw new BadRequestException("Only .pdf and .txt files are accepted");
    }

    private static String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }
}
