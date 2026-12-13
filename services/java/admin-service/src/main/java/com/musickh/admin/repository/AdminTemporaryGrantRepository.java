package com.musickh.admin.repository;
import com.musickh.admin.entity.AdminTemporaryGrantEntity;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.*;
public interface AdminTemporaryGrantRepository extends JpaRepository<AdminTemporaryGrantEntity, UUID> { @Query("select g.permissionKey from AdminTemporaryGrantEntity g where g.adminId=:adminId and g.revokedAt is null and g.expiresAt>:now") List<String> activePermissions(@Param("adminId") UUID adminId,@Param("now") Instant now); }
