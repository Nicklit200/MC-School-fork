package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.liveclasses.dto.TranscriptSegmentRequest;
import com.mcschool.flashcard.liveclasses.dto.TranscriptSegmentResponse;
import com.mcschool.flashcard.liveclasses.provider.ClassTranscriptionProvider;
import com.mcschool.flashcard.liveclasses.provider.LiveClassMediaProvider;
import com.mcschool.flashcard.liveclasses.provider.MediaProviderException;
import com.mcschool.flashcard.users.User;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Live captions and the durable transcript.
 *
 * <p>Interim captions stay ephemeral in the room; only final segments are
 * persisted, keyed by the provider's segment id so a worker reconnect cannot
 * duplicate them.
 *
 * <p>A provider failure degrades transcription only — it never ends the class or
 * interrupts media.
 */
@Service
public class OnlineClassTranscriptService {

    private static final Logger log = LoggerFactory.getLogger(OnlineClassTranscriptService.class);

    /** Bounded so a misbehaving worker cannot write unbounded rows. */
    static final int MAX_SEGMENT_TEXT_LENGTH = 5000;

    private final OnlineClassTranscriptSegmentRepository segmentRepository;
    private final OnlineClassRepository classRepository;
    private final OnlineClassAccessService accessService;
    private final ClassTranscriptionProvider transcriptionProvider;
    private final LiveClassMediaProvider mediaProvider;
    private final java.time.Clock clock;
    private final OnlineClassTranscriptArchiveService archive;

    public OnlineClassTranscriptService(OnlineClassTranscriptSegmentRepository segmentRepository,
                                        OnlineClassRepository classRepository,
                                        OnlineClassAccessService accessService,
                                        ClassTranscriptionProvider transcriptionProvider,
                                        LiveClassMediaProvider mediaProvider,
                                        java.time.Clock clock,
                                        OnlineClassTranscriptArchiveService archive) {
        this.segmentRepository = segmentRepository;
        this.classRepository = classRepository;
        this.accessService = accessService;
        this.transcriptionProvider = transcriptionProvider;
        this.mediaProvider = mediaProvider;
        this.clock = clock;
        this.archive = archive;
    }

    // --- Teacher control -----------------------------------------------------

    /**
     * Teacher-only. Idempotent while already running.
     *
     * <p>{@code noRollbackFor} is deliberate: when the provider rejects the
     * request we still want the FAILED state committed so the UI can show it.
     * Without this the rollback would discard the very state we just recorded
     * and the class would look as if transcription had never been attempted.
     */
    @Transactional(noRollbackFor = ConflictException.class)
    public void start(AuthenticatedUser caller, UUID classId, List<String> languageHints) {
        OnlineClass onlineClass = accessService.requireHostForUpdate(caller, classId);
        if (!transcriptionProvider.isConfigured()) {
            throw new ConflictException("Transcription is not available on this server");
        }
        if (onlineClass.getStatus() != OnlineClassStatus.LIVE) {
            throw new ConflictException("Only a live class can be transcribed");
        }
        // A connection token and the attendance row are created before media
        // connects. Only LiveKit's current participant list proves the teacher
        // has entered this classroom. Student-only rooms must not start STT.
        final boolean hostPresent;
        try {
            hostPresent = mediaProvider.listParticipantIdentities(onlineClass.getRoomName()).stream()
                    .map(ParticipantIdentity::userId)
                    .flatMap(Optional::stream)
                    .anyMatch(onlineClass.getTeacher().getId()::equals);
        } catch (MediaProviderException e) {
            throw new ConflictException("Teacher presence could not be verified; please try again");
        }
        if (!hostPresent) {
            throw new ConflictException("Join the classroom before starting transcription");
        }
        onlineClass.observeOccupied();

        List<String> hints = languageHints == null || languageHints.isEmpty()
                ? List.of("ru","de") : List.copyOf(languageHints);
        if(hints.size()>10 || hints.stream().anyMatch(h->!h.matches("[A-Za-z0-9-]{1,20}")))
            throw new ConflictException("Invalid transcription language hints");
        String oldDispatch = onlineClass.getTranscriptionDispatchId();
        if (oldDispatch != null && !oldDispatch.isBlank()) {
            try {
                boolean wanted = onlineClass.getTranscriptionState() == ClassFeatureState.ACTIVE
                        || onlineClass.getTranscriptionState() == ClassFeatureState.STARTING;
                boolean running = transcriptionProvider.isTranscriptionRunning(onlineClass.getRoomName(),oldDispatch);
                if (running && wanted && !stale(onlineClass,clock.instant())) return;
                // Do not create a replacement until the previous dispatch was
                // successfully removed (or the provider confirms it is absent).
                if (running) transcriptionProvider.stopTranscription(onlineClass.getRoomName(),oldDispatch);
                onlineClass.setTranscriptionDispatchId(null);
            } catch (MediaProviderException e) {
                throw new ConflictException("Transcription state could not be verified; please try again");
            }
        }

        onlineClass.setTranscriptionLanguageHints(String.join(",",hints));
        onlineClass.beginTranscriptionAttempt(clock.instant(),false);
        try {
            dispatch(onlineClass,hints);
        } catch (MediaProviderException e) {
            onlineClass.setTranscriptionState(ClassFeatureState.FAILED);
            log.warn("Transcription could not be started: classId={}", classId);
            throw new ConflictException("Transcription could not be started");
        }
    }

