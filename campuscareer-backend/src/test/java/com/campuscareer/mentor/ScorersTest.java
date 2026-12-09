package com.campuscareer.mentor;

import com.campuscareer.ai.VectorMath;
import com.campuscareer.profile.UpdateProfileRequest;
import com.campuscareer.profile.UserProfile;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

class ScorersTest {

    private static final MatchContext NO_AI = new MatchContext(Map.of(), false);

    /** Builds a profile through its normal update path (the method is package-private in another package). */
    private static UserProfile profile(long id, String department, List<String> skills) throws Exception {
        UserProfile p = new UserProfile(id, "Person " + id);
        Method update = UserProfile.class.getDeclaredMethod("update", UpdateProfileRequest.class, boolean.class);
        update.setAccessible(true);
        update.invoke(p, new UpdateProfileRequest("Person " + id, null, null, department, null, null, skills, null), false);
        return p;
    }

    @Test
    void skillOverlapIsShareOfTheStudentsSkills() throws Exception {
        UserProfile student = profile(1, "CS", List.of("Java", "Spring Boot", "Docker", "SQL"));
        UserProfile alumnus = profile(2, "CS", List.of("java", "docker", "sql", "Kafka", "Go"));
        assertThat(new SkillOverlapScorer().score(student, alumnus, NO_AI)).isEqualTo(0.75); // 3 of 4, case-insensitive
    }

    @Test
    void departmentMatchesIgnoringCase() throws Exception {
        assertThat(new DepartmentScorer().score(profile(1, "Computer Science", List.of()),
                profile(2, "computer science", List.of()), NO_AI)).isEqualTo(1.0);
        assertThat(new DepartmentScorer().score(profile(1, "Mechanical", List.of()),
                profile(2, null, List.of()), NO_AI)).isZero();
    }

    @Test
    void weightsAddUpToOne() {
        double total = new SkillOverlapScorer().weight() + new ProfileSimilarityScorer().weight() + new DepartmentScorer().weight();
        assertThat(total).isCloseTo(1.0, within(1e-9));
    }

    @Test
    void cosineOfSameDirectionIsOneAndOfPerpendicularIsZero() {
        assertThat(VectorMath.cosine(new float[]{1, 2}, new float[]{2, 4})).isCloseTo(1.0, within(1e-6));
        assertThat(VectorMath.cosine(new float[]{1, 0}, new float[]{0, 3})).isCloseTo(0.0, within(1e-6));
        assertThat(VectorMath.cosine(new float[]{1, 0}, new float[]{1, 0, 0})).isZero(); // different sizes: no match
    }
}
