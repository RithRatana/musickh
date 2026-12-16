package com.musickh.gateway.entity;

public record RouteTarget(String pathPrefix, String upstreamService, String upstreamUrl) {}
