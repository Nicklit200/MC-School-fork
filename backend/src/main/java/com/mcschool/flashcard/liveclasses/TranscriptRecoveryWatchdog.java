package com.mcschool.flashcard.liveclasses;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
public class TranscriptRecoveryWatchdog {
    private static final Logger log=LoggerFactory.getLogger(TranscriptRecoveryWatchdog.class);
    private final OnlineClassRepository rooms;
    private final OnlineClassTranscriptService transcripts;

    public TranscriptRecoveryWatchdog(OnlineClassRepository rooms, OnlineClassTranscriptService transcripts) {
        this.rooms=rooms;
        this.transcripts=transcripts;
    }

    @Scheduled(fixedDelayString="${app.transcription.watchdog.poll-ms:15000}",initialDelayString="${app.transcription.watchdog.initial-ms:30000}")
    public void tick(){
        for(var id:rooms.transcriptionRecoveryCandidates()){
            try{transcripts.recoverStale(id);}
            catch(RuntimeException failure){
                log.warn("Transcription watchdog check failed: classId={} type={}",id,failure.getClass().getSimpleName());
            }
        }
    }
}
