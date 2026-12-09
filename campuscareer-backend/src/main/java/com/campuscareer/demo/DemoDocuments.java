package com.campuscareer.demo;

import java.util.List;

/** Invented knowledge-base documents for the fictional "Example Institute of Technology" (EIT). */
final class DemoDocuments {

    record Doc(String title, String source, String content) {}

    private DemoDocuments() {
    }

    static final List<Doc> ALL = List.of(
            new Doc("Placement Policy 2026-27", "EIT Placement Cell", """
                    Eligibility. Students of the final year with a CGPA of 6.5 or above and no active backlogs are eligible \
                    to register for campus placements. Students with one active backlog may register for internship-only drives.

                    One offer rule. A student who accepts an offer from a company with a package above 8 LPA may not sit for \
                    further placement drives, except for "dream companies" listed by the placement cell. A student may hold at most \
                    two offers at a time.

                    Registration. Registration for the placement season opens on 1 July and closes on 31 July every year. Students \
                    must upload an up-to-date resume in PDF format and complete the aptitude orientation session before registering.

                    Attendance. Students who register for a drive and do not attend the test or interview without informing the \
                    placement cell 24 hours in advance will be barred from the next two drives.

                    Contact. The placement cell office is in the Admin Block, Room 104, open Monday to Friday, 10 am to 5 pm. \
                    Email: placements@eit.example"""),
            new Doc("Internship Guidelines", "EIT Placement Cell", """
                    Duration. Internships for credit must be at least 8 weeks long. Summer internships run from May to July. \
                    Students in the third year may take a semester-long internship in the eighth semester with approval from the \
                    head of the department.

                    Approval. Before joining, the student submits the offer letter and a no-objection form to the department \
                    internship coordinator. Internships at unregistered companies need an additional verification letter.

                    Evaluation. At the end of the internship the student submits a report of 15 to 25 pages and a completion \
                    certificate, and gives a 10-minute presentation. Internships are graded on the report (40 percent), the \
                    presentation (30 percent) and the company mentor's feedback (30 percent).

                    Preparation tips. Start applying three months early. Build two solid projects with code on a public \
                    repository, practise data structures and algorithms for 30 minutes a day, and ask alumni for mock interviews."""),
            new Doc("Alumni Referral Programme", "EIT Alumni Office", """
                    What it is. The alumni referral programme lets current students ask alumni working in the industry to refer \
                    them for open roles. A referral is a recommendation, not a guarantee of an interview.

                    How to request. Find an alumnus in the directory who is open to referrals. Send a short, polite request that \
                    names the exact role and company, includes a link to the job posting, and explains in two or three sentences why \
                    you fit the role. Attach an updated resume to your profile before sending.

                    Etiquette. Send at most one open request to the same alumnus. If the alumnus does not reply within 14 days the \
                    request expires automatically; do not send repeated messages. If an alumnus declines, thank them and move on.

                    After a referral. Tell the alumnus about the outcome of your application. Alumni volunteer their time, so a \
                    thank-you note matters."""),
            new Doc("Career Preparation FAQ", "EIT Career Development Centre", """
                    How should I prepare for technical interviews? Practise data structures and algorithms regularly, revise core \
                    subjects (operating systems, databases, networks, object-oriented programming), and be ready to explain every \
                    project on your resume in depth, including the trade-offs you made.

                    What makes a good resume? One page for freshers, clear sections for education, projects, skills and internships, \
                    numbers that show impact (for example "reduced API latency by 30 percent"), and no spelling mistakes. Use a simple \
                    layout that software can read; avoid images of text.

                    Does the college offer mock interviews? Yes. The Career Development Centre runs mock interviews every Saturday \
                    from August to November. Book a slot on the notice board portal at least three days in advance.

                    How do I find a mentor? Use the mentor matching page. It suggests alumni whose skills and background are close to \
                    yours. Ask for a 20-minute conversation with specific questions instead of a general "please guide me"."""));
}
