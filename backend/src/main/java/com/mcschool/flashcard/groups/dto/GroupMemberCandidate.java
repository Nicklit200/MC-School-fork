package com.mcschool.flashcard.groups.dto;

import java.util.List;
import java.util.UUID;

/** Existing active pupils of the current teacher, with their current groups. */
public record GroupMemberCandidate(UUID id, String fullName, String username, List<GroupRef> groups) {
    public record GroupRef(UUID id, String name) {}
}
