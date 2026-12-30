package com.mcschool.flashcard.liveclasses;

/**
 * The few calls to Google that lesson recordings need. An access token is only ever used on this
 * server; a browser gets nothing but the address of one upload session, which can write one file.
 */
public interface RecordingDriveApi {

    /** {@code limitBytes} is null for an account without a limit. */
    record Quota(Long limitBytes, long usedBytes, String accountEmail) {
        public long freeBytes() {
            return limitBytes == null ? Long.MAX_VALUE : Math.max(0, limitBytes - usedBytes);
        }
    }

    /** Returned by {@link #uploadedBytes} when Google already holds the finished file. */
    long FINISHED = -1;

    /** Google refused or could not be reached. {@code kind} tells the cases that are handled apart. */
    class DriveException extends RuntimeException {
        public enum Kind { NOT_FOUND, FULL, ACCESS_LOST, OTHER }

        private final Kind kind;

        public DriveException(Kind kind, String message) {
            super(message);
            this.kind = kind;
        }

        public Kind kind() {
            return kind;
        }
    }

    boolean configured();

    /** Where the account owner allows this site to keep its own files in their Drive. */
    String authorizationUrl(String state);

    /** The refresh token for the code Google sent back, or null when Google gave none. */
    String exchangeCode(String code);

    String accessToken(String refreshToken);

    void revoke(String refreshToken);

    Quota quota(String accessToken);

    /** {@code parentId} null puts the folder at the top of the Drive. */
    String createFolder(String accessToken, String name, String parentId);

    String newFileId(String accessToken);

    /** Opens an upload session for one new private file and returns its address. */
    String startUpload(String accessToken, String fileId, String name, String mimeType, String folderId, String origin);

    /** Bytes Google holds for the session, or {@link #FINISHED}. */
    long uploadedBytes(String session);

    /** Closes the session with exactly {@code totalBytes}; false when Google holds fewer. */
    boolean finishUpload(String session, long totalBytes);

    void cancelUpload(String session);

    /** The size of a finished file; null when there is no such file. */
    Long fileSize(String accessToken, String fileId);

    void deleteFile(String accessToken, String fileId);
}
