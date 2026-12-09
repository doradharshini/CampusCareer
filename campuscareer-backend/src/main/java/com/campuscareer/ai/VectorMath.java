package com.campuscareer.ai;

/** Small maths helpers for embeddings. */
public final class VectorMath {

    private VectorMath() {
    }

    /**
     * Cosine similarity: how much two arrows point the same way. 1 = same direction (same meaning),
     * 0 = unrelated, -1 = opposite. Formula: (a . b) / (|a| * |b|).
     */
    public static double cosine(float[] a, float[] b) {
        if (a == null || b == null || a.length != b.length || a.length == 0) {
            return 0;
        }
        double dot = 0;
        double normA = 0;
        double normB = 0;
        for (int i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
            normA += a[i] * a[i];
            normB += b[i] * b[i];
        }
        if (normA == 0 || normB == 0) {
            return 0;
        }
        return dot / (Math.sqrt(normA) * Math.sqrt(normB));
    }
}
