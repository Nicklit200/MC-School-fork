package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.GlobalExceptionHandler;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.lessons.PostLessonHomeworkContentService;
import com.mcschool.flashcard.users.Role;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.context.annotation.*;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class KolinVoiceControllerTest {
    @Configuration @EnableMethodSecurity static class Security {}
    private AnnotationConfigApplicationContext context;
    private OnlineClassAccessService access;
    private PostLessonHomeworkContentService speech;
    private KolinVoiceController controller;
    private MockMvc mvc;
    private final UUID classId = UUID.randomUUID(), teacherId = UUID.randomUUID();
    private String url() { return "/api/v1/online-classes/" + classId + "/kolin/transcribe"; }
    private MockMultipartFile audio(byte[] bytes) {
        return new MockMultipartFile("audio", "instruction.webm", "audio/webm", bytes);
    }

    @BeforeEach void setup() {
        context = new AnnotationConfigApplicationContext();
        access = mock(OnlineClassAccessService.class);
        speech = mock(PostLessonHomeworkContentService.class);
        context.register(Security.class, KolinVoiceController.class);
        context.getBeanFactory().registerSingleton("access", access);
        context.getBeanFactory().registerSingleton("speech", speech);
        context.refresh();
        controller = context.getBean(KolinVoiceController.class);
        mvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver()).build();
    }
    @AfterEach void cleanup() {
        SecurityContextHolder.clearContext();
        context.close();
    }
    private AuthenticatedUser authenticate(Role role) {
        var caller = new AuthenticatedUser(teacherId, null, role);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                caller, "unused", List.of(new SimpleGrantedAuthority("ROLE_" + role.name()))));
        return caller;
    }

    @Test void ownerGetsPrivateTextAndNoCache() throws Exception {
        var teacher = authenticate(Role.TEACHER);
        when(speech.transcribe(any())).thenReturn("Fünf Aufgaben");
        mvc.perform(multipart(url()).file(audio(new byte[]{1,2,3})))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.text").value("Fünf Aufgaben"));
        var order = inOrder(access, speech);
        order.verify(access).requireHost(teacher, classId);
        order.verify(speech).transcribe(any());
    }

    @Test void nonOwnerNeverReachesRecognition() throws Exception {
        var teacher = authenticate(Role.TEACHER);
        when(access.requireHost(teacher, classId)).thenThrow(new ResourceNotFoundException("Online class not found"));
        mvc.perform(multipart(url()).file(audio(new byte[]{1}))).andExpect(status().isNotFound());
        verifyNoInteractions(speech);
    }

    @Test void studentsAndAdminsCannotInvokePrivateVoice() {
        for (var role : List.of(Role.STUDENT, Role.ADMIN)) {
            var caller = authenticate(role);
            assertThatThrownBy(() -> controller.transcribe(caller, classId, audio(new byte[]{1})))
                    .isInstanceOf(AccessDeniedException.class);
        }
        verifyNoInteractions(access, speech);
    }

    @Test void rejectsEmptyAndOversizedRecordingsBeforeProvider() throws Exception {
        authenticate(Role.TEACHER);
        mvc.perform(multipart(url()).file(audio(new byte[0]))).andExpect(status().isBadRequest());
        mvc.perform(multipart(url()).file(audio(new byte[5_000_001]))).andExpect(status().is(413));
        verifyNoInteractions(speech);
    }
}
