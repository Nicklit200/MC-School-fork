package com.mcschool.flashcard.product.signup;

import com.mcschool.flashcard.auth.JwtService;
import com.mcschool.flashcard.auth.dto.AuthResponse;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.product.ProductProperties;
import com.mcschool.flashcard.users.Language;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserResponse;
import java.util.Locale;
import java.util.Optional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Stundo only: a teacher creates their own account. The school has no self sign-up, so the
 * entry point answers "not found" there.
 */
@Service
public class SignupService {

    private final ProductProperties product;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public SignupService(ProductProperties product, UserRepository users,
                         PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.product = product;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(SignupRequest request) {
        if (!product.stundo()) throw new ResourceNotFoundException("Not found");
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmail(email)) {
            throw new ConflictException("An account with this email already exists");
        }
        User teacher = User.activeTeacher(request.fullName().trim(), email, null,
                passwordEncoder.encode(request.password()));
        language(request.language()).ifPresent(teacher::changeLanguage);
        teacher = users.save(teacher);
        String token = jwtService.generateToken(teacher);
        return AuthResponse.bearer(token, jwtService.expiresAt(token), UserResponse.from(teacher));
    }

    private static Optional<Language> language(String code) {
        if (code == null || code.isBlank()) return Optional.empty();
        try {
            return Optional.of(Language.valueOf(code.trim().toUpperCase(Locale.ROOT)));
        } catch (IllegalArgumentException unknown) {
            return Optional.empty();
        }
    }
}
