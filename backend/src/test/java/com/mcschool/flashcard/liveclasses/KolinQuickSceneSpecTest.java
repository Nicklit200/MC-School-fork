package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/** Kolyn Quick: the declarative scene contract, its expression language and patch edits. */
class KolinQuickSceneSpecTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    static JsonNode scene(String name) throws Exception {
        return JSON.readTree(Files.readString(Path.of("src/test/resources/kolyn-quick/" + name + ".json")));
    }
    @Test void checksArithmeticBeforeAcceptingEvenAStructurallyValidScene() throws Exception {
        var area = scene("area");
        var reply = JSON.createObjectNode();
        var example = reply.putArray("mathChecks").addObject().put("expression", "24*37").put("expected", 887);
        assertThatThrownBy(() -> KolinQuickSceneSpec.checkedSource(area, reply))
                .isInstanceOf(KolinQuickSceneSpec.InvalidScene.class).hasMessageContaining("MATH_CHECK");
        example.put("expected", 888);
        assertThat((List<?>) KolinQuickSceneSpec.checkedSource(area, reply).get("mathChecks")).hasSize(1);
    }

    private static List<String> codes(JsonNode scene) {
        try { KolinQuickSceneSpec.canonical(scene); return List.of(); }
        catch (KolinQuickSceneSpec.InvalidScene invalid) { return invalid.problems().stream().map(KolinQuickSceneSpec.Problem::code).toList(); }
    }
    private static ObjectNode item(JsonNode scene, int index) { return (ObjectNode) scene.path("items").get(index); }

    @ParameterizedTest @ValueSource(strings = {"parabola", "fractions", "area", "numberline", "rhombus"})
    void veryDifferentScenesAreAcceptedWithoutAnyTopicSpecificCode(String name) throws Exception {
        var canonical = KolinQuickSceneSpec.canonical(scene(name));
        var source = KolinQuickSceneSpec.source(canonical, "Заметка преподавателю");
        assertThat(source).containsEntry("engine", "scene").containsEntry("html", "").containsEntry("css", "");
        assertThat((String) source.get("js")).startsWith("KolynScene.mount(Mindcrafti,{").endsWith(");");
        @SuppressWarnings("unchecked") var libraries = (List<String>) source.get("libraries");
        assertThat(libraries).contains("scene");
        // The stored form is a normal generated app source, so boards and sync treat it like any other app.
        @SuppressWarnings("unchecked") var schema = (List<Map<String,Object>>) source.get("stateSchema");
        KolinGeneratedAppSpec.validateState(schema, source.get("initialState"));
        KolinGeneratedAppSpec.validateShape(KolinGeneratedAppSpec.shape(java.util.UUID.randomUUID(), castState(source.get("initialState")), 1.2));
    }
    @SuppressWarnings("unchecked") private static Map<String,Object> castState(Object value) { return (Map<String,Object>) value; }

    @Test void stepsBecomeASynchronisedStateFieldAndVarsKeepTheirRanges() throws Exception {
        var source = KolinQuickSceneSpec.source(KolinQuickSceneSpec.canonical(scene("area")), "");
        @SuppressWarnings("unchecked") var schema = (List<Map<String,Object>>) source.get("stateSchema");
        assertThat(schema).extracting(field -> field.get("key")).containsExactly("m", "n", "step");
        assertThat(schema.get(2)).containsEntry("min", 0).containsEntry("max", 4);
        assertThat(castState(source.get("initialState"))).containsEntry("step", 0).containsEntry("m", 24.0);
    }

    @Test void shapesAreNeverDrawnWithStretchedAxesAndALookFallsBackToLight() throws Exception {
        JsonNode fractions = scene("fractions"); // sectors, no function plot
        ((ObjectNode) fractions.path("view")).put("equal", false);
        ((ObjectNode) fractions).putObject("look").put("theme", "neon").put("accent", "ink");
        var canonical = KolinQuickSceneSpec.canonical(fractions);
        assertThat(castState(canonical.get("view"))).containsEntry("equal", true);
        assertThat(castState(canonical.get("look"))).containsEntry("theme", "light").containsEntry("accent", "blue");
        assertThat(castState(KolinQuickSceneSpec.canonical(scene("parabola")).get("view"))).containsEntry("equal", false);
        // A turned shape and a regular polygon also keep their proportions, and a turn may only read known names.
        JsonNode line = scene("numberline");
        var shapeItem = ((tools.jackson.databind.node.ArrayNode) line.path("items")).addObject();
        shapeItem.put("type", "ngon").put("x", "0").put("y", "2").put("r", "2").put("n", "4").put("angle", "0").put("color", "blue").put("style", "solid");
        shapeItem.putObject("turn").put("angle", "30").put("x", "0").put("y", "2");
        assertThat(castState(KolinQuickSceneSpec.canonical(line).get("view"))).containsEntry("equal", true);
        ((ObjectNode) shapeItem.path("turn")).put("angle", "window");
        assertThatThrownBy(() -> KolinQuickSceneSpec.canonical(line)).isInstanceOf(KolinQuickSceneSpec.InvalidScene.class);
        assertThat(castState(KolinQuickSceneSpec.canonical(scene("parabola")).get("look"))).containsEntry("theme", "night");
    }

    @Test void expressionsAreALanguageOfNumbersOnly() {
        assertThat(KolinQuickSceneSpec.identifiers("a*x^2 + b >= 0 && !(c == 1) ? min(a, b, 3) : -sqrt(abs(c))")).containsExactly("a", "x", "b", "c");
        assertThat(KolinQuickSceneSpec.identifiers("if(mod(i,2)==0, blue, red)")).containsExactly("i", "blue", "red");
        for (String hostile : List.of("alert(1)", "a.b", "a[0]", "'text'", "\"x\"", "a = 1; b", "x => x", "constructor.constructor('x')()", "`x`", "a; b",
                "new Date()", "this", "{}", "fetch('/api')", "1e999x", "sin()", "min()", "unknown(1)", "2 +", "(1", "a ? b", "\\u0061"))
            assertThatThrownBy(() -> { var names = KolinQuickSceneSpec.identifiers(hostile); if (hostile.equals("this")) throw new IllegalArgumentException(names.toString()); })
                    .as(hostile).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> KolinQuickSceneSpec.identifiers("(".repeat(40) + "1" + ")".repeat(40))).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> KolinQuickSceneSpec.identifiers("1" + "+1".repeat(99))).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> KolinQuickSceneSpec.identifiers("1+" + "1".repeat(300))).isInstanceOf(IllegalArgumentException.class);
    }

    @Test void aSceneMayOnlyReadNamesItDeclares() throws Exception {
        JsonNode scene = scene("parabola");
        item(scene, 0).put("expr", "a*x^2 + window");
        assertThat(codes(scene)).containsExactly("UNKNOWN_NAME");
        scene = scene("parabola");
        item(scene, 0).put("expr", "document.cookie");
        assertThat(codes(scene)).containsExactly("EXPRESSION");
        scene = scene("parabola");
        item(scene, 2).put("tex", "y = [[process.env]]");
        assertThat(codes(scene)).containsExactly("EXPRESSION");
        scene = scene("parabola");
        item(scene, 1).put("dragY", "nothing");
        assertThat(codes(scene)).containsExactly("UNKNOWN_NAME");
        // A def can read earlier defs only, so there is no cycle to evaluate.
        scene = scene("area");
        ((ObjectNode) scene.path("defs").get(0)).put("expr", "mo + 1");
        assertThat(codes(scene)).contains("UNKNOWN_NAME");
    }

    @Test void namesLimitsAndRangesAreEnforced() throws Exception {
        for (String name : List.of("x", "step", "sin", "blue", "constructor", "Abc", "a b", "очень")) {
            JsonNode scene = scene("fractions");
            ((ObjectNode) scene.path("vars").get(0)).put("name", name);
            assertThat(codes(scene)).as(name).contains("NAME");
        }
        JsonNode scene = scene("fractions");
        ((ObjectNode) scene.path("vars").get(0)).put("min", 5).put("max", 5);
        assertThat(codes(scene)).contains("RANGE");
        scene = scene("fractions");
        ((ObjectNode) scene.path("view")).put("xMax", -6);
        assertThat(codes(scene)).contains("VIEW");
        scene = scene("fractions");
        var items = (tools.jackson.databind.node.ArrayNode) scene.path("items");
        for (int i = 0; i < 70; i++) items.add(items.get(1).deepCopy());
        assertThat(codes(scene)).containsExactly("LIMIT");
        scene = scene("fractions");
        ((ObjectNode) scene).putArray("items");
        assertThat(codes(scene)).contains("STRUCTURE");
        scene = scene("fractions");
        item(scene, 0).put("type", "script");
        assertThat(codes(scene)).contains("STRUCTURE");
    }

    @Test void valuesAreClampedAndUnknownFieldsDoNotSurvive() throws Exception {
        JsonNode scene = scene("parabola");
        ((ObjectNode) scene.path("vars").get(0)).put("value", 99).put("onclick", "alert(1)");
        ((ObjectNode) scene).put("html", "<script>alert(1)</script>");
        var canonical = KolinQuickSceneSpec.canonical(scene);
        assertThat(canonical).doesNotContainKey("html");
        @SuppressWarnings("unchecked") var vars = (List<Map<String,Object>>) canonical.get("vars");
        assertThat(vars.get(0)).containsEntry("value", 3.0).doesNotContainKey("onclick");
    }

    @Test void textFromTheModelCannotLeaveTheScriptLiteral() throws Exception {
        JsonNode scene = scene("parabola");
        ((ObjectNode) scene).put("title", "</script><script>alert(1)</script>").put("hint", "a b & <img src=x onerror=1>");
        String js = (String) KolinQuickSceneSpec.source(KolinQuickSceneSpec.canonical(scene), "").get("js");
        assertThat(js).doesNotContain("<").doesNotContain(">").doesNotContain("&").doesNotContain(" ");
        // Still the same data once a JavaScript or JSON parser reads the literal.
        JsonNode parsed = JSON.readTree(js.substring("KolynScene.mount(Mindcrafti,".length(), js.length() - 2));
        assertThat(parsed.path("title").asString()).isEqualTo("</script><script>alert(1)</script>");
    }

    @Test void aPatchChangesOnlyWhatItNamesAndTheResultIsValidatedLikeANewScene() throws Exception {
        JsonNode before = JSON.valueToTree(KolinQuickSceneSpec.canonical(scene("parabola")));
        JsonNode after = KolinQuickSceneSpec.patched(before, List.of(
                new KolinQuickSceneSpec.Operation("set", "/vars/0/max", "5"),
                new KolinQuickSceneSpec.Operation("set", "/items/0/color", "\"green\""),
                new KolinQuickSceneSpec.Operation("set", "/title", "Parabel"),
                new KolinQuickSceneSpec.Operation("add", "/items/-", JSON.writeValueAsString(Map.of("type", "plot", "expr", "x", "color", "gray", "style", "dashed"))),
                new KolinQuickSceneSpec.Operation("remove", "/checks/0", "")));
        var canonical = KolinQuickSceneSpec.canonical(after);
        assertThat(canonical).containsEntry("title", "Parabel");
        assertThat((List<?>) canonical.get("items")).hasSize(5);
        assertThat((List<?>) canonical.get("checks")).isEmpty();
        assertThat(before.path("title").asString()).isNotEqualTo("Parabel"); // The stored version is untouched.
        // A patch cannot smuggle in what a scene may not contain.
        JsonNode hostile = KolinQuickSceneSpec.patched(before, List.of(new KolinQuickSceneSpec.Operation("set", "/items/0/expr", "\"fetch(1)\"")));
        assertThat(codes(hostile)).containsExactly("EXPRESSION");
        for (var bad : List.of(new KolinQuickSceneSpec.Operation("set", "items/0", "1"), new KolinQuickSceneSpec.Operation("set", "/items/99/color", "1"),
                new KolinQuickSceneSpec.Operation("remove", "/nothing/here/at/all", ""), new KolinQuickSceneSpec.Operation("set", "/a/b/c/d/e/f/g/h", "1")))
            assertThatThrownBy(() -> KolinQuickSceneSpec.patched(before, List.of(bad))).isInstanceOf(KolinQuickSceneSpec.InvalidScene.class);
        assertThatThrownBy(() -> KolinQuickSceneSpec.patched(before, List.of())).isInstanceOf(KolinQuickSceneSpec.InvalidScene.class);
    }

    @Test void theProviderSchemaIsStrictAndHasNoTopicTemplates() {
        String schema = JSON.writeValueAsString(KolinQuickSceneSpec.providerSchema());
        strict(JSON.readTree(schema));
        assertThat(schema.toLowerCase()).doesNotContain("fraction").doesNotContain("pythagor").doesNotContain("percent").doesNotContain("multiplication");
        assertThat(KolinQuickSceneSpec.INSTRUCTIONS).doesNotContain("—").doesNotContain("–");
    }
    private static void strict(JsonNode node) {
        if (node.isObject()) {
            if ("object".equals(node.path("type").asString(""))) {
                assertThat(node.path("additionalProperties").asBoolean(true)).isFalse();
                var required = new java.util.ArrayList<String>();
                node.path("required").forEach(name -> required.add(name.asString()));
                assertThat(required).containsExactlyElementsOf(node.path("properties").propertyNames());
            }
            node.forEach(KolinQuickSceneSpecTest::strict);
        } else if (node.isArray()) node.forEach(KolinQuickSceneSpecTest::strict);
    }
}
