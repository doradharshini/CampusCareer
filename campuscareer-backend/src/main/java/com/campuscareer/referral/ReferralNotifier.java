package com.campuscareer.referral;

import com.campuscareer.notification.NotificationService;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Listens to referral events and tells the other person. Runs inside the same transaction as the change. */
@Component
public class ReferralNotifier {

    private static final String LINK = "/referrals";

    private final NotificationService notifications;

    public ReferralNotifier(NotificationService notifications) {
        this.notifications = notifications;
    }

    @EventListener
    public void on(ReferralEvent e) {
        String job = e.jobTitle() + " at " + e.company();
        switch (e.status()) {
            case REQUESTED -> notifications.notify(e.alumniId(), "REFERRAL_REQUESTED",
                    e.studentName() + " asked you for a referral: " + job, LINK);
            case ACCEPTED -> notifications.notify(e.studentId(), "REFERRAL_ACCEPTED",
                    e.alumniName() + " accepted your referral request for " + job, LINK);
            case REFERRED -> notifications.notify(e.studentId(), "REFERRAL_REFERRED",
                    e.alumniName() + " has referred you for " + job + ". Good luck!", LINK);
            case DECLINED -> notifications.notify(e.studentId(), "REFERRAL_DECLINED",
                    e.alumniName() + " declined your referral request for " + job, LINK);
            case WITHDRAWN -> notifications.notify(e.alumniId(), "REFERRAL_WITHDRAWN",
                    e.studentName() + " withdrew the referral request for " + job, LINK);
            case EXPIRED -> notifications.notify(e.studentId(), "REFERRAL_EXPIRED",
                    "Your referral request for " + job + " expired without a reply", LINK);
        }
    }
}
