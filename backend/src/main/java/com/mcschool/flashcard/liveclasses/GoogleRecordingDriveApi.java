package com.mcschool.flashcard.liveclasses;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

/** Google Drive over plain HTTP, with the OAuth client the calendar connection already uses. */
@Component
public class GoogleRecordingDriveApi implements RecordingDriveApi {

    private static final String AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
    private static final String REVOKE_URL = "https://oauth2.googleapis.com/revoke";
    /** Only files and folders this site creates itself; nothing else in the Drive can be seen. */
    static final String SCOPE = "https://www.googleapis.com/auth/drive.file";
    private static final String FOLDER = "application/vnd.google-apps.folder";
    private static final Pattern RANGE = Pattern.compile("bytes=0-(\\d+)");
    private static final Duration TIMEOUT = Duration.ofSeconds(20);

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final ObjectMapper mapper;
    private final String api;
    private final String tokenUrl;
    private final String clientId;
    private final String clientSecret;
    private final String redirectUri;

    public GoogleRecordingDriveApi(ObjectMapper mapper, BrowserRecordingProperties properties,
                                   @Value("${GOOGLE_CALENDAR_OAUTH_CLIENT_ID:}") String clientId,
                                   @Value("${GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET:}") String clientSecret,
                                   @Value("${GOOGLE_CALENDAR_OAUTH_REDIRECT_URI:}") String redirectUri) {
        this.mapper = mapper;
        this.api = properties.googleApiBase();
        this.tokenUrl = properties.googleTokenUrl();
        this.clientId = clientId.strip();
        this.clientSecret = clientSecret.strip();
        this.redirectUri = redirectUri.strip();
    }

    @Override
    public boolean configured() {
        return !clientId.isEmpty() && !clientSecret.isEmpty() && !redirectUri.isEmpty();
    }

    @Override
    public String authorizationUrl(String state) {
        return AUTH_URL + "?client_id=" + enc(clientId) + "&redirect_uri=" + enc(redirectUri) + "&response_type=code&scope=" + enc(SCOPE)
                + "&access_type=offline&prompt=consent&state=" + enc(state);
    }

    @Override
    public String exchangeCode(String code) {
        Object token = token("code=" + enc(code) + "&redirect_uri=" + enc(redirectUri) + "&grant_type=authorization_code").get("refresh_token");
        return token == null || token.toString().isBlank() ? null : token.toString();
    }

    @Override
    public String accessToken(String refreshToken) {
        Object token = token("refresh_token=" + enc(refreshToken) + "&grant_type=refresh_token").get("access_token");
        if (token == null || token.toString().isBlank()) throw new DriveException(DriveException.Kind.OTHER, "Google gave no access token");
        return token.toString();
    }

