package com.agentkanban.repository;

import com.agentkanban.model.Comment;
import com.agentkanban.model.Card;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface CommentRepository extends JpaRepository<Comment, Long> {
    List<Comment> findByCard(Card card);
}