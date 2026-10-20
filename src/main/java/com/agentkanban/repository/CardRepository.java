package com.agentkanban.repository;

import com.agentkanban.model.Card;
import com.agentkanban.model.Project;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface CardRepository extends JpaRepository<Card, Long> {
    List<Card> findByStatus(String status);
    List<Card> findByOwner(String owner);
    List<Card> findByProject(Project project);
    
    @Query("SELECT c FROM Card c WHERE c.parent = :parent")
    List<Card> findByParent(@Param("parent") Card parent);
    
    @Query("SELECT c FROM Card c WHERE c.parent.id = :parentId")
    List<Card> findByParentId(@Param("parentId") Long parentId);
}