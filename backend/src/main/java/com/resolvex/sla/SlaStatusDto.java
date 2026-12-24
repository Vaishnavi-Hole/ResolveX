package com.resolvex.sla;

import java.time.Instant;

public record SlaStatusDto(
        boolean policyActive,
        String businessHoursRule,
        int responseTargetMinutes,
        int resolutionTargetMinutes,
        Instant responseDueAt,
        Instant resolutionDueAt,
        SlaHealthState responseState,
        SlaHealthState resolutionState) {
}
