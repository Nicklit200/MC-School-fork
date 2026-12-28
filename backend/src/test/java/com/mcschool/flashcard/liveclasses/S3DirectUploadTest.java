package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.assertThat;

import com.mcschool.flashcard.liveclasses.provider.ClassArtifactStorage.StoredPart;
import com.mcschool.flashcard.liveclasses.provider.s3.S3ClassArtifactStorage;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

class S3DirectUploadTest {

    private static S3ClassArtifactStorage storage(String endpoint) {
        return new S3ClassArtifactStorage(new ClassStorageProperties(endpoint, "auto", "lesson-recordings",
                "test-access", "test-secret-not-real", true, Duration.ofMinutes(5), 7, 7));
    }

    /** A browser only sends the file: anything else the signature demanded would make the upload fail. */
    @Test
    void aPartUrlAsksTheBrowserForNothingButTheBytes() {
        String url = storage("https://storage.invalid").signUploadPart("classes/a/lesson.webm", "upload-1", 3, 1234, Duration.ofMinutes(5));
        assertThat(url).startsWith("https://storage.invalid/lesson-recordings/classes/a/lesson.webm")
                .contains("partNumber=3").contains("uploadId=upload-1").contains("X-Amz-Expires=300")
                .contains("X-Amz-SignedHeaders=content-length%3Bhost")
                .doesNotContain("checksum").doesNotContain("test-secret");
    }

    /** Runs against any S3 server: start one with a bucket "lesson-recordings" and set the variable. */
    @Test
    @EnabledIfEnvironmentVariable(named = "S3_TEST_ENDPOINT", matches = "http.+")
    void aRealServerTakesPartsReplacesOneAndServesRanges() throws Exception {
        S3ClassArtifactStorage storage = storage(System.getenv("S3_TEST_ENDPOINT"));
        HttpClient http = HttpClient.newHttpClient();
        String key = storage.buildObjectKey("lesson", "lesson.webm");
        String upload = storage.startUpload(key, "video/webm");
        byte[] big = new byte[5 * 1024 * 1024 + 7];
        for (byte[] body : List.of(big, new byte[]{1, 2, 3})) {
            String url = storage.signUploadPart(key, upload, body.length > 3 ? 1 : 2, body.length, Duration.ofMinutes(5));
            assertThat(put(http, url, body)).isEqualTo(200);
        }
        big = new byte[5 * 1024 * 1024 + 50];
        big[0] = 9;
        assertThat(put(http, storage.signUploadPart(key, upload, 1, big.length, Duration.ofMinutes(5)), big)).isEqualTo(200);
        assertThat(storage.uploadedParts(key, upload)).extracting(StoredPart::size).containsExactly((long) big.length, 3L);
        storage.completeUpload(key, upload, storage.uploadedParts(key, upload));
        assertThat(storage.exists(key)).isTrue();

        URI play = URI.create(storage.createSignedDownloadUrl(key, Duration.ofMinutes(5)).orElseThrow());
        HttpResponse<byte[]> range = http.send(HttpRequest.newBuilder(play).header("Range", "bytes=0-0").build(), HttpResponse.BodyHandlers.ofByteArray());
        assertThat(range.statusCode()).isEqualTo(206);
        assertThat(range.body()).containsExactly(9);
        HttpResponse<byte[]> save = http.send(HttpRequest.newBuilder(URI.create(storage.createSignedSaveUrl(key, "lesson 1.webm", Duration.ofMinutes(5)).orElseThrow())).build(),
                HttpResponse.BodyHandlers.ofByteArray());
        assertThat(save.headers().firstValue("Content-Disposition")).contains("attachment; filename=\"lesson-1.webm\"");

        storage.allowBrowserOrigins(List.of("https://site.invalid"));
        storage.allowBrowserOrigins(List.of("https://site.invalid"));
        HttpResponse<Void> preflight = http.send(HttpRequest.newBuilder(play).method("OPTIONS", HttpRequest.BodyPublishers.noBody())
                .header("Origin", "https://site.invalid").header("Access-Control-Request-Method", "PUT").build(), HttpResponse.BodyHandlers.discarding());
        assertThat(preflight.headers().firstValue("Access-Control-Allow-Origin")).contains("https://site.invalid");

        storage.delete(key);
        assertThat(storage.exists(key)).isFalse();
        String dropped = storage.startUpload(key, "video/webm");
        storage.abortUpload(key, dropped);
        storage.abortUpload(key, dropped);
    }

    private static int put(HttpClient http, String url, byte[] body) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create(url)).PUT(HttpRequest.BodyPublishers.ofByteArray(body)).build(),
                HttpResponse.BodyHandlers.discarding()).statusCode();
    }
}
