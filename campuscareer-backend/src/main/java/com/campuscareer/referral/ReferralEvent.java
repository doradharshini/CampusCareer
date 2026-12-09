package com.campuscareer.referral;

/**
 * "Something happened to a referral request." Published by ReferralService, heard by listeners
 * (Observer pattern via Spring events): the service does not need to know who reacts.
 * Today the listener writes notifications; tomorrow another could send emails, without touching the service.
 */
public record ReferralEvent(Long referralId, Long studentId, Long alumniId, ReferralStatus status,
                            String studentName, String alumniName, String company, String jobTitle) {
}
