package com.mcschool.flashcard.lessons;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Admin only: turn a pilot feature on or off for one teacher account, without a code change. */
@RestController
@RequestMapping("/api/v1/admin/teacher-features")
@PreAuthorize("hasRole('ADMIN')")
public class AdminTeacherFeatureController {
    public record Change(boolean enabled) {}

    private final TeacherFeatureService features;

    public AdminTeacherFeatureController(TeacherFeatureService features) { this.features = features; }

    @GetMapping
    public List<Map<String, Object>> list() { return features.list(); }

    @PutMapping("/{teacherId}/{feature}")
    public Map<String, Object> set(@PathVariable UUID teacherId, @PathVariable String feature, @RequestBody Change change) {
        try {
            if (!features.set(teacherId, feature, change != null && change.enabled()))
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Teacher not found");
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
        return Map.of("teacherId", teacherId, "feature", feature, "enabled", features.enabled(teacherId, feature));
    }
}