    private Map<?, ?> token(String form) {
        HttpResponse<String> response = send(HttpRequest.newBuilder(URI.create(tokenUrl))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form + "&client_id=" + enc(clientId) + "&client_secret=" + enc(clientSecret))));
        // 400 invalid_grant: the owner took the permission back, or the token expired.
        if (response.statusCode() == 400 || response.statusCode() == 401) {
            throw new DriveException(DriveException.Kind.ACCESS_LOST, "Google no longer accepts this connection");
        }
        return json(expect(response));
    }

    @Override
    public void revoke(String refreshToken) {
        send(HttpRequest.newBuilder(URI.create(REVOKE_URL + "?token=" + enc(refreshToken)))
                .header("Content-Type", "application/x-www-form-urlencoded").POST(HttpRequest.BodyPublishers.noBody()));
    }

    @Override
    public Quota quota(String accessToken) {
        Map<?, ?> about = json(expect(send(authorized(accessToken, "/drive/v3/about?fields=storageQuota,user(emailAddress)").GET())));
        Map<?, ?> quota = about.get("storageQuota") instanceof Map<?, ?> map ? map : Map.of();
        Object email = about.get("user") instanceof Map<?, ?> user ? user.get("emailAddress") : null;
        return new Quota(number(quota.get("limit")), number(quota.get("usage")) == null ? 0 : number(quota.get("usage")),
                email == null ? null : email.toString());
    }

    @Override
    public String createFolder(String accessToken, String name, String parentId) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", name);
        body.put("mimeType", FOLDER);
        if (parentId != null) body.put("parents", List.of(parentId));
        return json(expect(send(authorized(accessToken, "/drive/v3/files?fields=id")
                .header("Content-Type", "application/json; charset=UTF-8")
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))))).get("id").toString();
    }

    @Override
    public String newFileId(String accessToken) {
        Object ids = json(expect(send(authorized(accessToken, "/drive/v3/files/generateIds?count=1").GET()))).get("ids");
        if (ids instanceof List<?> list && !list.isEmpty()) return list.get(0).toString();
        throw new DriveException(DriveException.Kind.OTHER, "Google gave no file id");
    }

    @Override
    public String startUpload(String accessToken, String fileId, String name, String mimeType, String folderId, String origin) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", fileId);
        body.put("name", name);
        body.put("mimeType", mimeType);
        body.put("parents", List.of(folderId));
        // The Origin makes Google answer the browser of this site that later sends the video to the session.
        HttpResponse<String> response = expect(send(authorized(accessToken, "/upload/drive/v3/files?uploadType=resumable")
                .header("Content-Type", "application/json; charset=UTF-8")
                .header("X-Upload-Content-Type", mimeType)
                .header("Origin", origin)
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))));
        return response.headers().firstValue("Location")
                .orElseThrow(() -> new DriveException(DriveException.Kind.OTHER, "Google opened no upload session"));
    }

    @Override
    public long uploadedBytes(String session) {
        HttpResponse<String> response = send(HttpRequest.newBuilder(URI.create(session))
                .header("Content-Range", "bytes */*").PUT(HttpRequest.BodyPublishers.noBody()));
        if (response.statusCode() == 200 || response.statusCode() == 201) return FINISHED;
        if (response.statusCode() != 308) expect(response);
        Matcher range = RANGE.matcher(response.headers().firstValue("Range").orElse(""));
        return range.matches() ? Long.parseLong(range.group(1)) + 1 : 0;
    }

    @Override
    public boolean finishUpload(String session, long totalBytes) {
        HttpResponse<String> response = send(HttpRequest.newBuilder(URI.create(session))
                .header("Content-Range", "bytes */" + totalBytes).PUT(HttpRequest.BodyPublishers.noBody()));
        if (response.statusCode() == 308) return false;
        expect(response);
        return true;
    }

    @Override
    public void cancelUpload(String session) {
        // Google answers 499 to a cancelled session; a session that is gone is as good.
        send(HttpRequest.newBuilder(URI.create(session)).DELETE());
    }

    @Override
    public Long fileSize(String accessToken, String fileId) {
        HttpResponse<String> response = send(authorized(accessToken, "/drive/v3/files/" + enc(fileId) + "?fields=size,trashed").GET());
        if (response.statusCode() == 404) return null;
        Map<?, ?> file = json(expect(response));
        return Boolean.TRUE.equals(file.get("trashed")) ? null : number(file.get("size"));
    }

    @Override
    public void deleteFile(String accessToken, String fileId) {
        HttpResponse<String> response = send(authorized(accessToken, "/drive/v3/files/" + enc(fileId)).DELETE());
        if (response.statusCode() != 404) expect(response);
    }

    private HttpRequest.Builder authorized(String accessToken, String path) {
        return HttpRequest.newBuilder(URI.create(api + path)).header("Authorization", "Bearer " + accessToken);
    }

    private HttpResponse<String> send(HttpRequest.Builder request) {
        try {
            return http.send(request.timeout(TIMEOUT).build(), HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new DriveException(DriveException.Kind.OTHER, "Interrupted");
        } catch (Exception e) {
            throw new DriveException(DriveException.Kind.OTHER, "Google could not be reached");
        }
    }

    /** Never puts Google's answer into the message: it can name files and accounts. */
    private static HttpResponse<String> expect(HttpResponse<String> response) {
        int status = response.statusCode();
        if (status >= 200 && status < 300) return response;
        String body = response.body() == null ? "" : response.body();
        DriveException.Kind kind = status == 404 || status == 410 ? DriveException.Kind.NOT_FOUND
                : status == 401 ? DriveException.Kind.ACCESS_LOST
                : status == 403 && body.contains("storageQuotaExceeded") ? DriveException.Kind.FULL
                : status == 507 ? DriveException.Kind.FULL : DriveException.Kind.OTHER;
        throw new DriveException(kind, "Google Drive answered " + status);
    }

    private Map<?, ?> json(HttpResponse<String> response) {
        try {
            return mapper.readValue(response.body(), Map.class);
        } catch (RuntimeException e) {
            throw new DriveException(DriveException.Kind.OTHER, "Google sent an unreadable answer");
        }
    }

    private static Long number(Object value) {
        try {
            return value == null ? null : Long.valueOf(value.toString());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String enc(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
