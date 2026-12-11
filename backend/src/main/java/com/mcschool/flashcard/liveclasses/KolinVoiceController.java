package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.lessons.PostLessonHomeworkContentService;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** Private teacher dictation: separate from classroom media, captions and the lesson transcript.
 * The existing speech service forwards bounded audio to the configured OpenAI API and
 * does not persist the audio or append it to the lesson transcript. */
@RestController
@RequestMapping("/api/v1/online-classes/{classId}/kolin")
@PreAuthorize("hasRole('TEACHER')")
public class KolinVoiceController {
    private final OnlineClassAccessService access;
    private final PostLessonHomeworkContentService speech;
    private final Set<UUID> pending = ConcurrentHashMap.newKeySet();

    public KolinVoiceController(OnlineClassAccessService access, PostLessonHomeworkContentService speech) {
        this.access = access;
        this.speech = speech;
    }

    @PostMapping(value="/transcribe", consumes="multipart/form-data")
    public ResponseEntity<Map<String,String>> transcribe(@AuthenticationPrincipal AuthenticatedUser teacher,
            @PathVariable UUID classId, @RequestParam("audio") MultipartFile audio) throws Exception {
        access.requireHost(teacher, classId);
        if (audio == null || audio.isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Empty voice note");
        if (audio.getSize() > 5_000_000)
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Voice note exceeds 5 MB");
        if (!pending.add(teacher.id()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Voice recognition already in progress");
        try {
            return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                    .body(Map.of("text", speech.transcribe(audio)));
        } finally {
            pending.remove(teacher.id());
        }
    }
}
