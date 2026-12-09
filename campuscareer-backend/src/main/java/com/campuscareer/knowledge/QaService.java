package com.campuscareer.knowledge;

import com.campuscareer.ai.AiClient;
import com.campuscareer.ai.AiDtos.QaAnswer;
import com.campuscareer.ai.AiDtos.QaChunk;
import com.campuscareer.ai.VectorMath;
import com.campuscareer.knowledge.KnowledgeDtos.AskResponse;
import com.campuscareer.knowledge.KnowledgeDtos.Source;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The "answering" half of RAG (Retrieval-Augmented Generation):
 *   1. RETRIEVE: embed the question, find the 5 chunks whose embeddings are closest (cosine similarity).
 *   2. AUGMENT: hand those chunks to the AI as the only allowed source of facts.
 *   3. GENERATE: the AI writes an answer that cites the chunks as [1], [2] ...
 * If nothing relevant is found we say so, instead of letting the AI guess (that is how we avoid made-up answers).
 */
@Service
public class QaService {

    static final int TOP_K = 5;
    static final double MIN_SCORE = 0.15;
    private static final String NOT_FOUND =
            "I could not find this in the college knowledge base. Please contact the placement cell for help.";

    private final KnowledgeChunkRepository chunks;
    private final KnowledgeDocumentRepository documents;
    private final AiClient ai;

    public QaService(KnowledgeChunkRepository chunks, KnowledgeDocumentRepository documents, AiClient ai) {
        this.chunks = chunks;
        this.documents = documents;
        this.ai = ai;
    }

    /** Not @Transactional on purpose: no database connection is held while we wait for the AI. */
    public AskResponse ask(String question) {
        float[] q = ai.embed(List.of(question.strip())).getFirst();

        // Brute-force search: compare with every chunk. Fine for a few thousand chunks;
        // with pgvector, Postgres would do this with an index instead ("ORDER BY embedding <=> :q LIMIT 5").
        record Scored(KnowledgeChunk chunk, double score) {}
        List<Scored> top = chunks.findByEmbeddingIsNotNull().stream()
                .map(c -> new Scored(c, VectorMath.cosine(q, c.getEmbedding())))
                .filter(s -> s.score() >= MIN_SCORE)
                .sorted(Comparator.comparingDouble(Scored::score).reversed())
                .limit(TOP_K)
                .toList();
        if (top.isEmpty()) {
            return new AskResponse(NOT_FOUND, "none", List.of());
        }

        Set<Long> docIds = top.stream().map(s -> s.chunk().getDocumentId()).collect(Collectors.toSet());
        Map<Long, KnowledgeDocument> docs = documents.findAllById(docIds).stream()
                .collect(Collectors.toMap(KnowledgeDocument::getId, Function.identity()));

        List<QaChunk> context = new ArrayList<>();
        List<Source> sources = new ArrayList<>();
        for (int i = 0; i < top.size(); i++) {
            KnowledgeChunk c = top.get(i).chunk();
            String title = docs.containsKey(c.getDocumentId()) ? docs.get(c.getDocumentId()).getTitle() : "Document";
            String index = String.valueOf(i + 1); // the AI cites by these numbers: [1], [2] ...
            context.add(new QaChunk(index, title, c.getContent()));
            sources.add(new Source(i + 1, c.getDocumentId(), title, c.getId(), snippet(c.getContent()), round(top.get(i).score())));
        }

        QaAnswer answer = ai.answer(question.strip(), context);
        Set<String> cited = new HashSet<>(answer.citedIds() == null ? List.of() : answer.citedIds());
        List<Source> shown = cited.isEmpty()
                ? sources
                : sources.stream().filter(s -> cited.contains(String.valueOf(s.index()))).toList();
        return new AskResponse(answer.answer(), answer.mode(), shown);
    }

    private static String snippet(String text) {
        return text.length() <= 240 ? text : text.substring(0, 240) + "...";
    }

    private static double round(double v) {
        return Math.round(v * 1000) / 1000.0;
    }
}
