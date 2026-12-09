package com.campuscareer.resume;

import com.campuscareer.common.BadRequestException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Turns an uploaded file into plain text for the AI service. */
@Component
public class ResumeTextExtractor {

    static final int MAX_CHARS = 30_000; // plenty for a resume; protects the AI call from huge inputs

    public String extract(byte[] bytes, FileKind kind) {
        String text = switch (kind) {
            case PDF -> pdfText(bytes);
            case TEXT -> new String(bytes, StandardCharsets.UTF_8);
        };
        String cleaned = text.replace('\u0000', ' ').strip();
        if (cleaned.length() < 30) {
            throw new BadRequestException("Could not read enough text from this file. Scanned image PDFs are not supported.");
        }
        return cleaned.length() <= MAX_CHARS ? cleaned : cleaned.substring(0, MAX_CHARS);
    }

    private static String pdfText(byte[] bytes) {
        try (PDDocument document = Loader.loadPDF(bytes)) { // try-with-resources closes the PDF for us
            if (document.isEncrypted()) {
                throw new BadRequestException("Password-protected PDFs are not supported");
            }
            return new PDFTextStripper().getText(document);
        } catch (IOException e) {
            throw new BadRequestException("This file is not a readable PDF");
        }
    }

    public enum FileKind { PDF, TEXT }
}
