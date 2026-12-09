package com.campuscareer.importer;

import java.util.List;

public record ImportResult(int total, int created, int failed, List<Row> rows) {

    public record Row(int line, String email, String status, String error, String activationToken) {

        static Row created(int line, String email, String token) {
            return new Row(line, email, "CREATED", null, token);
        }

        static Row failed(int line, String email, String error) {
            return new Row(line, email, "FAILED", error, null);
        }
    }
}
