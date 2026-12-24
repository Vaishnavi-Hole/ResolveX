package com.resolvex.teams;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SupportTeamRepository extends JpaRepository<SupportTeam, Long> {
    Optional<SupportTeam> findByNameIgnoreCase(String name);

    @Query("SELECT DISTINCT t FROM SupportTeam t JOIN t.members m WHERE m.id = :userId AND t.active = true")
    List<SupportTeam> findActiveTeamsByMemberId(@Param("userId") Long userId);
}
