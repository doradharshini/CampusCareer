package com.campuscareer.referral;

import com.campuscareer.user.UserRole;

/** What a person can do to a request, who may do it, and where it leads. */
public enum ReferralAction {
    ACCEPT(UserRole.ALUMNI, ReferralStatus.ACCEPTED),
    DECLINE(UserRole.ALUMNI, ReferralStatus.DECLINED),
    REFER(UserRole.ALUMNI, ReferralStatus.REFERRED),
    WITHDRAW(UserRole.STUDENT, ReferralStatus.WITHDRAWN);

    private final UserRole actor;
    private final ReferralStatus target;

    ReferralAction(UserRole actor, ReferralStatus target) {
        this.actor = actor;
        this.target = target;
    }

    public UserRole actor() { return actor; }
    public ReferralStatus target() { return target; }
}
