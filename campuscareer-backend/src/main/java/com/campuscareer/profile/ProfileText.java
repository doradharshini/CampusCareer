package com.campuscareer.profile;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Tidies user-typed text before it is stored. */
final class ProfileText {

    static final int MAX_SKILLS = 30;
    static final int MAX_SKILL_LENGTH = 60;

    private ProfileText() {
    }

    /** Trim, squeeze inner spaces, turn "" into null, cut to the column size. */
    static String clean(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim().replaceAll("\\s+", " ");
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() <= maxLength ? trimmed : trimmed.substring(0, maxLength);
    }

    /** "java", "Java ", "JAVA" count as one skill; the first spelling wins. Keeps at most 30. */
    static Set<String> skills(Collection<String> raw) {
        Map<String, String> byKey = new LinkedHashMap<>();
        if (raw != null) {
            for (String s : raw) {
                String cleaned = clean(s, MAX_SKILL_LENGTH);
                if (cleaned != null && byKey.size() < MAX_SKILLS) {
                    byKey.putIfAbsent(cleaned.toLowerCase(Locale.ROOT), cleaned);
                }
            }
        }
        return new LinkedHashSet<>(byKey.values());
    }
}
