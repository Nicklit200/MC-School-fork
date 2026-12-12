package com.mcschool.flashcard.groups.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record GroupMemberTransferRequest(
        @NotEmpty @Size(max = 100) List<@NotNull @Valid Selection> students) {
    public record Selection(@NotNull UUID studentId,
                            @NotNull @Size(max = 100) List<@NotNull UUID> sourceGroupIds) {}
}