    private void dispatch(OnlineClass room,List<String> hints) {
        String sessionId=transcriptionProvider.startTranscription(
                room.getRoomName(),room.getId().toString(),hints,room.getActualStartAt());
        room.setTranscriptionDispatchId(sessionId);
        // ACTIVE requires a real heartbeat with audio, not an accepted dispatch.
        log.info("Transcription dispatched, awaiting heartbeat: classId={} sessionId={}",room.getId(),sessionId);
    }

    static boolean stale(OnlineClass room,Instant now){
        Instant last=room.getTranscriptionHeartbeatAt();
        if(last==null)last=room.getTranscriptionAttemptAt();
        if(last==null)last=room.getActualStartAt();
        return last==null||last.isBefore(now.minusSeconds(45));
    }

    /** Worker-only, authenticated by the narrow internal controller. */
    @Transactional
    public boolean heartbeat(UUID classId,String dispatchId,boolean audioReceived){
        if(dispatchId==null||dispatchId.isBlank()||dispatchId.length()>255)return false;
        OnlineClass room=classRepository.findForUpdate(classId).orElse(null);
        if(room==null||room.getStatus()!=OnlineClassStatus.LIVE
                ||!Objects.equals(dispatchId,room.getTranscriptionDispatchId())
                ||(room.getTranscriptionState()!=ClassFeatureState.ACTIVE
                    &&room.getTranscriptionState()!=ClassFeatureState.STARTING))return false;
        boolean first=room.getTranscriptionHeartbeatAt()==null;
        room.observeTranscriptionHeartbeat(clock.instant(),audioReceived);
        if(first)log.info("Transcription heartbeat confirmed: classId={} audio={}",classId,audioReceived);
        return true;
    }

    /** Each room is row-locked and checked again. Manual stop and ended rooms win. */
    @Transactional
    public void recoverStale(UUID classId){
        if(!transcriptionProvider.isConfigured())return;
        OnlineClass room=classRepository.findForUpdate(classId).orElse(null);
        Instant now=clock.instant();
        if(room==null||room.getStatus()!=OnlineClassStatus.LIVE
                ||(room.getTranscriptionState()!=ClassFeatureState.ACTIVE
                    &&room.getTranscriptionState()!=ClassFeatureState.STARTING)
                ||!stale(room,now))return;
        room.setTranscriptionState(ClassFeatureState.STARTING);
        if(room.getTranscriptionAttemptAt()!=null
                &&!room.getTranscriptionAttemptAt().isBefore(now.minusSeconds(45)))return;
        try{
            boolean hostPresent=mediaProvider.listParticipantIdentities(room.getRoomName()).stream()
                    .map(ParticipantIdentity::userId).flatMap(Optional::stream)
                    .anyMatch(room.getTeacher().getId()::equals);
            if(!hostPresent)return;
        }catch(MediaProviderException e){return;}
        if(room.getTranscriptionRecoveryAttempts()>=3){
            room.setTranscriptionState(ClassFeatureState.FAILED);
            log.warn("Transcription recovery exhausted: classId={}",classId);
            return;
        }
        room.beginTranscriptionAttempt(now,true);
        try{
            String old=room.getTranscriptionDispatchId();
            if(old!=null&&!old.isBlank()){
                transcriptionProvider.stopTranscription(room.getRoomName(),old);
                room.setTranscriptionDispatchId(null);
            }
            String saved=room.getTranscriptionLanguageHints();
            dispatch(room,saved==null||saved.isBlank()?List.of("ru","de"):List.of(saved.split(",")));
            log.warn("Transcription recovered after missing heartbeat: classId={} attempt={}",
                    classId,room.getTranscriptionRecoveryAttempts());
        }catch(MediaProviderException failure){
            // Preserve a possibly still-running dispatch ID if deletion failed.
            // No second dispatch is issued on an unknown provider state.
            log.warn("Transcription recovery could not be dispatched: classId={}",classId);
        }
    }

