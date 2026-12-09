package com.campuscareer.mentor;

import java.util.Map;

/** Facts computed once per request and shared by all scorers (embedding similarity per alumnus). */
public record MatchContext(Map<Long, Double> similarityByAlumnus, boolean aiAvailable) {

    double similarity(Long alumnusId) {
        return similarityByAlumnus.getOrDefault(alumnusId, 0.0);
    }
}
