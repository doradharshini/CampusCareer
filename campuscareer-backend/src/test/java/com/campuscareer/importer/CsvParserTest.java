package com.campuscareer.importer;

import com.campuscareer.common.BadRequestException;
import com.campuscareer.user.UserRole;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CsvParserTest {

    @Test
    void parsesQuotesCommasBomAndBlankLines() {
        String csv = "﻿a,b,c\r\n\"Rao, Asha\",\"say \"\"hi\"\"\",3\n\n";
        List<List<String>> rows = CsvParser.parse(csv);
        assertThat(rows).containsExactly(List.of("a", "b", "c"), List.of("Rao, Asha", "say \"hi\"", "3"));
    }

    @Test
    void rowIsValidatedIntoAParsedRow() {
        var row = UserImportService.ParsedRow.from(List.of(
                "hari@example.com", "alumni", "Hari Prasad", "CS", "2018", "Tidewater Analytics", "Data Engineer", "Python; SQL ;"));
        assertThat(row.role()).isEqualTo(UserRole.ALUMNI);
        assertThat(row.graduationYear()).isEqualTo(2018);
        assertThat(row.skills()).containsExactly("Python", "SQL");
    }

    @Test
    void badRowsGiveHumanMessages() {
        assertThatThrownBy(() -> UserImportService.ParsedRow.from(List.of("x@example.com", "ADMIN", "A", "", "", "", "", "")))
                .isInstanceOf(BadRequestException.class).hasMessage("Admins cannot be imported");
        assertThatThrownBy(() -> UserImportService.ParsedRow.from(List.of("x@example.com", "STUDENT", "A", "", "20x6", "", "", "")))
                .hasMessage("graduation_year must be a number");
        assertThatThrownBy(() -> UserImportService.ParsedRow.from(List.of("x@example.com", "STUDENT")))
                .hasMessageContaining("Expected 8 columns");
    }
}
