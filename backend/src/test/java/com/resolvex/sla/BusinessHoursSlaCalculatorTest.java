package com.resolvex.sla;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;

class BusinessHoursSlaCalculatorTest {

    @Test
    void addsBusinessMinutesAcrossFridayEveningAndWeekendInUtc() {
        BusinessHoursSlaCalculator calc = new BusinessHoursSlaCalculator("UTC");

        // Friday 2026-12-18 17:30 UTC (30 mins left before 18:00)
        Instant fridayEvening = Instant.parse("2026-12-18T17:30:00Z");
        Instant due = calc.addBusinessMinutes(fridayEvening, 60);

        // Expect Monday 2026-12-21 09:30 UTC (skipping Sat Dec 19 & Sun Dec 20)
        assertThat(due).isEqualTo(Instant.parse("2026-12-21T09:30:00Z"));
    }

    @Test
    void rollsWeekendCreationToMondayMorning() {
        BusinessHoursSlaCalculator calc = new BusinessHoursSlaCalculator("UTC");

        // Saturday 2026-12-19 14:00 UTC
        Instant saturday = Instant.parse("2026-12-19T14:00:00Z");
        Instant due = calc.addBusinessMinutes(saturday, 240);

        // Monday 09:00 + 4 hours = Monday 13:00 UTC
        assertThat(due).isEqualTo(Instant.parse("2026-12-21T13:00:00Z"));
    }

    @Test
    void respectsConfiguredTimezoneWindow() {
        // Asia/Kolkata is UTC+05:30 -> 09:00 IST = 03:30 UTC, 18:00 IST = 12:30 UTC
        BusinessHoursSlaCalculator istCalc = new BusinessHoursSlaCalculator("Asia/Kolkata");

        // Friday 2026-12-18 02:00 UTC = 07:30 IST (before 09:00 IST)
        Instant beforeOpenUtc = Instant.parse("2026-12-18T02:00:00Z");
        Instant dueUtc = istCalc.addBusinessMinutes(beforeOpenUtc, 60);

        // Should start at 09:00 IST (03:30 UTC) + 60 min = 10:00 IST (04:30 UTC)
        assertThat(dueUtc).isEqualTo(Instant.parse("2026-12-18T04:30:00Z"));
        assertThat(istCalc.getRuleDescription()).contains("Asia/Kolkata");
    }

    @Test
    void evaluatesOnTrackApproachingOverdueAndMetBoundaries() {
        BusinessHoursSlaCalculator calc = new BusinessHoursSlaCalculator("UTC");

        Instant start = Instant.parse("2026-12-18T09:00:00Z");
        int targetMinutes = 120; // 2 hours -> due at 11:00 UTC
        Instant due = calc.addBusinessMinutes(start, targetMinutes);
        assertThat(due).isEqualTo(Instant.parse("2026-12-18T11:00:00Z"));

        // 09:30 UTC -> 90 business mins left (> 25% of 120 = 30 mins) -> ON_TRACK
        assertThat(calc.evaluateState(
                start, due, null, targetMinutes, Instant.parse("2026-12-18T09:30:00Z")))
                .isEqualTo(SlaHealthState.ON_TRACK);

        // 10:30 UTC -> 30 business mins left (<= 25% of 120 = 30 mins) -> APPROACHING
        assertThat(calc.evaluateState(
                start, due, null, targetMinutes, Instant.parse("2026-12-18T10:30:00Z")))
                .isEqualTo(SlaHealthState.APPROACHING);

        // 11:00:00Z exactly -> still APPROACHING, 11:00:01Z -> OVERDUE
        assertThat(calc.evaluateState(
                start, due, null, targetMinutes, Instant.parse("2026-12-18T11:00:00Z")))
                .isEqualTo(SlaHealthState.APPROACHING);
        assertThat(calc.evaluateState(
                start, due, null, targetMinutes, Instant.parse("2026-12-18T11:00:01Z")))
                .isEqualTo(SlaHealthState.OVERDUE);

        // Completed before due -> MET; completed after due -> OVERDUE
        assertThat(calc.evaluateState(
                start, due, Instant.parse("2026-12-18T10:45:00Z"), targetMinutes, Instant.parse("2026-12-18T15:00:00Z")))
                .isEqualTo(SlaHealthState.MET);
        assertThat(calc.evaluateState(
                start, due, Instant.parse("2026-12-18T11:05:00Z"), targetMinutes, Instant.parse("2026-12-18T15:00:00Z")))
                .isEqualTo(SlaHealthState.OVERDUE);
    }
}
