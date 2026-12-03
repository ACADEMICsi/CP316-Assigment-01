package com.sdss.user;

public enum UserStatus {
    INVITED,
    ACTIVE,
    DISABLED,
    // Legacy statuses retained only so existing dev DB rows remain readable.
    PENDING,
    REJECTED
}
