package com.campuscareer.referral;

import com.campuscareer.common.Caller;
import com.campuscareer.user.UserRole;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Plain unit tests: no Spring, no database. The rules of the state machine, one by one. */
class ReferralStateMachineTest {

    private static final Long STUDENT = 1L;
    private static final Long ALUMNUS = 2L;

    private static ReferralRequest request() {
        return new ReferralRequest(STUDENT, ALUMNUS, "Quantra Systems", "SDE I", null, "please refer me ...");
    }

    @Test
    void happyPathRequestedToAcceptedToReferred() {
        ReferralRequest r = request();
        r.moveTo(ReferralStatus.ACCEPTED, "Sure");
        r.moveTo(ReferralStatus.REFERRED, null);
        assertThat(r.getStatus()).isEqualTo(ReferralStatus.REFERRED);
        assertThat(r.getResponseNote()).isEqualTo("Sure"); // an empty note does not wipe the earlier one
    }

    @Test
    void finalStatesCannotMove() {
        ReferralRequest r = request();
        r.moveTo(ReferralStatus.DECLINED, null);
        assertThatThrownBy(() -> r.moveTo(ReferralStatus.ACCEPTED, null)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void cannotReferBeforeAccepting() {
        assertThatThrownBy(() -> request().moveTo(ReferralStatus.REFERRED, null)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void onlyRequestedAndAcceptedAreOpen() {
        assertThat(ReferralStatus.REQUESTED.isOpen()).isTrue();
        assertThat(ReferralStatus.ACCEPTED.isOpen()).isTrue();
        assertThat(ReferralStatus.REFERRED.isOpen()).isFalse();
        assertThat(ReferralStatus.WITHDRAWN.isOpen()).isFalse();
    }

    @Test
    void allowedActionsDependOnWhoIsAsking() {
        ReferralRequest r = request();
        assertThat(ReferralService.allowedActions(r, new Caller(ALUMNUS, UserRole.ALUMNI)))
                .containsExactly(ReferralAction.ACCEPT, ReferralAction.DECLINE);
        assertThat(ReferralService.allowedActions(r, new Caller(STUDENT, UserRole.STUDENT)))
                .containsExactly(ReferralAction.WITHDRAW);
        assertThat(ReferralService.allowedActions(r, new Caller(99L, UserRole.ALUMNI))).isEmpty();

        r.moveTo(ReferralStatus.ACCEPTED, null);
        assertThat(ReferralService.allowedActions(r, new Caller(ALUMNUS, UserRole.ALUMNI)))
                .containsExactly(ReferralAction.DECLINE, ReferralAction.REFER);
        assertThat(ReferralService.allowedActions(r, new Caller(STUDENT, UserRole.STUDENT))).isEmpty();
    }
}
