package com.mcschool.flashcard.racer;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.product.ProductProperties;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Base64;
import java.util.zip.GZIPInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class PrivateGameController {
    private final ProductProperties product;
    private final String bundle;

    // A gzipped, base64-encoded AppSource JSON, configured only on the school backend.
    // Keep the owner's unpublished game out of the public repository and static assets.
    public PrivateGameController(ProductProperties product, @Value("${OWNER_MANDAT_GZIP_B64:}") String bundle) {
        this.product = product;
        this.bundle = bundle;
    }

    @GetMapping(value = "/api/v1/racer/mandat", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<byte[]> game(@AuthenticationPrincipal AuthenticatedUser user) {
        RacerController.authorize(user);
        if (product.stundo() || bundle.isBlank()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        try (var gzip = new GZIPInputStream(new ByteArrayInputStream(Base64.getDecoder().decode(bundle)))) {
            byte[] data = gzip.readNBytes(262145);
            if (data.length > 262144) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
            return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                    .contentType(MediaType.APPLICATION_JSON).body(data);
        } catch (IOException | IllegalArgumentException invalid) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
    }
}
