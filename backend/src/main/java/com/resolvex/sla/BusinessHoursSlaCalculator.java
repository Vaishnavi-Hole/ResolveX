package com.resolvex.sla;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Deterministic business-hours SLA calculator.
 *
 * <p>Documented policy assumption:
 * Support operates Monday–Friday, 09:00–18:00 (540 business minutes/day) in the configured
 * organization timezone ({@code resolvex.sla.timezone}, default {@code UTC}).
 * Public holidays are not modeled in the local demo configuration.
 */
@Component
public class BusinessHoursSlaCalculator {

    static final LocalTime WORK_START = LocalTime.of(9, 0);
    static final LocalTime WORK_END = LocalTime.of(18, 0);
    static final int MINUTES_PER_BUSINESS_DAY = 540;

    private final ZoneId zoneId;

    public BusinessHoursSlaCalculator(
            @Value("${resolvex.sla.timezone:UTC}") String timezone) {
        this.zoneId = ZoneId.of(timezone);
    }

    public ZoneId getZoneId() {
        return zoneId;
    }

    public String getRuleDescription() {
        return "Mon-Fri 09:00-18:00 " + zoneId.getId();
    }

    /**
     * Adds {@code targetMinutes} of working time starting from {@code startInstant}.
     */
    public Instant addBusinessMinutes(Instant startInstant, int targetMinutes) {
        if (targetMinutes <= 0) {
            return startInstant;
        }

        ZonedDateTime cursor = advanceToBusinessWindow(startInstant.atZone(zoneId));
        int remaining = targetMinutes;

        while (remaining > 0) {
            ZonedDateTime dayEnd = cursor.toLocalDate().atTime(WORK_END).atZone(zoneId);
            long minutesLeftToday = Duration.between(cursor, dayEnd).toMinutes();

            if (remaining <= minutesLeftToday) {
                return cursor.plusMinutes(remaining).toInstant();
            }

            remaining -= (int) minutesLeftToday;
            cursor = nextBusinessMorning(cursor.toLocalDate());
        }

        return cursor.toInstant();
    }

    /**
     * Counts elapsed business minutes between {@code startInstant} and {@code endInstant}.
     */
    public long businessMinutesBetween(Instant startInstant, Instant endInstant) {
        if (!endInstant.isAfter(startInstant)) {
            return 0L;
        }

        ZonedDateTime start = startInstant.atZone(zoneId);
        ZonedDateTime end = endInstant.atZone(zoneId);

        LocalDate date = start.toLocalDate();
        LocalDate endDate = end.toLocalDate();
        long totalMinutes = 0L;

        while (!date.isAfter(endDate)) {
            if (isBusinessDay(date)) {
                ZonedDateTime windowStart = date.atTime(WORK_START).atZone(zoneId);
                ZonedDateTime windowEnd = date.atTime(WORK_END).atZone(zoneId);

                ZonedDateTime effectiveStart = start.isAfter(windowStart) ? start : windowStart;
                ZonedDateTime effectiveEnd = end.isBefore(windowEnd) ? end : windowEnd;

                if (effectiveEnd.isAfter(effectiveStart)) {
                    totalMinutes += Duration.between(effectiveStart, effectiveEnd).toMinutes();
                }
            }
            date = date.plusDays(1);
        }

        return totalMinutes;
    }

    /**
     * Evaluates SLA health using a 25% remaining-time threshold (minimum 15 business minutes)
     * for {@link SlaHealthState#APPROACHING}.
     */
    public SlaHealthState evaluateState(
            Instant startInstant,
            Instant dueInstant,
            Instant completedInstant,
            int targetMinutes,
            Instant nowInstant) {
        if (completedInstant != null) {
            return completedInstant.isAfter(dueInstant)
                    ? SlaHealthState.OVERDUE
                    : SlaHealthState.MET;
        }

        if (nowInstant.isAfter(dueInstant)) {
            return SlaHealthState.OVERDUE;
        }

        long remainingBusinessMinutes = businessMinutesBetween(nowInstant, dueInstant);
        long approachingThreshold = Math.max(15L, Math.round(targetMinutes * 0.25));
        if (remainingBusinessMinutes <= approachingThreshold) {
            return SlaHealthState.APPROACHING;
        }
        return SlaHealthState.ON_TRACK;
    }

    private ZonedDateTime advanceToBusinessWindow(ZonedDateTime zdt) {
        LocalDate date = zdt.toLocalDate();
        if (!isBusinessDay(date)) {
            return nextBusinessMorning(date);
        }

        LocalTime time = zdt.toLocalTime();
        if (time.isBefore(WORK_START)) {
            return date.atTime(WORK_START).atZone(zoneId);
        }
        if (!time.isBefore(WORK_END)) {
            return nextBusinessMorning(date);
        }
        return zdt;
    }

    private ZonedDateTime nextBusinessMorning(LocalDate fromDate) {
        LocalDate next = fromDate.plusDays(1);
        while (!isBusinessDay(next)) {
            next = next.plusDays(1);
        }
        return next.atTime(WORK_START).atZone(zoneId);
    }

    private boolean isBusinessDay(LocalDate date) {
        DayOfWeek day = date.getDayOfWeek();
        return day != DayOfWeek.SATURDAY && day != DayOfWeek.SUNDAY;
    }
}