    /** Teacher-only. Safe when nothing is running. */
    @Transactional
    public void stop(AuthenticatedUser caller, UUID classId) {
        OnlineClass onlineClass = accessService.requireHostForUpdate(caller, classId);
        onlineClass.setTranscriptionState(ClassFeatureState.INACTIVE);
        try {
            String dispatchId = onlineClass.getTranscriptionDispatchId();
            if (dispatchId != null && !dispatchId.isBlank()) {
                transcriptionProvider.stopTranscription(onlineClass.getRoomName(), dispatchId);
            }
            onlineClass.setTranscriptionDispatchId(null);
        } catch (MediaProviderException e) {
            log.debug("Transcription stop was a no-op: classId={}", classId);
        }
    }

    // --- Worker ingestion ----------------------------------------------------

    /**
     * Persists one final segment. Called by the transcription worker, which
     * authenticates with an internal token — never an end-user JWT.
     *
     * <p>Idempotent on {@code providerSegmentId}: a resend after a worker
     * reconnect returns the existing row instead of duplicating it.
     */
    @Transactional
    public TranscriptSegmentResponse ingest(UUID classId, TranscriptSegmentRequest request) {
        OnlineClass onlineClass = classRepository.findById(classId)
                .orElseThrow(() -> new ConflictException("Unknown class"));

        Optional<OnlineClassTranscriptSegment> existing = segmentRepository
                .findByOnlineClassIdAndProviderSegmentId(classId, request.providerSegmentId());
        if (existing.isPresent()) {
            return TranscriptSegmentResponse.from(existing.get());
        }

        String text = request.text() == null ? "" : request.text();
        if (text.length() > MAX_SEGMENT_TEXT_LENGTH) {
            text = text.substring(0, MAX_SEGMENT_TEXT_LENGTH);
        }

        // Resolve the speaker from the identity rather than trusting a
        // worker-supplied user id.
        User speaker = ParticipantIdentity.userId(request.participantIdentity())
                .flatMap(this::resolveUser)
                .orElse(null);

        OnlineClassTranscriptSegment segment = OnlineClassTranscriptSegment.finalSegment(
                onlineClass,
                request.providerSegmentId(),
                request.participantIdentity(),
                speaker,
                request.speakerLabel(),
                request.language(),
                request.startMs(),
                request.endMs(),
                text,
                request.confidence());
        OnlineClassTranscriptSegment persisted = segmentRepository.saveAndFlush(segment);
        archive.sync(onlineClass);
        return TranscriptSegmentResponse.from(persisted);
    }

    private Optional<User> resolveUser(UUID userId) {
        try {
            return Optional.of(accessService.requireActiveUser(userId));
        } catch (RuntimeException e) {
            // An unknown or archived speaker still gets a transcript line,
            // attributed by label only.
            return Optional.empty();
        }
    }

    // --- Reading and export --------------------------------------------------

    @Transactional(readOnly = true)
    public List<TranscriptSegmentResponse> segments(AuthenticatedUser caller, UUID classId) {
        OnlineClass onlineClass = accessService.requireAdmitted(caller, classId);
        if (!accessService.isHost(caller, onlineClass)) {
            // Default-closed, like recordings: transcript visibility is
            // teacher-controlled rather than automatically shared.
            throw new com.mcschool.flashcard.common.ResourceNotFoundException("Online class not found");
        }
        return segmentRepository.findAllByOnlineClassIdOrderByStartMsAscIdAsc(classId).stream()
                .map(TranscriptSegmentResponse::from)
                .toList();
    }

    /** Plain-text export: one line per segment, speaker-prefixed. */
    @Transactional(readOnly = true)
    public String exportText(AuthenticatedUser caller, UUID classId) {
        StringBuilder text = new StringBuilder();
        for (TranscriptSegmentResponse segment : segments(caller, classId)) {
            if (segment.speakerLabel() != null) {
                text.append(segment.speakerLabel()).append(": ");
            }
            text.append(segment.text()).append('\n');
        }
        return text.toString();
    }

    /**
     * WebVTT export. Timings come from the stored millisecond offsets, so this
     * is only emitted when segments actually carry usable timing.
     */
    @Transactional(readOnly = true)
    public String exportVtt(AuthenticatedUser caller, UUID classId) {
        List<TranscriptSegmentResponse> segments = segments(caller, classId);
        StringBuilder vtt = new StringBuilder("WEBVTT\n\n");
        int index = 1;
        for (TranscriptSegmentResponse segment : segments) {
            vtt.append(index++).append('\n')
                    .append(formatTimestamp(segment.startMs())).append(" --> ")
                    .append(formatTimestamp(segment.endMs())).append('\n');
            if (segment.speakerLabel() != null) {
                vtt.append('<').append('v').append(' ').append(segment.speakerLabel()).append('>');
            }
            vtt.append(segment.text()).append("\n\n");
        }
        return vtt.toString();
    }

    static String formatTimestamp(long milliseconds) {
        Duration duration = Duration.ofMillis(milliseconds);
        return String.format("%02d:%02d:%02d.%03d",
                duration.toHours(),
                duration.toMinutesPart(),
                duration.toSecondsPart(),
                duration.toMillisPart());
    }
}
