package com.campuscareer.user;

/** Who a person is in the app. Must match the CHECK list on users.role (V1, widened in V7). */
public enum UserRole {
    STUDENT,
    ALUMNI,
    ADMIN,
    /** Runs classes, lessons, assignments and quizzes in the classroom-prep-service. */
    TEACHER
}
