package com.musickh.aiorchestrator.config;

import java.net.URI;
import java.time.Duration;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
@EnableConfigurationProperties(GpuWorkerProperties.class)
public class GpuWorkerConfiguration {
    @Bean
    RestClient gpuWorkerRestClient(GpuWorkerProperties properties) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(properties.connectTimeoutMs()));
        factory.setReadTimeout(Duration.ofMillis(properties.inferenceTimeoutMs()));
        return RestClient.builder().requestFactory(factory).build();
    }

    @Bean
    URI gpuWorkerBaseUri(GpuWorkerProperties properties) {
        if (properties.url().isBlank()) {
            return URI.create("http://localhost:8100");
        }
        return URI.create(properties.url().replaceAll("/+$", ""));
    }
}
