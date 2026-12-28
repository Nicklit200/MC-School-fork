package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.*;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.users.Role;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Static contract of a generated app: structure, limits, state schema and the board payload. */
class KolinGeneratedAppSpecTest {
    private static final ObjectMapper JSON = new ObjectMapper();

    static Map<String,Object> app() {
        var app = new LinkedHashMap<String,Object>();
        app.put("title", "Площадь круга"); app.put("goal", "Понять, почему S = πr²");
        app.put("description", "Круг режется на секторы"); app.put("studentInstructions", "Двигай ползунок");
        app.put("teacherNote", ""); app.put("language", "ru");
        app.put("html", "<div><svg id=\"v\" xmlns=\"http://www.w3.org/2000/svg\"></svg><input id=\"n\" type=\"range\"></div>");
        app.put("css", "svg{width:100%}");
        app.put("js", "const NS='http://www.w3.org/2000/svg';Mindcrafti.state.subscribe(s=>{});");
        app.put("libraries", List.of("katex"));
        app.put("initialState", "{\"n\":8,\"open\":false,\"label\":\"a\",\"picked\":[1,2]}");
        app.put("stateSchema", List.of(Map.of("key","n","type","number","min",4,"max",64), Map.of("key","open","type","boolean"),
                Map.of("key","label","type","string","maxLength",20), Map.of("key","picked","type","json")));
        app.put("aspectRatio", 1.4); app.put("requiredSelectors", List.of("#n", "svg"));
        app.put("mathChecks", List.of(Map.of("expression", "24*37", "expected", 888)));
        return app;
    }
    static JsonNode reply(Map<String,Object> app) { return JSON.valueToTree(Map.of("app", app)); }
    private static List<String> codes(Map<String,Object> app) {
        try { KolinGeneratedAppSpec.canonical(reply(app)); return List.of(); }
        catch (KolinGeneratedAppSpec.InvalidSource invalid) { return invalid.problems().stream().map(KolinGeneratedAppSpec.Problem::code).toList(); }
    }
    private static Map<String,Object> with(String key, Object value) { var app = app(); app.put(key, value); return app; }

    @Test void acceptsAnArbitraryAppAndStoresACanonicalSource() {
        var source = KolinGeneratedAppSpec.canonical(reply(app()));
        assertThat(source).containsEntry("runtime", "1").containsEntry("language", "ru").containsEntry("aspectRatio", 1.4);
        assertThat(source.get("libraries")).isEqualTo(List.of("katex"));
        assertThat(source.get("initialState")).isEqualTo(Map.of("n", 8, "open", false, "label", "a", "picked", List.of(1, 2)));
        assertThat(source.get("instructions")).isEqualTo("Двигай ползунок");
        assertThat(KolinGeneratedAppSpec.schemaOf(source)).hasSize(4);
    }

    @Test void theProviderSchemaAndPromptDescribeTheSameContract() {
        @SuppressWarnings("unchecked") var properties = (Map<String,Object>) ((Map<String,Object>) ((Map<String,Object>)
                KolinGeneratedAppSpec.providerSchema().get("properties")).get("app")).get("properties");
        assertThat(properties.keySet()).containsAll(app().keySet());
        assertThat(KolinGeneratedAppSpec.INSTRUCTIONS).contains("Mindcrafti.state", "previousApp", "validationFailure")
                .doesNotContain("—").doesNotContain("–");
    }

    @Test void rejectsStructureLibrariesSizeAndWrongMathematics() {
        assertThat(codes(with("libraries", List.of("jquery")))).containsExactly("LIBRARY_NOT_ALLOWED");
        assertThat(codes(with("language", "fr"))).containsExactly("STRUCTURE");
        assertThat(codes(with("js", ""))).contains("STRUCTURE");
        assertThat(codes(with("js", "x".repeat(KolinGeneratedAppSpec.MAX_JS + 1)))).contains("STRUCTURE");
        assertThat(codes(with("mathChecks", List.of(Map.of("expression", "24*37", "expected", 878))))).containsExactly("MATH_CHECK");
        assertThat(codes(with("initialState", "{\"n\":8}"))).containsExactly("INITIAL_STATE");
        assertThat(codes(with("initialState", "{\"n\":999,\"open\":false,\"label\":\"a\",\"picked\":[]}"))).containsExactly("INITIAL_STATE");
        assertThat(codes(with("stateSchema", List.of(Map.of("key","__proto__","type","number"))))).contains("STATE_SCHEMA");
        assertThatThrownBy(() -> KolinGeneratedAppSpec.canonical(JSON.valueToTree(Map.of("text", "no app"))))
                .isInstanceOf(KolinGeneratedAppSpec.InvalidSource.class);
    }

