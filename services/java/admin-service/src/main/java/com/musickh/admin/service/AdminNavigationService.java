package com.musickh.admin.service;

import com.musickh.admin.entity.*;
import com.musickh.admin.repository.*;
import com.musickh.admin.security.AdminPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AdminNavigationService {
    private final AdminNavigationGroupRepository groups;
    private final AdminNavigationItemRepository items;
    private final AdminNavigationTranslationRepository translations;
    private final AdminNavigationPermissionRepository permissions;
    private final AdminNavigationAuditLogRepository navAuditLogs;
    private final AdminRbacGovernanceService governanceService;

    public AdminNavigationService(
            AdminNavigationGroupRepository groups,
            AdminNavigationItemRepository items,
            AdminNavigationTranslationRepository translations,
            AdminNavigationPermissionRepository permissions,
            AdminNavigationAuditLogRepository navAuditLogs,
            AdminRbacGovernanceService governanceService) {
        this.groups = groups;
        this.items = items;
        this.translations = translations;
        this.permissions = permissions;
        this.navAuditLogs = navAuditLogs;
        this.governanceService = governanceService;
    }

    public record TranslationDto(String locale, String label, String description) {}

    public record NavItemDto(
            UUID id,
            UUID groupId,
            String itemKey,
            UUID parentId,
            String route,
            String icon,
            int sortOrder,
            boolean isActive,
            String requiredPermission,
            Map<String, TranslationDto> translations) {}

    public record NavGroupDto(
            UUID id,
            String groupKey,
            int sortOrder,
            String icon,
            boolean isActive,
            Map<String, TranslationDto> translations,
            List<NavItemDto> items) {}

    public record AuthorizedNavigationResponse(
            String role,
            List<NavGroupDto> groups) {}

    public AuthorizedNavigationResponse getAuthorizedNavigation(AdminPrincipal actor) {
        List<AdminNavigationGroupEntity> activeGroups = groups.findByIsActiveTrueOrderBySortOrderAsc();
        List<AdminNavigationItemEntity> activeItems = items.findByIsActiveTrueOrderBySortOrderAsc();
        Map<UUID, Map<String, TranslationDto>> transByResource = loadTranslationsByResource();
        Map<UUID, List<AdminNavigationPermissionEntity>> permsByItem = permissions.findAll().stream()
                .collect(Collectors.groupingBy(AdminNavigationPermissionEntity::getNavigationItemId));

        Map<UUID, List<NavItemDto>> itemsByGroup = new LinkedHashMap<>();
        for (AdminNavigationItemEntity item : activeItems) {
            if (!isAuthorizedItem(actor, item, permsByItem.getOrDefault(item.getId(), List.of()))) {
                continue;
            }
            itemsByGroup.computeIfAbsent(item.getGroupId(), ignored -> new ArrayList<>())
                    .add(toItemDto(item, transByResource));
        }

        List<NavGroupDto> result = new ArrayList<>();
        for (AdminNavigationGroupEntity group : activeGroups) {
            List<NavItemDto> groupItems = itemsByGroup.getOrDefault(group.getId(), List.of());
            if (groupItems.isEmpty()) continue;
            result.add(new NavGroupDto(
                    group.getId(),
                    group.getGroupKey(),
                    group.getSortOrder(),
                    group.getIcon(),
                    group.isActive(),
                    transByResource.getOrDefault(group.getId(), Map.of()),
                    groupItems));
        }
        return new AuthorizedNavigationResponse(actor.role(), result);
    }

    public List<NavGroupDto> listAllGroups() {
        List<AdminNavigationGroupEntity> allGroups = groups.findAllByOrderBySortOrderAsc();
        List<AdminNavigationItemEntity> allItems = items.findAllByOrderBySortOrderAsc();
        Map<UUID, Map<String, TranslationDto>> transByResource = loadTranslationsByResource();

        Map<UUID, List<NavItemDto>> itemsByGroup = new LinkedHashMap<>();
        for (AdminNavigationItemEntity item : allItems) {
            itemsByGroup.computeIfAbsent(item.getGroupId(), ignored -> new ArrayList<>())
                    .add(toItemDto(item, transByResource));
        }

        return allGroups.stream()
                .map(group -> new NavGroupDto(
                        group.getId(),
                        group.getGroupKey(),
                        group.getSortOrder(),
                        group.getIcon(),
                        group.isActive(),
                        transByResource.getOrDefault(group.getId(), Map.of()),
                        itemsByGroup.getOrDefault(group.getId(), List.of())))
                .toList();
    }

    public List<NavItemDto> listAllItems() {
        Map<UUID, Map<String, TranslationDto>> transByResource = loadTranslationsByResource();
        return items.findAllByOrderBySortOrderAsc().stream()
                .map(item -> toItemDto(item, transByResource))
                .toList();
    }

    public List<AdminNavigationTranslationEntity> listAllTranslations() {
        return translations.findAll();
    }

    public List<AdminNavigationAuditLogEntity> listAuditLogs() {
        return navAuditLogs.findTop100ByOrderByCreatedAtDesc();
    }

    @Transactional
    public NavGroupDto updateGroup(
            UUID actorId,
            UUID groupId,
            Integer sortOrder,
            Boolean isActive,
            String labelKm,
            String labelEn,
            String descriptionKm,
            String descriptionEn,
            String ip) {
        AdminNavigationGroupEntity group = groups.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Navigation group not found."));

        if (sortOrder != null) group.setSortOrder(sortOrder);
        if (isActive != null) group.setActive(isActive);
        group.setUpdatedAt(Instant.now());
        groups.save(group);

        upsertTranslation("GROUP", group.getId(), "km", labelKm, descriptionKm);
        upsertTranslation("GROUP", group.getId(), "en", labelEn, descriptionEn);

        recordNavAudit(actorId, "NAV_GROUP_UPDATED", "GROUP", group.getId(),
                "groupKey=" + group.getGroupKey() + ",sortOrder=" + group.getSortOrder() + ",isActive=" + group.isActive(),
                ip);

        Map<UUID, Map<String, TranslationDto>> transByResource = loadTranslationsByResource();
        List<NavItemDto> groupItems = items.findAllByOrderBySortOrderAsc().stream()
                .filter(i -> i.getGroupId().equals(group.getId()))
                .map(i -> toItemDto(i, transByResource))
                .toList();
        return new NavGroupDto(
                group.getId(),
                group.getGroupKey(),
                group.getSortOrder(),
                group.getIcon(),
                group.isActive(),
                transByResource.getOrDefault(group.getId(), Map.of()),
                groupItems);
    }

    @Transactional
    public NavItemDto updateItem(
            UUID actorId,
            UUID itemId,
            Integer sortOrder,
            Boolean isActive,
            UUID parentId,
            String route,
            String requiredPermission,
            String labelKm,
            String labelEn,
            String descriptionKm,
            String descriptionEn,
            String ip) {
        AdminNavigationItemEntity item = items.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Navigation item not found."));

        if (sortOrder != null) item.setSortOrder(sortOrder);
        if (isActive != null) item.setActive(isActive);
        if (parentId != null && !parentId.equals(item.getId())) item.setParentId(parentId);
        if (route != null && !route.isBlank()) {
            String trimmed = route.trim();
            if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
                throw new IllegalArgumentException("Navigation route must be a safe relative path.");
            }
            item.setRoute(trimmed);
        }
        if (requiredPermission != null) {
            item.setRequiredPermission(requiredPermission.isBlank() ? null : requiredPermission.trim());
        }
        item.setUpdatedAt(Instant.now());
        items.save(item);

        upsertTranslation("ITEM", item.getId(), "km", labelKm, descriptionKm);
        upsertTranslation("ITEM", item.getId(), "en", labelEn, descriptionEn);

        recordNavAudit(actorId, "NAV_ITEM_UPDATED", "ITEM", item.getId(),
                "itemKey=" + item.getItemKey() + ",sortOrder=" + item.getSortOrder() + ",isActive=" + item.isActive(),
                ip);

        return toItemDto(item, loadTranslationsByResource());
    }

    private void upsertTranslation(String resourceType, UUID resourceId, String locale, String label, String description) {
        if (label == null && description == null) return;
        AdminNavigationTranslationEntity entity = translations
                .findByResourceTypeAndResourceIdAndLocale(resourceType, resourceId, locale)
                .orElseGet(() -> {
                    AdminNavigationTranslationEntity created = new AdminNavigationTranslationEntity();
                    created.setId(UUID.randomUUID());
                    created.setResourceType(resourceType);
                    created.setResourceId(resourceId);
                    created.setLocale(locale);
                    created.setLabel(label != null && !label.isBlank() ? label.trim() : resourceId.toString());
                    return created;
                });
        if (label != null && !label.isBlank()) {
            entity.setLabel(label.trim());
        }
        if (description != null) {
            entity.setDescription(description.trim());
        }
        translations.save(entity);
    }

    private void recordNavAudit(UUID actorId, String action, String resourceType, UUID resourceId, String details, String ip) {
        AdminNavigationAuditLogEntity log = new AdminNavigationAuditLogEntity();
        log.setId(UUID.randomUUID());
        log.setAdminId(actorId);
        log.setAction(action);
        log.setResourceType(resourceType);
        log.setResourceId(resourceId);
        log.setDetails(details);
        log.setCreatedAt(Instant.now());
        navAuditLogs.save(log);
        governanceService.recordAudit(actorId, action, "ADMIN_NAVIGATION_" + resourceType, resourceId.toString(), ip);
    }

    private boolean isAuthorizedItem(
            AdminPrincipal actor,
            AdminNavigationItemEntity item,
            List<AdminNavigationPermissionEntity> itemPerms) {
        if ("SUPER_ADMIN".equalsIgnoreCase(actor.role()) || actor.hasPermission("*")) {
            return true;
        }
        for (AdminNavigationPermissionEntity perm : itemPerms) {
            if (perm.getRequiredRole() != null && !perm.getRequiredRole().isBlank()
                    && !perm.getRequiredRole().equalsIgnoreCase(actor.role())) {
                return false;
            }
        }
        String req = item.getRequiredPermission();
        if (req == null || req.isBlank() || "dashboard".equals(req)) {
            return true;
        }
        if ("roles".equals(req) || "admin.roles.manage".equals(req) || "admin.navigation.manage".equals(req)) {
            return actor.hasPermission("admin.roles.manage")
                    || actor.hasPermission("admin.navigation.manage")
                    || actor.hasPermission("roles");
        }
        if ("security".equals(req)) {
            return actor.hasPermission("admin.audit.view")
                    || actor.hasPermission("admin.mfa.manage")
                    || actor.hasPermission("security");
        }
        if (actor.hasPermission(req)) {
            return true;
        }
        return "ADMIN".equalsIgnoreCase(actor.role());
    }

    private Map<UUID, Map<String, TranslationDto>> loadTranslationsByResource() {
        Map<UUID, Map<String, TranslationDto>> map = new HashMap<>();
        for (AdminNavigationTranslationEntity t : translations.findAll()) {
            map.computeIfAbsent(t.getResourceId(), ignored -> new HashMap<>())
                    .put(t.getLocale(), new TranslationDto(t.getLocale(), t.getLabel(), t.getDescription()));
        }
        return map;
    }

    private NavItemDto toItemDto(AdminNavigationItemEntity item, Map<UUID, Map<String, TranslationDto>> transByResource) {
        return new NavItemDto(
                item.getId(),
                item.getGroupId(),
                item.getItemKey(),
                item.getParentId(),
                item.getRoute(),
                item.getIcon(),
                item.getSortOrder(),
                item.isActive(),
                item.getRequiredPermission(),
                transByResource.getOrDefault(item.getId(), Map.of()));
    }
}
