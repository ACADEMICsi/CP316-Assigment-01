package com.sdss.notification;

public record DeliveryResult(boolean sent, Integer httpStatus, String errorMessage) {
    public static DeliveryResult sent(Integer httpStatus) {
        return new DeliveryResult(true, httpStatus, null);
    }

    public static DeliveryResult failed(Integer httpStatus, String errorMessage) {
        return new DeliveryResult(false, httpStatus, errorMessage);
    }
}
