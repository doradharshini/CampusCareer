package com.campuscareer.knowledge;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class TextChunkerTest {

    @Test
    void shortTextIsOneChunk() {
        assertThat(TextChunker.chunk("One short paragraph. Two sentences.")).hasSize(1);
    }

    @Test
    void longTextIsSplitWithOverlapAndNoChunkIsHuge() {
        String sentence = "Students must register for placements before the end of July every year. ";
        String text = sentence.repeat(60); // about 4,400 characters
        List<String> chunks = TextChunker.chunk(text);

        assertThat(chunks).hasSizeGreaterThan(4);
        assertThat(chunks).allSatisfy(c -> assertThat(c.length()).isLessThanOrEqualTo(TextChunker.TARGET + TextChunker.OVERLAP + 100));
        // overlap: the start of chunk 2 repeats words from the end of chunk 1
        String endOfFirst = chunks.get(0).substring(chunks.get(0).length() - 40);
        assertThat(chunks.get(1)).contains(endOfFirst.substring(endOfFirst.indexOf(' ') + 1, endOfFirst.indexOf(' ') + 15));
    }

    @Test
    void aVeryLongSentenceIsHardCut() {
        List<String> chunks = TextChunker.chunk("x".repeat(2000));
        assertThat(chunks).allSatisfy(c -> assertThat(c.length()).isLessThanOrEqualTo(TextChunker.TARGET + TextChunker.OVERLAP + 10));
    }
}
