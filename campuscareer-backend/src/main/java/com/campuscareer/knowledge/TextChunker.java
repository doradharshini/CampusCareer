package com.campuscareer.knowledge;

import java.util.ArrayList;
import java.util.List;

/**
 * Cuts a long document into chunks of about 800 characters, breaking at paragraph or sentence ends,
 * with a small overlap so a fact that sits on a boundary is not lost.
 *
 * Why chunk at all? An embedding of a whole 20-page document is a blurry average of everything in it.
 * A small chunk has one clear meaning, so search can find exactly the paragraph that answers the question.
 */
final class TextChunker {

    static final int TARGET = 800;
    static final int OVERLAP = 150;

    private TextChunker() {
    }

    static List<String> chunk(String text) {
        List<String> sentences = splitIntoSentences(text);
        List<String> chunks = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        for (String sentence : sentences) {
            if (current.length() + sentence.length() > TARGET && !current.isEmpty()) {
                chunks.add(current.toString().strip());
                String tail = tail(current.toString());
                current.setLength(0);
                current.append(tail);
            }
            current.append(sentence);
        }
        if (!current.toString().isBlank()) {
            chunks.add(current.toString().strip());
        }
        return chunks;
    }

    /** Sentences end at ". ", "? ", "! " or a blank line. Very long sentences are hard-cut. */
    private static List<String> splitIntoSentences(String text) {
        List<String> parts = new ArrayList<>();
        for (String piece : text.replace("\r\n", "\n").split("(?<=[.!?])\\s+|\\n\\s*\\n")) {
            String p = piece.strip();
            if (p.isEmpty()) {
                continue;
            }
            for (int i = 0; i < p.length(); i += TARGET) {
                parts.add(p.substring(i, Math.min(p.length(), i + TARGET)) + " ");
            }
        }
        return parts;
    }

    /** The last ~150 characters, started at a word boundary, carried into the next chunk. */
    private static String tail(String chunk) {
        if (chunk.length() <= OVERLAP) {
            return chunk;
        }
        String end = chunk.substring(chunk.length() - OVERLAP);
        int space = end.indexOf(' ');
        return space < 0 ? end : end.substring(space + 1);
    }
}
