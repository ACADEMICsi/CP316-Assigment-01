package com.sdss.notification;

public interface WebhookSecretCipher {
    String generate();

    String encrypt(String secret);

    String decrypt(String encrypted);
}
