package com.campuscareer.resume;

import com.campuscareer.common.BadRequestException;
import com.campuscareer.resume.ResumeTextExtractor.FileKind;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** We trust the file's first bytes, not its name. */
class ResumeFileKindTest {

    private static byte[] bytes(String s) {
        return s.getBytes(StandardCharsets.US_ASCII);
    }

    @Test
    void realPdfAndTextAreAccepted() {
        assertThat(ResumeService.detectKind("cv.PDF", bytes("%PDF-1.7 ..."))).isEqualTo(FileKind.PDF);
        assertThat(ResumeService.detectKind("cv.txt", bytes("Asha Raman ..."))).isEqualTo(FileKind.TEXT);
    }

    @Test
    void renamedFilesAreRejected() {
        assertThatThrownBy(() -> ResumeService.detectKind("cv.pdf", bytes("just text")))
                .isInstanceOf(BadRequestException.class).hasMessage("This file is not a real PDF");
        assertThatThrownBy(() -> ResumeService.detectKind("cv.txt", bytes("%PDF-1.7")))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> ResumeService.detectKind("cv.exe", bytes("MZ...")))
                .hasMessage("Only .pdf and .txt files are accepted");
    }
}
