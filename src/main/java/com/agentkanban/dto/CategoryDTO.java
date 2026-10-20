package com.agentkanban.dto;

import java.util.List;

public class CategoryDTO {
    private String category; // null for cards that have no category
    private int cardCount;
    private List<CardDTO> cards;

    public CategoryDTO() {}

    public CategoryDTO(String category, List<CardDTO> cards) {
        this.category = category;
        this.cards = cards;
        this.cardCount = cards.size();
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public int getCardCount() {
        return cardCount;
    }

    public void setCardCount(int cardCount) {
        this.cardCount = cardCount;
    }

    public List<CardDTO> getCards() {
        return cards;
    }

    public void setCards(List<CardDTO> cards) {
        this.cards = cards;
    }
}