    /** An extra layer only: isolation is enforced by the sandbox, these checks just trigger an early repair. */
    @Test void flagsObviouslyForbiddenConstructsButNotSvgNamespaces() {
        assertThat(codes(with("html", "<div></div><script>1</script>"))).contains("HTML_FORBIDDEN_TAG");
        assertThat(codes(with("html", "<img src=\"https://example.com/a.png\">"))).contains("EXTERNAL_URL");
        assertThat(codes(with("css", "@import url(x.css);"))).contains("CSS_IMPORT");
        assertThat(codes(with("js", "fetch('/api/v1/auth/me')"))).contains("JS_NETWORK");
        assertThat(codes(with("js", "const t = localStorage.getItem('accessToken')"))).contains("JS_STORAGE");
        assertThat(codes(with("js", "eval('1')"))).contains("JS_DYNAMIC_CODE");
        assertThat(codes(with("js", "parent.postMessage({}, '*')"))).contains("JS_WINDOW_ESCAPE");
        assertThat(codes(with("js", "navigator.mediaDevices.getUserMedia({video:true})"))).contains("JS_DEVICE");
        assertThat(codes(app())).isEmpty();
    }

    @Test void stateMustMatchTheDeclaredSchemaExactly() {
        var schema = KolinGeneratedAppSpec.schemaOf(KolinGeneratedAppSpec.canonical(reply(app())));
        var good = new LinkedHashMap<String,Object>(Map.of("n", 12.5, "open", true, "label", "b", "picked", List.of()));
        assertThatCode(() -> KolinGeneratedAppSpec.validateState(schema, good)).doesNotThrowAnyException();
        for (var bad : List.<Map<String,Object>>of(
                Map.of("n", 3, "open", true, "label", "b", "picked", List.of()),                     // below min
                Map.of("n", "12", "open", true, "label", "b", "picked", List.of()),                  // wrong type
                Map.of("n", 12, "open", true, "label", "x".repeat(21), "picked", List.of()),         // too long
                Map.of("n", 12, "open", true, "label", "b"),                                        // missing key
                Map.of("n", 12, "open", true, "label", "b", "picked", List.of(), "html", "<b>"),     // extra key
                Map.of("n", 12, "open", true, "label", "b", "picked", "y".repeat(501))))             // oversized value
            assertThatThrownBy(() -> KolinGeneratedAppSpec.validateState(schema, bad)).isInstanceOf(ConflictException.class);
        var huge = new java.util.ArrayList<Object>(); for (int i = 0; i < 700; i++) huge.add(i);
        assertThatThrownBy(() -> KolinGeneratedAppSpec.validateState(schema, Map.of("n", 12, "open", true, "label", "b", "picked", huge)))
                .isInstanceOf(ConflictException.class);
    }

    @Test void boardPayloadCarriesOnlyAVersionReferenceAndState() {
        UUID id = UUID.randomUUID();
        var shape = KolinGeneratedAppSpec.shape(id, Map.of("n", 8), 1.4);
        assertThatCode(() -> KolinGeneratedAppSpec.validateShape(shape)).doesNotThrowAnyException();
        assertThat(JSON.writeValueAsString(shape)).doesNotContain("html").doesNotContain("js\"").hasSizeLessThan(400);
        assertThat(KolinGeneratedAppSpec.versionId(shape)).isEqualTo(id);
        var withSource = new LinkedHashMap<>(shape); withSource.put("js", "alert(1)");
        assertThatThrownBy(() -> KolinGeneratedAppSpec.validateShape(withSource)).isInstanceOf(ConflictException.class);
        var smuggled = new LinkedHashMap<>(shape); smuggled.put("app", Map.of("versionId", id.toString(), "state", Map.of(), "js", "x"));
        assertThatThrownBy(() -> KolinGeneratedAppSpec.validateShape(smuggled)).isInstanceOf(ConflictException.class);
        var outside = new LinkedHashMap<>(shape); outside.put("x", 0.5);
        assertThatThrownBy(() -> KolinGeneratedAppSpec.validateShape(outside)).isInstanceOf(ConflictException.class);
        assertThat(KolinGeneratedAppSpec.sameFrame(shape, new LinkedHashMap<>(shape))).isTrue();
        var moved = new LinkedHashMap<>(shape); moved.put("y", 0.1);
        assertThat(KolinGeneratedAppSpec.sameFrame(shape, moved)).isFalse();
    }

