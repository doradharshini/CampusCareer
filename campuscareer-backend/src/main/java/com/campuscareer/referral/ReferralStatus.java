package com.campuscareer.referral;

import java.util.EnumSet;
import java.util.Set;

/**
 * The life of a referral request, as a state machine (State pattern in its simplest form):
 *
 *   REQUESTED --accept--> ACCEPTED --refer--> REFERRED
 *       |                     |
 *       +--decline--> DECLINED <--decline--+
 *       +--withdraw--> WITHDRAWN
 *       +--(14 days, automatic)--> EXPIRED
 *
 * Every allowed move is written here once. Code anywhere else asks canMoveTo() instead of repeating if-checks.
 */
public enum ReferralStatus {
    REQUESTED, ACCEPTED, REFERRED, DECLINED, WITHDRAWN, EXPIRED;

    public Set<ReferralStatus> next() {
        return switch (this) {
            case REQUESTED -> EnumSet.of(ACCEPTED, DECLINED, WITHDRAWN, EXPIRED);
            case ACCEPTED -> EnumSet.of(REFERRED, DECLINED);
            case REFERRED, DECLINED, WITHDRAWN, EXPIRED -> EnumSet.noneOf(ReferralStatus.class); // final states
        };
    }

    public boolean canMoveTo(ReferralStatus target) {
        return next().contains(target);
    }

    /** Open = still waiting for something. Matches the partial unique index uq_referral_open_pair. */
    public boolean isOpen() {
        return this == REQUESTED || this == ACCEPTED;
    }
}
