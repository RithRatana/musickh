package com.musickh.admin.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Resolves the authentic client IP address and HTTPS scheme from reverse-proxy
 * headers ONLY when the immediate peer (remoteAddr) is a configured trusted proxy.
 * Walks X-Forwarded-For right-to-left to resist client-side header spoofing.
 */
@Component
public class TrustedProxyIpResolver {
    private static final Pattern IP_LITERAL_PATTERN = Pattern.compile("^[0-9a-fA-F:.]{2,64}$");

    private final List<CidrRule> trustedRules;

    public TrustedProxyIpResolver(
            @Value("${musickh.security.trusted-proxies:127.0.0.1,::1,0:0:0:0:0:0:0:1}") String trustedProxies) {
        this.trustedRules = parseRules(trustedProxies);
    }

    public boolean isTrustedProxy(String remoteAddr) {
        if (remoteAddr == null || remoteAddr.isBlank()) {
            return false;
        }
        InetAddress addr = parseNumericIp(remoteAddr.trim());
        if (addr == null) {
            return false;
        }
        for (CidrRule rule : trustedRules) {
            if (rule.matches(addr)) {
                return true;
            }
        }
        return false;
    }

    public String resolveClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String remoteAddr = request.getRemoteAddr();
        if (!isTrustedProxy(remoteAddr)) {
            return (remoteAddr == null || remoteAddr.isBlank()) ? "unknown" : remoteAddr;
        }

        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            String[] parts = xff.split(",");
            for (int i = parts.length - 1; i >= 0; i--) {
                String candidate = parts[i].trim();
                InetAddress parsed = parseNumericIp(candidate);
                if (parsed != null && !isTrustedAddress(parsed)) {
                    return candidate;
                }
            }
            // If all hops in XFF are trusted proxies, use the left-most valid IP
            for (String part : parts) {
                String candidate = part.trim();
                if (parseNumericIp(candidate) != null) {
                    return candidate;
                }
            }
        }

        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            String candidate = realIp.trim();
            if (parseNumericIp(candidate) != null) {
                return candidate;
            }
        }

        return (remoteAddr == null || remoteAddr.isBlank()) ? "unknown" : remoteAddr;
    }

    public boolean isHttpsRequest(HttpServletRequest request) {
        if (request == null) {
            return false;
        }
        if (request.isSecure()) {
            return true;
        }
        if (isTrustedProxy(request.getRemoteAddr())) {
            String forwardedProto = request.getHeader("X-Forwarded-Proto");
            if (forwardedProto != null && !forwardedProto.isBlank()) {
                return "https".equalsIgnoreCase(forwardedProto.trim());
            }
        }
        return false;
    }

    private boolean isTrustedAddress(InetAddress addr) {
        for (CidrRule rule : trustedRules) {
            if (rule.matches(addr)) {
                return true;
            }
        }
        return false;
    }

    private static List<CidrRule> parseRules(String raw) {
        List<CidrRule> rules = new ArrayList<>();
        if (raw == null || raw.isBlank()) {
            return rules;
        }
        for (String token : raw.split(",")) {
            String trimmed = token.trim();
            if (trimmed.isEmpty()) continue;
            int slash = trimmed.indexOf('/');
            if (slash > 0) {
                InetAddress network = parseNumericIp(trimmed.substring(0, slash).trim());
                if (network == null) continue;
                try {
                    int prefix = Integer.parseInt(trimmed.substring(slash + 1).trim());
                    rules.add(new CidrRule(network.getAddress(), prefix));
                } catch (NumberFormatException ignored) {
                    // Ignore malformed CIDR
                }
            } else {
                InetAddress addr = parseNumericIp(trimmed);
                if (addr != null) {
                    byte[] bytes = addr.getAddress();
                    rules.add(new CidrRule(bytes, bytes.length * 8));
                }
            }
        }
        return rules;
    }

    private static InetAddress parseNumericIp(String value) {
        if (value == null || !IP_LITERAL_PATTERN.matcher(value).matches()) {
            return null;
        }
        try {
            return InetAddress.getByName(value);
        } catch (UnknownHostException ex) {
            return null;
        }
    }

    private record CidrRule(byte[] networkBytes, int prefixBits) {
        boolean matches(InetAddress candidate) {
            byte[] candBytes = candidate.getAddress();
            if (candBytes.length != networkBytes.length) {
                return false;
            }
            int fullBytes = prefixBits / 8;
            int remBits = prefixBits % 8;
            for (int i = 0; i < fullBytes && i < candBytes.length; i++) {
                if (candBytes[i] != networkBytes[i]) {
                    return false;
                }
            }
            if (remBits > 0 && fullBytes < candBytes.length) {
                int mask = (0xFF << (8 - remBits)) & 0xFF;
                return (candBytes[fullBytes] & mask) == (networkBytes[fullBytes] & mask);
            }
            return true;
        }
    }
}
