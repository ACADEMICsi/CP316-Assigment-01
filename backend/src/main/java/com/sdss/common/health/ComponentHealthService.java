package com.sdss.common.health;

import com.sdss.document.DocumentRepository;
import com.sdss.document.DocumentStatus;
import com.sdss.document.ExtractionMethod;
import com.sdss.notification.DeliveryStatus;
import com.sdss.notification.NotificationDeliveryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class ComponentHealthService {

    private final ComponentHealthProbe healthProbe;
    private final DocumentRepository documentRepository;
    private final NotificationDeliveryRepository deliveryRepository;

    public ComponentHealthService(
            ComponentHealthProbe healthProbe,
            DocumentRepository documentRepository,
            NotificationDeliveryRepository deliveryRepository
    ) {
        this.healthProbe = healthProbe;
        this.documentRepository = documentRepository;
        this.deliveryRepository = deliveryRepository;
    }

    @Transactional(readOnly = true)
    public HealthDtos.SystemHealthResponse checkAll() {
        List<HealthDtos.ComponentStatus> components = healthProbe.probeAll();
        boolean allUp = !components.isEmpty() && components.stream().allMatch(HealthDtos.ComponentStatus::isUp);

        HealthDtos.RetryQueueSummary retryQueue = new HealthDtos.RetryQueueSummary(
                documentRepository.countByStatus(DocumentStatus.PENDING_SCAN),
                documentRepository.countByStatusAndExtractionMethod(DocumentStatus.ACCEPTED, ExtractionMethod.PENDING),
                deliveryRepository.countByStatus(DeliveryStatus.FAILED)
        );

        return new HealthDtos.SystemHealthResponse(
                allUp ? "UP" : "DEGRADED",
                "sdss-backend",
                Instant.now(),
                components,
                retryQueue
        );
    }
}