    @Test void theFeatureIsOffForEveryoneExceptTheConfiguredAccounts() {
        var service = new KolinGeneratedAppService(null, null, null, null, null, null, JSON, new org.springframework.jdbc.support.JdbcTransactionManager());
        UUID owner = UUID.fromString("14e3c7c1-1fc8-41bd-858a-6c20efdd957a"), other = UUID.randomUUID();
        var ownerUser = new AuthenticatedUser(owner, null, Role.TEACHER);
        var otherUser = new AuthenticatedUser(other, null, Role.TEACHER);
        ReflectionTestUtils.setField(service, "enabledTeachers", owner.toString());
        assertThat(service.enabledFor(ownerUser)).isTrue();
        assertThat(service.enabledFor(otherUser)).isFalse();
        var matvei = new AuthenticatedUser(com.mcschool.flashcard.common.FullVersionTeachers.MATVEI, null, Role.TEACHER);
        assertThat(service.enabledFor(matvei)).isTrue();
        assertThat(service.enabledFor(new AuthenticatedUser(owner, null, Role.STUDENT))).isFalse();
        assertThat(service.enabledFor(null)).isFalse();
        for (String off : List.of("", "off", "  "))
            { ReflectionTestUtils.setField(service, "enabledTeachers", off); assertThat(service.enabledFor(ownerUser)).isFalse(); assertThat(service.enabledFor(matvei)).isFalse(); }
        ReflectionTestUtils.setField(service, "enabledTeachers", owner + ", " + other);
        assertThat(service.enabledFor(otherUser)).isTrue();
        ReflectionTestUtils.setField(service, "enabledTeachers", "*");
        assertThat(service.enabledFor(otherUser)).isTrue();
    }

    @Test void interactiveRequestsReachIntentRoutingInRussianAndGerman() {
        assertThat(KolinGeneratedAppService.mentionsInteractive("Создай интерактивную анимацию про площадь круга")).isTrue();
        assertThat(KolinGeneratedAppService.mentionsInteractive("Erstelle ein Spiel zum Zuordnen")).isTrue();
        assertThat(KolinGeneratedAppService.mentionsInteractive("Объясни дроби простыми словами")).isFalse();
    }

    @Test void annotationPayloadValidatorKnowsTheAppKind() {
        var shape = KolinGeneratedAppSpec.shape(UUID.randomUUID(), Map.of("n", 8), 1.4);
        var validator = new AnnotationPayloadValidator(JSON);
        assertThatCode(() -> validator.validate(AnnotationOperationType.ADD, JSON.writeValueAsString(shape))).doesNotThrowAnyException();
        var update = new LinkedHashMap<>(shape); // an UPDATE must name its target and the revision it builds on
        assertThatThrownBy(() -> validator.validate(AnnotationOperationType.UPDATE, JSON.writeValueAsString(update))).isInstanceOf(RuntimeException.class);
    }

    @Test void thePromptAsksForRealFormulasFreeRotationAndNoUnaskedQuestions() {
        assertThat(KolinGeneratedAppSpec.INSTRUCTIONS).contains("app.space", "app.math", "\\frac", "S_{\\text{осн}}", "октаэдр", "преподаватель спросит ученика сам")
                .doesNotContain("Предложи предсказать", "Добавь 1-3 задания", "\u2014", "\u2013");
        for (String yes : java.util.List.of("Сделай 3D ромб как в Симс", "покажи объёмный ромб", "трёхмерная пирамида", "ромб в 3д", "сделай три д ромб", "ромб как в Симс", "сделай его объемным", "покажи в объёме", "3-х мерный ромб", "Zeig es dreidimensional"))
            assertThat(KolinGeneratedAppService.asksForSolid(yes)).as(yes).isTrue();
        for (String no : java.util.List.of("Сделай ромб", "Покажи 3 дроби", "Объясни объём пирамиды"))
            assertThat(KolinGeneratedAppService.asksForSolid(no)).as(no).isFalse();
    }

    @Test void computationalGraphicsNeedCodeWhileOrdinaryGraphsStayQuick() {
        for (String request : List.of("Построй множество Мандельброта", "Создай фрактал", "Zeig die Mandelbrotmenge",
                "Show a Julia set", "Покажи численное интегрирование"))
            assertThat(KolinGeneratedAppService.needsSimulation(request)).as(request).isTrue();
        assertThat(KolinTaskService.asksForInteractive("Нарисуй фрактал")).isTrue();
        assertThat(KolinTaskService.asksForInteractive("Создай PDF про фракталы")).isFalse();
        assertThat(KolinGeneratedAppService.needsSimulation("Построй график параболы")).isFalse();
    }
}
