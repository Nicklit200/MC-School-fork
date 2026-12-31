package com.mcschool.flashcard.users;

import com.mcschool.flashcard.auth.AuthService;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.auth.dto.AuthResponse;
import com.mcschool.flashcard.users.dto.ChangePasswordRequest;
import com.mcschool.flashcard.users.dto.UpdateSettingsRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Self-service account settings, available to any authenticated user. */
@RestController
@RequestMapping("/api/v1/users/me")
public class UserController {

    private final UserService userService;
    private final AuthService authService;

    public UserController(UserService userService, AuthService authService) {
        this.userService = userService;
        this.authService = authService;
    }

    @PutMapping("/settings")
    public UserResponse updateSettings(@AuthenticationPrincipal AuthenticatedUser caller,
                                       @Valid @RequestBody UpdateSettingsRequest request) {
        return userService.updateSettings(caller, request);
    }

    /** Ends every other sign-in of the account and gives this one a fresh token. */
    @PutMapping("/password")
    public AuthResponse changePassword(@AuthenticationPrincipal AuthenticatedUser caller,
                               @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(caller, request);
        return authService.renew(caller);
    }
}
