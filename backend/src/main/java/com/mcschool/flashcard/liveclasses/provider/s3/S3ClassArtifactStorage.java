package com.mcschool.flashcard.liveclasses.provider.s3;

import com.mcschool.flashcard.liveclasses.ClassStorageProperties;
import com.mcschool.flashcard.liveclasses.provider.ClassArtifactStorage;
import java.net.URI;
import java.util.List;
import java.time.Duration;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.CORSRule;
import software.amazon.awssdk.services.s3.model.CompletedPart;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.NoSuchUploadException;
import software.amazon.awssdk.services.s3.model.S3Exception;
import com.mcschool.flashcard.liveclasses.provider.MediaProviderException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

/**
 * S3-compatible storage adapter.
 *
 * <p>Path-style addressing and a custom endpoint make this work unchanged
 * against AWS S3, Cloudflare R2 and MinIO.
 */
public class S3ClassArtifactStorage implements ClassArtifactStorage {

    private static final Logger log = LoggerFactory.getLogger(S3ClassArtifactStorage.class);

    private final ClassStorageProperties properties;
    private final S3Client client;
    private final S3Presigner presigner;

    public S3ClassArtifactStorage(ClassStorageProperties properties) {
        this.properties = properties;
        StaticCredentialsProvider credentials = StaticCredentialsProvider.create(
                AwsBasicCredentials.create(properties.accessKey(), properties.secretKey()));
        Region region = Region.of(properties.region());
        S3Configuration serviceConfiguration = S3Configuration.builder()
                .pathStyleAccessEnabled(properties.pathStyle())
                .build();

        var clientBuilder = S3Client.builder()
                .region(region)
                .credentialsProvider(credentials)
                // Some S3-compatible stores reject the SDK's optional extra checksums.
                .requestChecksumCalculation(software.amazon.awssdk.core.checksums.RequestChecksumCalculation.WHEN_REQUIRED)
                .responseChecksumValidation(software.amazon.awssdk.core.checksums.ResponseChecksumValidation.WHEN_REQUIRED)
                .serviceConfiguration(serviceConfiguration);
        var presignerBuilder = S3Presigner.builder()
                .region(region)
                .credentialsProvider(credentials)
                .serviceConfiguration(serviceConfiguration);

        if (properties.endpoint() != null && !properties.endpoint().isBlank()) {
            URI endpoint = URI.create(properties.endpoint());
            clientBuilder.endpointOverride(endpoint);
            presignerBuilder.endpointOverride(endpoint);
        }
        this.client = clientBuilder.build();
        this.presigner = presignerBuilder.build();
    }

    @Override
    public boolean isConfigured() {
        return properties.isConfigured();
    }

    /**
     * Class-scoped, opaque key. The random suffix stops one class's artifact
     * names being guessable from another's, and no name or e-mail appears.
     */
    @Override
    public String buildObjectKey(String classId, String artifactName) {
        String safeName = artifactName.replaceAll("[^A-Za-z0-9._-]", "-");
        return "classes/" + classId + "/" + UUID.randomUUID() + "-" + safeName;
    }

    @Override
    public void put(String objectKey, byte[] content, String contentType) {
        client.putObject(
                PutObjectRequest.builder()
                        .bucket(properties.bucket())
                        .key(objectKey)
                        .contentType(contentType)
                        .build(),
                RequestBody.fromBytes(content));
    }

    /**
     * A short-lived download URL.
     *
     * <p>The returned URL carries a signature and is therefore a credential: it
     * must never be logged or stored.
     */
    @Override
    public Optional<String> createSignedDownloadUrl(String objectKey, Duration ttl) {
        if (objectKey == null || objectKey.isBlank()) {
            return Optional.empty();
        }
        Duration effective = ttl == null ? properties.signedUrlTtl() : ttl;
        try {
            var presigned = presigner.presignGetObject(GetObjectPresignRequest.builder()
                    .signatureDuration(effective)
                    .getObjectRequest(GetObjectRequest.builder()
                            .bucket(properties.bucket())
                            .key(objectKey)
                            .build())
                    .build());
            return Optional.of(presigned.url().toString());
        } catch (RuntimeException e) {
            // Never log the exception body: it can echo the signed URL.
            log.warn("Could not sign a download URL for a class artifact");
            return Optional.empty();
        }
    }

    /** Deleting an object that is already gone is success, not an error. */
    @Override
    public void delete(String objectKey) {
        try {
            client.deleteObject(DeleteObjectRequest.builder()
                    .bucket(properties.bucket())
                    .key(objectKey)
                    .build());
        } catch (NoSuchKeyException e) {
            log.debug("Artifact already absent during delete");
        }
    }

