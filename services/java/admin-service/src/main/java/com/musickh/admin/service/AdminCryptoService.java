package com.musickh.admin.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

@Service
public class AdminCryptoService {
    private final SecureRandom random = new SecureRandom();
    private final SecretKeySpec mfaKey;

    public AdminCryptoService(@Value("${musickh.admin.mfa-encryption-key:${ADMIN_MFA_ENCRYPTION_KEY:}}") String configuredKey) {
        if (configuredKey == null || configuredKey.isBlank()) {
            this.mfaKey = null;
        } else {
            try {
                byte[] raw = Base64.getDecoder().decode(configuredKey);
                this.mfaKey = new SecretKeySpec(MessageDigest.getInstance("SHA-256").digest(raw), "AES");
            } catch (Exception ex) {
                throw new IllegalStateException("ADMIN_MFA_ENCRYPTION_KEY must be valid Base64", ex);
            }
        }
    }

    public String randomToken() {
        byte[] value = new byte[32];
        random.nextBytes(value);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(value);
    }

    public String sha256(String value) {
        try {
            return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    public String encryptMfaSecret(String secret) {
        if (mfaKey == null) throw new IllegalStateException("Admin MFA encryption is not configured");
        try {
            byte[] iv = new byte[12];
            random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, mfaKey, new GCMParameterSpec(128, iv));
            byte[] ciphertext = cipher.doFinal(secret.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(ByteBuffer.allocate(iv.length + ciphertext.length).put(iv).put(ciphertext).array());
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to encrypt Admin MFA secret", ex);
        }
    }

    public String decryptMfaSecret(String encoded) {
        if (mfaKey == null) throw new IllegalStateException("Admin MFA encryption is not configured");
        try {
            byte[] packed = Base64.getDecoder().decode(encoded);
            byte[] iv = java.util.Arrays.copyOfRange(packed, 0, 12);
            byte[] ciphertext = java.util.Arrays.copyOfRange(packed, 12, packed.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, mfaKey, new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to decrypt Admin MFA secret", ex);
        }
    }

    public String generateTotpSecret() {
        byte[] bytes = new byte[20];
        random.nextBytes(bytes);
        return Base32.encode(bytes);
    }

    public boolean verifyTotp(String secret, String code) {
        if (code == null || !code.matches("\\d{6}")) return false;
        long counter = Instant.now().getEpochSecond() / 30;
        for (long offset = -1; offset <= 1; offset++) {
            if (totp(secret, counter + offset).equals(code)) return true;
        }
        return false;
    }

    private String totp(String secret, long counter) {
        try {
            byte[] key = Base32.decode(secret);
            byte[] msg = ByteBuffer.allocate(8).putLong(counter).array();
            var mac = javax.crypto.Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] hash = mac.doFinal(msg);
            int offset = hash[hash.length - 1] & 0xf;
            int value = ((hash[offset] & 0x7f) << 24) | ((hash[offset + 1] & 0xff) << 16)
                    | ((hash[offset + 2] & 0xff) << 8) | (hash[offset + 3] & 0xff);
            return "%06d".formatted(value % 1_000_000);
        } catch (Exception ex) {
            return "";
        }
    }

    static final class Base32 {
        private static final String ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        static String encode(byte[] input) {
            StringBuilder out = new StringBuilder(); int buffer = 0, bits = 0;
            for (byte b : input) { buffer = (buffer << 8) | (b & 255); bits += 8; while (bits >= 5) { out.append(ALPHABET.charAt((buffer >> (bits -= 5)) & 31)); } }
            if (bits > 0) out.append(ALPHABET.charAt((buffer << (5 - bits)) & 31));
            return out.toString();
        }
        static byte[] decode(String value) {
            String clean = value.replace("=", "").toUpperCase(); byte[] out = new byte[clean.length() * 5 / 8];
            int buffer = 0, bits = 0, index = 0;
            for (char c : clean.toCharArray()) { int v = ALPHABET.indexOf(c); if (v < 0) throw new IllegalArgumentException("Invalid Base32"); buffer = (buffer << 5) | v; bits += 5; if (bits >= 8) out[index++] = (byte) ((buffer >> (bits -= 8)) & 255); }
            return out;
        }
    }
}
