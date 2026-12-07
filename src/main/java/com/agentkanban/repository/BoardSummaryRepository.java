package com.agentkanban.repository;

import com.agentkanban.model.BoardSummary;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface BoardSummaryRepository extends JpaRepository<BoardSummary, Long> {
}
