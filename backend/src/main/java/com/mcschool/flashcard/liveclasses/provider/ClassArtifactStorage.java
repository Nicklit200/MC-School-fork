package com.mcschool.flashcard.liveclasses.provider;

import java.time.Duration;
import java.util.Optional;

/**
 * Port for S3-compatible object storage (AWS S3, Cloudflare R2, MinIO).
 *
 * <p>Recordings and exported artifacts live here, never as BYTEA in PostgreSQL.
 */
public interface ClassArtifactStorage {

    boolean isConfigured();

    /** Bucket-relative key for an artifact, scoped to its class. */
    String buildObjectKey(String classId, String artifactName);

    /** Stores a small artifact such as an annotation snapshot or transcript export. */
    void put(String objectKey, byte[] content, String contentType);

    /**
     * A short-lived authorized URL for download/playback.
     *
     * @param ttl kept short; these URLs are credentials
     */
    Optional<String> createSignedDownloadUrl(String objectKey, Duration ttl);

    /** Deletes an object. Must be retryable and must not fail if already gone. */
    void delete(String objectKey);

    boolean exists(String objectKey);

    // --- Direct multipart upload from a browser --------------------------------

    /** One part the storage already holds. */
    record StoredPart(int number, String etag, long size) {
    }

    /** Opens a multipart upload and returns its id. */
    default String startUpload(String objectKey, String contentType) {
        throw new MediaProviderException("Direct uploads are not supported by this storage");
    }

    /** A short-lived URL that accepts exactly this part with exactly this size. */
    default String signUploadPart(String objectKey, String uploadId, int partNumber, long size, Duration ttl) {
        throw new MediaProviderException("Direct uploads are not supported by this storage");
    }

    /** What the storage really received, ordered by part number. The browser's word is not enough. */
    default java.util.List<StoredPart> uploadedParts(String objectKey, String uploadId) {
        return java.util.List.of();
    }

    default void completeUpload(String objectKey, String uploadId, java.util.List<StoredPart> parts) {
        throw new MediaProviderException("Direct uploads are not supported by this storage");
    }

    /** Drops an open upload and the parts it holds. Succeeds when it is already gone. */
    default void abortUpload(String objectKey, String uploadId) {
    }

    /** Like {@link #createSignedDownloadUrl}, but the browser saves the file under this name. */
    default Optional<String> createSignedSaveUrl(String objectKey, String filename, Duration ttl) {
        return createSignedDownloadUrl(objectKey, ttl);
    }

    /** Lets these site origins upload and play directly. Adds a rule only when it is missing. */
    default void allowBrowserOrigins(java.util.List<String> origins) {
    }
}
