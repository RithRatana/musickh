package com.musickh.gateway.controller;

import com.musickh.gateway.config.GatewayProperties;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.net.SocketTimeoutException;
import java.net.URI;
import java.util.Set;

@RestController
public class LegacyProxyController {
    private static final Set<String> HOP_BY_HOP = Set.of(
            "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
            "te", "trailer", "transfer-encoding", "upgrade", "host", "content-length"
    );

    private final RestClient restClient;
    private final GatewayProperties props;

    public LegacyProxyController(RestClient gatewayRestClient, GatewayProperties props) {
        this.restClient = gatewayRestClient;
        this.props = props;
    }

    @RequestMapping("/api/v1/**")
    public ResponseEntity<byte[]> proxyToUpstream(
            HttpServletRequest request,
            @RequestBody(required = false) byte[] body
    ) {
        if (body != null && body.length > props.getMaxRequestBodyBytes()) {
            byte[] err = "{\"error\":\"payload_too_large\",\"message\":\"Request body exceeds gateway limit.\"}".getBytes();
            return ResponseEntity.status(413).contentType(MediaType.APPLICATION_JSON).body(err);
        }

        String path = request.getRequestURI();
        String query = request.getQueryString();
        String base = props.resolveUpstreamBaseUrl(path);
        boolean isMigratedJavaService = !base.equals(props.getLegacyApiBaseUrl().replaceAll("/+$", ""));
        URI targetUri = URI.create(query == null || query.isBlank() ? base + path : base + path + "?" + query);

        boolean isAdminServiceRoute = path.startsWith("/api/v1/admin/");
        String serviceToken = isAdminServiceRoute
                ? props.getAdminGatewayInternalToken()
                : props.getInternalServiceToken();
        if (isMigratedJavaService && isAdminServiceRoute && (serviceToken == null || serviceToken.isBlank())) {
            byte[] err = "{\"error\":\"admin_upstream_auth_not_configured\",\"message\":\"Dedicated gateway-to-admin-service authentication is not configured.\"}".getBytes();
            return ResponseEntity.status(503).contentType(MediaType.APPLICATION_JSON).body(err);
        }

        HttpMethod method = HttpMethod.valueOf(request.getMethod());
        try {
            var reqSpec = restClient.method(method)
                    .uri(targetUri)
                    .headers(out -> {
                        var headerNames = request.getHeaderNames();
                        while (headerNames != null && headerNames.hasMoreElements()) {
                            String name = headerNames.nextElement();
                            if (!HOP_BY_HOP.contains(name.toLowerCase())
                                    && !name.equalsIgnoreCase("X-Internal-Token")
                                    && !name.equalsIgnoreCase("X-Actor-Id")
                                    && !name.equalsIgnoreCase("X-Actor-Role")
                                    && !name.equalsIgnoreCase("X-Actor-Rbac-Role")) {
                                var values = request.getHeaders(name);
                                while (values.hasMoreElements()) {
                                    out.add(name, values.nextElement());
                                }
                            }
                        }
                        String corrId = request.getHeader("X-Correlation-Id");
                        if (corrId != null && !corrId.isBlank()) {
                            out.set("X-Correlation-Id", corrId);
                        }
                        if (isMigratedJavaService && serviceToken != null && !serviceToken.isBlank()) {
                            out.set("X-Internal-Token", serviceToken);
                        }
                        Object actorId = request.getAttribute("musickh.actor.id");
                        Object actorRole = request.getAttribute("musickh.actor.role");
                        Object actorRbacRole = request.getAttribute("musickh.actor.rbac_role");
                        if (actorId != null) out.set("X-Actor-Id", actorId.toString());
                        if (actorRole != null) out.set("X-Actor-Role", actorRole.toString());
                        if (actorRbacRole != null && !actorRbacRole.toString().isBlank()) {
                            out.set("X-Actor-Rbac-Role", actorRbacRole.toString());
                        }
                        out.set("X-Forwarded-By", "musickh-api-gateway");
                    });

            if (body != null && body.length > 0 && method != HttpMethod.GET && method != HttpMethod.HEAD) {
                reqSpec.body(body);
            }

            ResponseEntity<byte[]> upstream = reqSpec
                    .retrieve()
                    .onStatus(status -> true, (req, res) -> {})
                    .toEntity(byte[].class);

            HttpHeaders cleanHeaders = new HttpHeaders();
            upstream.getHeaders().forEach((name, values) -> {
                if (!HOP_BY_HOP.contains(name.toLowerCase())) {
                    cleanHeaders.put(name, values);
                }
            });
            return new ResponseEntity<>(upstream.getBody(), cleanHeaders, upstream.getStatusCode());
        } catch (ResourceAccessException ex) {
            boolean timeout = ex.getCause() instanceof SocketTimeoutException;
            int status = timeout ? 504 : 502;
            String err = timeout ? "gateway_timeout" : "bad_gateway";
            String msg = timeout ? "Upstream service timed out." : "Upstream service unavailable.";
            byte[] errJson = ("{\"error\":\"" + err + "\",\"message\":\"" + msg + "\"}").getBytes();
            return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON).body(errJson);
        }
    }
}
