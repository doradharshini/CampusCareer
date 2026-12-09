package com.campuscareer.mentor;

import com.campuscareer.profile.DirectoryEntry;

import java.util.List;
import java.util.Map;

public record MentorMatch(DirectoryEntry alumni, double score, Map<String, Double> breakdown,
                          List<String> sharedSkills, List<String> reasons) {
}
