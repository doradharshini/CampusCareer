package com.campuscareer.importer;

import com.campuscareer.common.BadRequestException;
import com.campuscareer.common.Caller;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@RestController
@PreAuthorize("hasRole('ADMIN')")
public class UserImportController {

    private static final long MAX_BYTES = 1024 * 1024;

    private final UserImportService service;

    public UserImportController(UserImportService service) {
        this.service = service;
    }

    /** multipart/form-data with one part named "file". */
    @PostMapping("/api/admin/import/users")
    public ImportResult importUsers(@AuthenticationPrincipal Jwt jwt, @RequestParam("file") MultipartFile file) throws IOException {
        if (file.isEmpty()) {
            throw new BadRequestException("The file is empty");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new BadRequestException("CSV must be at most 1 MB");
        }
        return service.importCsv(Caller.from(jwt).id(), new String(file.getBytes(), StandardCharsets.UTF_8));
    }
}
