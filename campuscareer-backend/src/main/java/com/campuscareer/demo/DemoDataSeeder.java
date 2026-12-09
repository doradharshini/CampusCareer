package com.campuscareer.demo;

import com.campuscareer.common.Caller;
import com.campuscareer.knowledge.KnowledgeDtos.CreateDocumentRequest;
import com.campuscareer.knowledge.KnowledgeService;
import com.campuscareer.profile.ProfileService;
import com.campuscareer.referral.ReferralDtos.CreateReferralRequest;
import com.campuscareer.referral.ReferralService;
import com.campuscareer.user.User;
import com.campuscareer.user.UserRepository;
import com.campuscareer.user.UserRole;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Random;

/**
 * Fills an empty database with FAKE demo data: invented names, invented companies, an invented college.
 * Runs only with the "demo" Spring profile (--spring.profiles.active=demo) and only once
 * (it stops if student1@example.com already exists).
 */
@Component
@Profile("demo")
@Order(10) // after AdminBootstrap
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    static final String DEMO_PASSWORD = "Demo-Pass-1";

    private static final String[] FIRST = {"Aarav", "Diya", "Kabir", "Meera", "Rohan", "Ananya", "Vikram", "Isha", "Arjun",
            "Nila", "Siddharth", "Tara", "Karthik", "Lakshmi", "Dev", "Priya", "Nikhil", "Kavya", "Rahul", "Sana",
            "Varun", "Pooja", "Aditya", "Riya", "Harish", "Neha", "Gautam", "Divya", "Manoj", "Asha", "Ravi", "Zoya"};
    private static final String[] LAST = {"Raman", "Iyer", "Menon", "Shah", "Kapoor", "Nair", "Reddy", "Das", "Pillai",
            "Joshi", "Rao", "Varma", "Bose", "Kulkarni", "Chandran", "Mehta"};
    private static final String[] DEPARTMENTS = {"Computer Science", "Information Technology", "Electronics", "Mechanical"};
    /** Invented company names. None of these are meant to be real organisations. */
    private static final String[] COMPANIES = {"Nimbus Cloudworks", "Quantra Systems", "BlueOrbit Labs", "Pixelmint Studios",
            "Ferrowave Robotics", "Lumen Health Tech", "Tidewater Analytics", "Kestrel Payments"};

    private record Track(String title, String headline, List<String> skills) {}

    private static final List<Track> TRACKS = List.of(
            new Track("Backend Engineer", "Backend engineer building APIs and microservices",
                    List.of("Java", "Spring Boot", "PostgreSQL", "Docker", "Kafka", "REST APIs")),
            new Track("Frontend Engineer", "Frontend engineer who loves clean UIs",
                    List.of("TypeScript", "Angular", "React", "CSS", "Accessibility")),
            new Track("Data Scientist", "Data scientist working on forecasting models",
                    List.of("Python", "Pandas", "Machine Learning", "SQL", "Statistics")),
            new Track("ML Engineer", "ML engineer shipping LLM and RAG features",
                    List.of("Python", "LLMs", "RAG", "Embeddings", "FastAPI", "Docker")),
            new Track("DevOps Engineer", "Platform engineer automating cloud infrastructure",
                    List.of("Kubernetes", "Docker", "Terraform", "GCP", "CI/CD", "Linux")),
            new Track("Embedded Engineer", "Embedded engineer writing firmware for sensors",
                    List.of("C", "C++", "Embedded Systems", "RTOS", "IoT")),
            new Track("Product Manager", "Product manager for developer tools",
                    List.of("Product Management", "SQL", "User Research", "Agile")),
            new Track("Mobile Engineer", "Android and iOS developer",
                    List.of("Kotlin", "Swift", "Flutter", "REST APIs", "Firebase")));

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final ProfileService profiles;
    private final ReferralService referrals;
    private final KnowledgeService knowledge;
    private final TransactionTemplate transactions;

    public DemoDataSeeder(UserRepository users, PasswordEncoder passwordEncoder, ProfileService profiles,
                          ReferralService referrals, KnowledgeService knowledge, TransactionTemplate transactions) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.profiles = profiles;
        this.referrals = referrals;
        this.knowledge = knowledge;
        this.transactions = transactions;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedTeachers(); // separate check: older demo databases get teachers too
        if (users.existsByEmail("student1@example.com")) {
            log.info("Demo data already present; skipping");
            return;
        }
        log.info("Seeding FAKE demo data (password for demo users: {})", DEMO_PASSWORD);
        String hash = passwordEncoder.encode(DEMO_PASSWORD); // BCrypt is slow on purpose: hash once, reuse for all demo users
        Random random = new Random(42); // fixed seed = the same "random" data every time

        transactions.executeWithoutResult(status -> {
            for (int i = 1; i <= 24; i++) {
                Track track = TRACKS.get((i - 1) % TRACKS.size());
                User u = users.save(User.active("alumni" + i + "@example.com", UserRole.ALUMNI, hash));
                List<String> skills = pick(track.skills(), 3 + random.nextInt(track.skills().size() - 2), random);
                profiles.createInitial(u.getId(), UserRole.ALUMNI, name(i + 7), DEPARTMENTS[i % DEPARTMENTS.length],
                        2012 + (i % 12), skills, COMPANIES[i % COMPANIES.length], track.title());
            }
            for (int i = 1; i <= 8; i++) {
                Track track = TRACKS.get((i * 3) % TRACKS.size());
                User u = users.save(User.active("student" + i + "@example.com", UserRole.STUDENT, hash));
                profiles.createInitial(u.getId(), UserRole.STUDENT, name(i), DEPARTMENTS[i % DEPARTMENTS.length],
                        2027 + (i % 2), pick(track.skills(), 3, random), null, null);
            }
        });

        seedReferrals();
        seedKnowledge();
        log.info("Demo data ready: 24 alumni, 8 students, sample referrals and knowledge documents");
    }

    /** Two fake teachers for Classroom and Prep (classroom-prep-service). Same demo password. */
    private void seedTeachers() {
        if (users.existsByEmail("teacher1@example.com")) {
            return;
        }
        String hash = passwordEncoder.encode(DEMO_PASSWORD);
        transactions.executeWithoutResult(status -> {
            for (int i = 1; i <= 2; i++) {
                User u = users.save(User.active("teacher" + i + "@example.com", UserRole.TEACHER, hash));
                profiles.createInitial(u.getId(), UserRole.TEACHER, name(i + 20), DEPARTMENTS[i % DEPARTMENTS.length],
                        null, List.of(), null, null);
            }
        });
        log.info("Demo teachers ready: teacher1@example.com, teacher2@example.com");
    }

    private void seedReferrals() {
        Long student1 = users.findByEmail("student1@example.com").orElseThrow().getId();
        Long student2 = users.findByEmail("student2@example.com").orElseThrow().getId();
        Long alumni1 = users.findByEmail("alumni1@example.com").orElseThrow().getId();
        Long alumni4 = users.findByEmail("alumni4@example.com").orElseThrow().getId();
        String msg = "Hello! I am a final-year student from our college and I am very interested in this role. "
                + "I have worked on Spring Boot and PostgreSQL projects. Would you be open to referring me?";
        referrals.create(new Caller(student1, UserRole.STUDENT),
                new CreateReferralRequest(alumni1, "Quantra Systems", "Software Engineer I", null, msg));
        referrals.create(new Caller(student1, UserRole.STUDENT),
                new CreateReferralRequest(alumni4, "Ferrowave Robotics", "Graduate ML Engineer", null, msg));
        referrals.create(new Caller(student2, UserRole.STUDENT),
                new CreateReferralRequest(alumni1, "Quantra Systems", "Backend Intern", null, msg));
    }

    private void seedKnowledge() {
        for (DemoDocuments.Doc doc : DemoDocuments.ALL) {
            knowledge.create(null, new CreateDocumentRequest(doc.title(), doc.source(), doc.content()));
        }
    }

    private static String name(int i) {
        return FIRST[i % FIRST.length] + " " + LAST[(i * 7) % LAST.length];
    }

    private static List<String> pick(List<String> from, int n, Random random) {
        List<String> copy = new java.util.ArrayList<>(from);
        java.util.Collections.shuffle(copy, random);
        return copy.subList(0, Math.min(n, copy.size()));
    }
}
