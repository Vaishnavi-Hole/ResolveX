package com.resolvex.sla;

import com.resolvex.tickets.Ticket;
import java.time.Instant;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SlaEvaluationService {

    private final SlaPolicyRepository slaPolicyRepository;
    private final BusinessHoursSlaCalculator calculator;

    public SlaEvaluationService(
            SlaPolicyRepository slaPolicyRepository,
            BusinessHoursSlaCalculator calculator) {
        this.slaPolicyRepository = slaPolicyRepository;
        this.calculator = calculator;
    }

    @Transactional(readOnly = true)
    public Map<TicketPriority, SlaPolicy> loadPoliciesMap() {
        Map<TicketPriority, SlaPolicy> map = new EnumMap<>(TicketPriority.class);
        for (SlaPolicy policy : slaPolicyRepository.findAll()) {
            map.put(policy.getPriority(), policy);
        }
        return map;
    }

    @Transactional(readOnly = true)
    public SlaStatusDto evaluate(Ticket ticket) {
        SlaPolicy policy = slaPolicyRepository.findByPriority(ticket.getPriority()).orElse(null);
        return evaluate(ticket, policy, Instant.now());
    }

    public SlaStatusDto evaluate(Ticket ticket, Map<TicketPriority, SlaPolicy> policyMap) {
        SlaPolicy policy = policyMap != null ? policyMap.get(ticket.getPriority()) : null;
        return evaluate(ticket, policy, Instant.now());
    }

    public SlaStatusDto evaluate(Ticket ticket, SlaPolicy policy, Instant now) {
        if (policy == null || !policy.isActive()) {
            return new SlaStatusDto(
                    false,
                    calculator.getRuleDescription(),
                    0,
                    0,
                    null,
                    null,
                    SlaHealthState.INACTIVE,
                    SlaHealthState.INACTIVE);
        }

        Instant createdAt = ticket.getCreatedAt();
        Instant responseDue = calculator.addBusinessMinutes(
                createdAt, policy.getResponseTargetMinutes());
        Instant resolutionDue = calculator.addBusinessMinutes(
                createdAt, policy.getResolutionTargetMinutes());

        Instant firstResponseAt = ticket.getFirstResponseAt();
        Instant resolvedOrClosedAt = ticket.getResolvedAt() != null
                ? ticket.getResolvedAt()
                : ticket.getClosedAt();

        SlaHealthState responseState = calculator.evaluateState(
                createdAt,
                responseDue,
                firstResponseAt,
                policy.getResponseTargetMinutes(),
                now);

        SlaHealthState resolutionState = calculator.evaluateState(
                createdAt,
                resolutionDue,
                resolvedOrClosedAt,
                policy.getResolutionTargetMinutes(),
                now);

        return new SlaStatusDto(
                true,
                calculator.getRuleDescription(),
                policy.getResponseTargetMinutes(),
                policy.getResolutionTargetMinutes(),
                responseDue,
                resolutionDue,
                responseState,
                resolutionState);
    }
}
