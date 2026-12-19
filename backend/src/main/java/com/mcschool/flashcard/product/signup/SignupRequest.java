package com.mcschool.flashcard.product.signup;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SignupRequest(
        @NotBlank @Size(max = 100) String fullName,
        @NotBlank @Email @Size(max = 255) String email,
        // 72 bytes is the BCrypt input limit.
        @NotBlank @Size(min = 8, max = 72) String password,
        @Size(max = 5) String language
) {
}
