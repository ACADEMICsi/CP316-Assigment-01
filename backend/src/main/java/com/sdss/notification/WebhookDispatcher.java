package com.sdss.notification;

import com.sdss.document.Document;
import com.sdss.system.ApiClient;

public interface WebhookDispatcher {
    DeliveryResult dispatch(ApiClient client, Document document, String collectionCode, String eventType);
}
