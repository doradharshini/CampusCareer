package com.campuscareer.profile;

import com.campuscareer.common.Caller;
import com.campuscareer.common.NotFoundException;
import com.campuscareer.common.PageResponse;
import com.campuscareer.user.User;
import com.campuscareer.user.UserRepository;
import com.campuscareer.user.UserRole;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ProfileService {

    private final UserProfileRepository profiles;
    private final UserRepository users;

    public ProfileService(UserProfileRepository profiles, UserRepository users) {
        this.profiles = profiles;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public ProfileResponse getMine(Caller caller) {
        UserProfile profile = profiles.findById(caller.id())
                .orElseThrow(() -> new NotFoundException("You have not created your profile yet"));
        return ProfileResponse.from(profile, user(caller.id()), true);
    }

    /** Create or update ("upsert") the caller's own profile. Alumni fields are ignored for non-alumni. */
    @Transactional
    public ProfileResponse upsertMine(Caller caller, UpdateProfileRequest request) {
        User user = user(caller.id());
        UserProfile profile = profiles.findById(caller.id())
                .orElseGet(() -> new UserProfile(caller.id(), request.fullName()));
        profile.update(request, user.getRole() == UserRole.ALUMNI);
        return ProfileResponse.from(profiles.save(profile), user, true);
    }

    @Transactional(readOnly = true)
    public ProfileResponse get(Caller viewer, Long userId) {
        UserProfile profile = profiles.findById(userId)
                .orElseThrow(() -> new NotFoundException("Profile " + userId + " not found"));
        boolean showEmail = viewer.isAdmin() || viewer.id().equals(userId);
        return ProfileResponse.from(profile, user(userId), showEmail);
    }

    @Transactional(readOnly = true)
    public Optional<UserProfile> find(Long userId) {
        return profiles.findById(userId);
    }

    /** Many profiles in one query, keyed by user id (avoids one query per row in lists). */
    @Transactional(readOnly = true)
    public Map<Long, UserProfile> findAll(Collection<Long> userIds) {
        return profiles.findAllById(userIds).stream()
                .collect(Collectors.toMap(UserProfile::getUserId, Function.identity()));
    }

    @Transactional(readOnly = true)
    public PageResponse<DirectoryEntry> searchAlumni(String q, String skill, String company, Integer year, Pageable pageable) {
        return PageResponse.of(
                profiles.searchAlumni(likePattern(q), exact(skill), likePattern(company), year, pageable),
                DirectoryEntry::from);
    }

    /** Used by the CSV import and the demo seeder to create a first profile next to a new user. */
    @Transactional
    public void createInitial(Long userId, UserRole role, String fullName, String department, Integer graduationYear,
                              Collection<String> skills, String company, String jobTitle) {
        UserProfile profile = new UserProfile(userId, fullName);
        profile.setBasics(department, graduationYear);
        profile.replaceSkills(skills);
        if (role == UserRole.ALUMNI) {
            profile.updateAlumni(new AlumniDetails(company, jobTitle, null, null, true, true));
        }
        profiles.save(profile);
    }

    /** Used by the resume feature: add parsed skills, fill an empty name or headline. */
    @Transactional
    public ProfileResponse mergeFromResume(Caller caller, String fullName, String headline, Collection<String> skills) {
        User user = user(caller.id());
        UserProfile profile = profiles.findById(caller.id()).orElseGet(() -> {
            String name = fullName != null && !fullName.isBlank() ? fullName : user.getEmail();
            return new UserProfile(caller.id(), name);
        });
        profile.fillBlanks(fullName, headline);
        profile.addSkills(skills);
        return ProfileResponse.from(profiles.save(profile), user, true);
    }

    private User user(Long id) {
        return users.findById(id).orElseThrow(() -> new NotFoundException("User " + id + " not found"));
    }

    private static String likePattern(String value) {
        String v = exact(value);
        return v == null ? null : "%" + v + "%";
    }

    private static String exact(String value) {
        return value == null || value.isBlank() ? null : value.trim().toLowerCase(Locale.ROOT);
    }
}
