package com.mcschool.flashcard.drive;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.drive.dto.DriveItemResponse;
import com.mcschool.flashcard.drive.dto.DriveUploadResponse;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/drive")
@PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
public class GoogleDriveController {

    private final GoogleDriveService googleDriveService;
    private final GoogleDriveStructureService structure;
    private final DriveAccessGuard guard;

    public GoogleDriveController(GoogleDriveService googleDriveService, GoogleDriveStructureService structure, DriveAccessGuard guard) {
        this.googleDriveService = googleDriveService;
        this.structure = structure;
        this.guard = guard;
    }

    @GetMapping("/shared-drives")
    public List<DriveItemResponse> listSharedDrives(@AuthenticationPrincipal AuthenticatedUser caller) {
        List<DriveItemResponse> drives = googleDriveService.listSharedDrives();
        if (guard.unrestricted(caller)) return drives;
        String own = structure.existingTeacherRoot(caller.id()).map(GoogleDriveStructureService.TeacherRoot::driveId).orElse("");
        return drives.stream().filter(drive -> drive.id().equals(own)).toList();
    }

    /** A teacher starts at their own folder; the folders of others are neither listed nor reachable. */
    @GetMapping("/folders")
    public List<DriveItemResponse> listFolders(@AuthenticationPrincipal AuthenticatedUser caller,
                                               @RequestParam String driveId,
                                               @RequestParam(required = false) String parentId) {
        if (!guard.unrestricted(caller)) {
            if (isTop(driveId, parentId)) return guard.topFolders(caller.id(), driveId);
            guard.require(caller, parentId);
        }
        return googleDriveService.listFolders(driveId, parentId);
    }

    @GetMapping("/pdf-files")
    public List<DriveItemResponse> listPdfFiles(@AuthenticationPrincipal AuthenticatedUser caller,
                                                @RequestParam String driveId,
                                                @RequestParam(required = false) String parentId) {
        if (!guard.unrestricted(caller)) {
            if (isTop(driveId, parentId)) return List.of();
            guard.require(caller, parentId);
        }
        return googleDriveService.listPdfFiles(driveId, parentId);
    }

    @GetMapping("/download")
    public ResponseEntity<byte[]> download(@AuthenticationPrincipal AuthenticatedUser caller,
                                           @RequestParam String fileId,
                                           @RequestParam String fileName) {
        guard.require(caller, fileId);
        byte[] bytes = googleDriveService.downloadFile(fileId);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(fileName).build().toString())
                .body(bytes);
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public DriveUploadResponse upload(@AuthenticationPrincipal AuthenticatedUser caller,
                                      @RequestParam String folderId,
                                      @RequestParam("file") MultipartFile file) {
        guard.require(caller, folderId);
        return googleDriveService.upload(folderId, file);
    }

    private static boolean isTop(String driveId, String parentId) {
        return parentId == null || parentId.isBlank() || parentId.equals(driveId);
    }
}
