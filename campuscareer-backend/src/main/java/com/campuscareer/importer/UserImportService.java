package com.campuscareer.importer;

import com.campuscareer.audit.AuditService;
import com.campuscareer.common.BadRequestException;
import com.campuscareer.common.ConflictException;
import com.campuscareer.profile.ProfileService;
import com.campuscareer.user.CreateUserRequest;
import com.campuscareer.user.InvitedUserResponse;
import com.campuscareer.user.UserRole;
import com.campuscareer.user.UserService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Bulk invite from a CSV file. Each row is imported in ITS OWN transaction:
 * one bad row is reported as FAILED and does not undo the good rows.
 */
@Service
public class UserImportService {

    static final List<String> HEADER =
            List.of("email", "role", "full_name", "department", "graduation_year", "company", "job_title", "skills");
    static final int MAX_ROWS = 500;
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final UserService userService;
    private final ProfileService profileService;
    private final AuditService auditService;
    private final TransactionTemplate transactions;

    public UserImportService(UserService userService, ProfileService profileService, AuditService auditService,
                             TransactionTemplate transactions) {
        this.userService = userService;
        this.profileService = profileService;
        this.auditService = auditService;
        this.transactions = transactions;
    }

    public ImportResult importCsv(Long actorId, String csvText) {
        List<List<String>> rows = CsvParser.parse(csvText);
        if (rows.isEmpty()) {
            throw new BadRequestException("The file is empty");
        }
        List<String> header = rows.getFirst().stream().map(String::toLowerCase).toList();
        if (!header.equals(HEADER)) {
            throw new BadRequestException("First line must be exactly: " + String.join(",", HEADER));
        }
        if (rows.size() - 1 > MAX_ROWS) {
            throw new BadRequestException("At most " + MAX_ROWS + " rows per file");
        }

        List<ImportResult.Row> results = new ArrayList<>();
        for (int i = 1; i < rows.size(); i++) {
            int line = i + 1; // line 1 is the header; humans count from 1
            results.add(importRow(line, rows.get(i)));
        }
        int created = (int) results.stream().filter(r -> r.status().equals("CREATED")).count();
        auditService.record(actorId, "USERS_IMPORTED", "USER", null,
                created + " created, " + (results.size() - created) + " failed");
        return new ImportResult(results.size(), created, results.size() - created, results);
    }

    private ImportResult.Row importRow(int line, List<String> cells) {
        String email = cells.isEmpty() ? "" : cells.getFirst();
        try {
            ParsedRow row = ParsedRow.from(cells);
            // TransactionTemplate = "run this block in a transaction" without @Transactional.
            InvitedUserResponse invited = transactions.execute(status -> {
                InvitedUserResponse response = userService.invite(new CreateUserRequest(row.email(), row.role()));
                profileService.createInitial(response.user().id(), row.role(), row.fullName(), row.department(),
                        row.graduationYear(), row.skills(), row.company(), row.jobTitle());
                return response;
            });
            return ImportResult.Row.created(line, invited.user().email(), invited.activationToken());
        } catch (BadRequestException | ConflictException e) {
            return ImportResult.Row.failed(line, email, e.getMessage());
        } catch (RuntimeException e) {
            return ImportResult.Row.failed(line, email, "Could not import this row");
        }
    }

    /** One CSV line checked and converted. Throws BadRequestException with a human message. */
    record ParsedRow(String email, UserRole role, String fullName, String department, Integer graduationYear,
                     String company, String jobTitle, List<String> skills) {

        static ParsedRow from(List<String> c) {
            if (c.size() != HEADER.size()) {
                throw new BadRequestException("Expected " + HEADER.size() + " columns but found " + c.size());
            }
            String email = c.get(0);
            if (!EMAIL.matcher(email).matches() || email.length() > 255) {
                throw new BadRequestException("Invalid email");
            }
            UserRole role;
            try {
                role = UserRole.valueOf(c.get(1).toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new BadRequestException("Role must be STUDENT or ALUMNI");
            }
            if (role == UserRole.ADMIN) {
                throw new BadRequestException("Admins cannot be imported");
            }
            if (c.get(2).isBlank()) {
                throw new BadRequestException("full_name is required");
            }
            Integer year = null;
            if (!c.get(4).isBlank()) {
                try {
                    year = Integer.valueOf(c.get(4));
                } catch (NumberFormatException e) {
                    throw new BadRequestException("graduation_year must be a number");
                }
                if (year < 1950 || year > 2100) {
                    throw new BadRequestException("graduation_year must be between 1950 and 2100");
                }
            }
            List<String> skills = Arrays.stream(c.get(7).split(";")).map(String::trim).filter(s -> !s.isEmpty()).toList();
            return new ParsedRow(email, role, c.get(2), c.get(3), year, c.get(5), c.get(6), skills);
        }
    }
}