    @Override
    public boolean exists(String objectKey) {
        try {
            client.headObject(HeadObjectRequest.builder()
                    .bucket(properties.bucket())
                    .key(objectKey)
                    .build());
            return true;
        } catch (NoSuchKeyException e) {
            return false;
        } catch (RuntimeException e) {
            log.warn("Could not check a class artifact's existence");
            return false;
        }
    }

    // --- Direct multipart upload from a browser --------------------------------

    @Override
    public String startUpload(String objectKey, String contentType) {
        return guarded("start an upload", () -> client.createMultipartUpload(request -> request
                .bucket(properties.bucket()).key(objectKey).contentType(contentType)).uploadId());
    }

    @Override
    public String signUploadPart(String objectKey, String uploadId, int partNumber, long size, Duration ttl) {
        return guarded("sign an upload", () -> presigner.presignUploadPart(presign -> presign
                .signatureDuration(ttl)
                .uploadPartRequest(part -> part.bucket(properties.bucket()).key(objectKey)
                        .uploadId(uploadId).partNumber(partNumber).contentLength(size))).url().toString());
    }

    @Override
    public List<StoredPart> uploadedParts(String objectKey, String uploadId) {
        return guarded("list uploaded parts", () -> client.listPartsPaginator(request -> request
                        .bucket(properties.bucket()).key(objectKey).uploadId(uploadId))
                .stream().flatMap(page -> page.parts().stream())
                .map(part -> new StoredPart(part.partNumber(), part.eTag(), part.size()))
                .sorted(java.util.Comparator.comparingInt(StoredPart::number))
                .toList());
    }

    @Override
    public void completeUpload(String objectKey, String uploadId, List<StoredPart> parts) {
        guarded("complete an upload", () -> client.completeMultipartUpload(request -> request
                .bucket(properties.bucket()).key(objectKey).uploadId(uploadId)
                .multipartUpload(upload -> upload.parts(parts.stream()
                        .map(part -> CompletedPart.builder().partNumber(part.number()).eTag(part.etag()).build())
                        .toList()))));
    }

    @Override
    public void abortUpload(String objectKey, String uploadId) {
        try {
            client.abortMultipartUpload(request -> request
                    .bucket(properties.bucket()).key(objectKey).uploadId(uploadId));
        } catch (NoSuchUploadException e) {
            log.debug("Upload already absent during abort");
        } catch (RuntimeException e) {
            throw new MediaProviderException("Storage could not abort an upload");
        }
    }

    @Override
    public Optional<String> createSignedSaveUrl(String objectKey, String filename, Duration ttl) {
        String safeName = filename.replaceAll("[^A-Za-z0-9._-]", "-");
        try {
            return Optional.of(presigner.presignGetObject(presign -> presign.signatureDuration(ttl)
                    .getObjectRequest(get -> get.bucket(properties.bucket()).key(objectKey)
                            .responseContentDisposition("attachment; filename=\"" + safeName + "\"")))
                    .url().toString());
        } catch (RuntimeException e) {
            log.warn("Could not sign a download URL for a class artifact");
            return Optional.empty();
        }
    }

    @Override
    public void allowBrowserOrigins(List<String> origins) {
        List<CORSRule> rules = new java.util.ArrayList<>();
        try {
            rules.addAll(client.getBucketCors(request -> request.bucket(properties.bucket())).corsRules());
        } catch (S3Exception e) {
            // Only "there are no rules yet" may be answered by writing some.
            if (e.statusCode() != 404) throw new MediaProviderException("Storage did not show its CORS rules");
        }
        if (rules.stream().anyMatch(rule -> rule.allowedOrigins().containsAll(origins)
                && rule.allowedMethods().containsAll(List.of("GET", "PUT")))) return;
        rules.add(CORSRule.builder().allowedOrigins(origins).allowedMethods("GET", "HEAD", "PUT")
                .allowedHeaders("*").exposeHeaders("ETag").maxAgeSeconds(3600).build());
        guarded("save CORS rules", () -> client.putBucketCors(request -> request.bucket(properties.bucket())
                .corsConfiguration(cors -> cors.corsRules(rules))));
    }

    /** The original exception can echo a signed URL, so only what was attempted is passed on. */
    private static <T> T guarded(String action, java.util.function.Supplier<T> call) {
        try {
            return call.get();
        } catch (RuntimeException e) {
            log.warn("Storage could not {}: {}", action, e.getClass().getSimpleName());
            throw new MediaProviderException("Storage could not " + action);
        }
    }
}
