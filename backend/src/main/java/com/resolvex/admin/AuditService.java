package com.resolvex.admin;

import com.resolvex.users.User;
import org.springframework.stereotype.Service;

/**
 * Records immutable audit events for key domain operations without storing secrets.
 */
@Service
public class AuditService {

    private final AuditEventRepository auditEventRepository;

    public AuditService(AuditEventRepository auditEventRepository) {
        this.auditEventRepository = auditEventRepository;
    }

    public void record(User actor, String entityType, Long entityId, String action, String safeMetadata) {
        AuditEvent event = new AuditEvent();
        event.setActor(actor);
        event.setEntityType(entityType);
        event.setEntityId(entityId);
        event.setAction(action);
        event.setSafeMetadata(safeMetadata);
        auditEventRepository.save(event);
    }
}
