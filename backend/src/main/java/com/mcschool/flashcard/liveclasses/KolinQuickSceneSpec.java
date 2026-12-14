package com.mcschool.flashcard.liveclasses;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Kolyn Quick: a declarative interactive scene. The model describes variables, shapes, controls,
 * steps and checks as data; the scene engine of the sandboxed runtime draws it. No model-written
 * code exists in this format. Expressions are a small arithmetic language checked here by a parser
 * and interpreted in the browser without eval.
 *
 * <p>There are no topic templates: the primitives are generic and the model composes them.
 */
public final class KolinQuickSceneSpec {
    private KolinQuickSceneSpec() {}

    public static final int MAX_VARS = 12, MAX_DEFS = 24, MAX_ITEMS = 60, MAX_BUTTONS = 6, MAX_STEPS = 10, MAX_CHECKS = 4;
    public static final int MAX_EXPRESSION = 200, MAX_NODES = 120, MAX_DEPTH = 24, MAX_REPEAT = 400, MAX_SCENE_CHARS = 40_000, MAX_PATCH_OPS = 24;
    private static final ObjectMapper JSON = new ObjectMapper();
    /** Stage looks the engine knows. A scene stored before looks existed has none and is drawn as "light". */
    public static final List<String> THEMES = List.of("light", "paper", "sky", "night", "chalk");
    public static final List<String> COLORS = List.of("blue", "orange", "green", "purple", "yellow", "red", "teal", "pink", "gray", "ink");
    /** name -> {minimum arguments, maximum arguments}. Must match kolyn-scene.js. */
    private static final Map<String,int[]> FUNCTIONS = functions();
    private static final Set<String> BUILTINS = Set.of("pi", "e", "i", "j", "t", "x", "step");
    private static final Set<String> FORBIDDEN_NAMES = Set.of("constructor", "prototype", "toString", "valueOf", "hasOwnProperty", "none");
    private static final Pattern NAME = Pattern.compile("^[a-z][A-Za-z0-9_]{0,15}$");
    private static final Pattern INTERPOLATION = Pattern.compile("\\[\\[([^\\]|]{1,200})(?:\\|(\\d))?\\]\\]");
    private static final List<String> TYPES = List.of("point", "line", "rect", "circle", "sector", "polygon", "ngon", "area", "plot", "curve", "numberline", "text", "formula");

    private static Map<String,int[]> functions() {
        var map = new LinkedHashMap<String,int[]>();
        for (String name : List.of("sin", "cos", "tan", "asin", "acos", "atan", "sind", "cosd", "tand", "sqrt", "cbrt", "abs", "ln", "log", "exp", "floor", "ceil", "sign"))
            map.put(name, new int[] {1, 1});
        for (String name : List.of("atan2", "mod", "pow", "gcd", "lcm", "hypot")) map.put(name, new int[] {2, 2});
        map.put("round", new int[] {1, 2}); map.put("min", new int[] {1, 8}); map.put("max", new int[] {1, 8});
        map.put("clamp", new int[] {3, 3}); map.put("if", new int[] {3, 3});
        return Map.copyOf(map);
    }

    /* ---------- provider schema ---------- */
    private static Map<String,Object> text(int max) { return Map.of("type","string","maxLength",max); }
    private static Map<String,Object> expression() { return text(MAX_EXPRESSION); }
    private static Map<String,Object> optional(Object schema) { return Map.of("anyOf", List.of(schema, Map.of("type","null"))); }
    private static Map<String,Object> choice(String... values) { return Map.of("type","string","enum",List.of(values)); }
    private static Map<String,Object> number() { return Map.of("type","number"); }
    private static Map<String,Object> bool() { return Map.of("type","boolean"); }
    private static Map<String,Object> list(Object items, int max) { return Map.of("type","array","items",items,"maxItems",max); }
    private static Map<String,Object> object(Object... entries) {
        var fields = new LinkedHashMap<String,Object>();
        for (int i = 0; i < entries.length; i += 2) fields.put((String) entries[i], entries[i + 1]);
        return Map.of("type","object","properties",fields,"required",List.copyOf(fields.keySet()),"additionalProperties",false);
    }
    /** Every item shares the look and the optional visibility/repetition; the rest depends on its type. */
    private static Map<String,Object> item(String type, Object... own) {
        var entries = new ArrayList<Object>(List.of("type", choice(type)));
        entries.addAll(List.of(own));
        entries.addAll(List.of("color", expression(), "fill", optional(expression()), "opacity", optional(expression()),
                "style", choice("solid", "dashed", "thin", "bold"), "show", optional(expression()),
                "repeat", optional(object("n", expression(), "m", optional(expression()))),
                "turn", optional(object("angle", expression(), "x", expression(), "y", expression()))));
        return object(entries.toArray());
    }

    public static Map<String,Object> sceneSchema() {
        var e = expression();
        var size = choice("s", "m", "l");
        var anchor = choice("start", "middle", "end");
        var items = List.of(
                item("point", "x", e, "y", e, "label", optional(text(60)), "dragX", optional(text(16)), "dragY", optional(text(16))),
                item("line", "x1", e, "y1", e, "x2", e, "y2", e, "arrow", choice("none", "end", "both")),
                item("rect", "x", e, "y", e, "w", e, "h", e),
                item("circle", "x", e, "y", e, "r", e),
                item("sector", "x", e, "y", e, "r", e, "from", e, "to", e),
                item("polygon", "points", list(object("x", e, "y", e), 40)),
                item("ngon", "x", e, "y", e, "r", e, "n", e, "angle", e),
                item("area", "expr", e, "base", e, "from", e, "to", e),
                item("plot", "expr", e),
                item("curve", "x", e, "y", e, "from", e, "to", e),
                item("numberline", "y", e, "from", e, "to", e, "step", e),
                item("text", "x", e, "y", e, "text", text(200), "size", size, "anchor", anchor),
                item("formula", "x", e, "y", e, "tex", text(300), "size", size, "anchor", anchor));
        return object(
                "title", text(80), "language", choice("ru", "de", "en"), "goal", text(300), "hint", text(200),
                "look", object("theme", choice(THEMES.toArray(String[]::new)), "accent", choice("blue", "orange", "green", "purple", "yellow", "red", "teal", "pink")),
                "view", object("xMin", number(), "xMax", number(), "yMin", number(), "yMax", number(), "equal", bool(), "axes", bool(), "grid", bool()),
                "vars", list(object("name", text(16), "label", text(40), "value", number(), "min", number(), "max", number(), "step", number(),
                        "control", choice("slider", "stepper", "input", "toggle", "choice", "hidden"),
                        "options", list(object("label", text(24), "value", number()), 8), "animate", optional(number())), MAX_VARS),
                "defs", list(object("name", text(16), "expr", e), MAX_DEFS),
                "items", list(Map.of("anyOf", items), MAX_ITEMS),
                "buttons", list(object("label", text(32), "show", optional(e), "set", list(object("var", text(16), "expr", e), 6)), MAX_BUTTONS),
                "steps", list(text(200), MAX_STEPS),
                "checks", list(object("question", text(160), "answer", e, "tolerance", number()), MAX_CHECKS));
    }

    /** One structured answer both routes the request and, for a simple scene, already contains it. */
    public static Map<String,Object> providerSchema() {
        return object(
                "mode", choice("scene", "patch", "studio", "advanced", "other"),
                "plan", KolinGeneratedAppSpec.teachingPlan(), "brief", text(1500),
                "mathChecks", list(object("expression", text(160), "expected", number()), 4),
                "scene", optional(sceneSchema()),
                "patch", list(object("op", choice("set", "add", "remove"), "path", text(120), "value", text(4000)), MAX_PATCH_OPS));
    }

    /** Numeric reference cases use the same bounded interpreter as code apps. */
    static Map<String,Object> checkedSource(JsonNode scene, JsonNode reply) {
        var problems = new ArrayList<KolinGeneratedAppSpec.Problem>();
        var checks = KolinGeneratedAppSpec.checkExamples(reply.path("mathChecks"), problems);
        if (!problems.isEmpty()) throw new InvalidScene(problems.stream()
                .map(problem -> new Problem(problem.code(), problem.detail())).toList());
        var result = source(canonical(scene), reply.path("brief").asString(""));
        result.put("mathChecks", checks);
        return result;
    }

    public static final String INSTRUCTIONS = """
            Ты Kolyn, AI-помощник преподавателя Mindcrafti. Преподаватель на уроке просит интерактивное наглядное
            объяснение. Верни JSON {mode, plan, brief, mathChecks, scene, patch} строго по схеме.
            """ + KolinGeneratedAppSpec.PLAN + """

            mathChecks: для scene и patch укажи до четырёх проверок по конкретным числам рисунка,
            например {"expression":"24*37","expected":888}. Проверь исходный пример и край диапазона.
            Здесь только числа, + - * / ^, скобки, sqrt, abs, sin, cos, tan (радианы), ln, exp, pi.
            Для остальных режимов и тем без вычислений верни пустой массив.

            РЕЖИМЫ
            - scene: объяснение можно собрать из примитивов сцены ниже. Это режим по умолчанию: дроби, графики,
              проценты, уравнения, числовые прямые, фигуры, площади, закономерности, пошаговые объяснения, простые
              анимации. Заполни scene, patch=[], brief: одна фраза преподавателю, что показывает сцена.
            - patch: в контексте есть previousScene и преподаватель просит небольшое изменение (число, цвет, размер,
              подпись, язык, скорость, убрать ответ, добавить ещё один график или объект). Верни только операции
              patch, scene=null. Если изменений много или меняется вся идея, верни scene целиком.
            - studio: нужна своя программа: игра, перетаскивание и сопоставление объектов, сортировка, многоэтапное
              задание со своей логикой, нестандартная анимация. scene=null, patch=[].
            - advanced: трёхмерные тела и сечения, вращение 3D, WebGL, физическая симуляция с интегрированием по
              времени, развёртки объёмных тел, фракталы, численное моделирование и попиксельный расчёт. scene=null, patch=[]. Слова «3D», «объёмный», «трёхмерный»,
              «в пространстве», названия тел (пирамида, призма, куб, конус, цилиндр, шар, октаэдр) всегда значат
              advanced: сцена плоская и объёмное тело показать не может. «Объёмный ромб», «3D-ромб», «кристалл как
              в Sims» это октаэдр (две пирамиды основаниями друг к другу), а не плоский ромб: напиши это в brief.
            - other: сообщение не является просьбой создать или изменить интерактив (вопрос, PDF, задания, разговор).
              scene=null, patch=[], brief пустой.
            Для studio и advanced поле brief: самодостаточное техническое задание разработчику приложения (тема, возраст
            или класс, язык, что показать, чем управляет ученик, как проверить понимание). Без имён и персональных данных.
            Не выбирай studio, если сцену можно честно собрать из примитивов: scene готова в разы быстрее.

            СЦЕНА
            Сцена это данные. Движок сам рисует, считает и оформляет: не описывай стили, шрифты и вёрстку.
            - look: внешний вид сцены. Выбирай его под тему и настроение, не ставь одно и то же каждый раз.
              theme: light (чистый белый лист: арифметика, дроби, площади), paper (тёплая тетрадь в точку: построения,
              пошаговые решения), sky (мягкий цветной фон: проценты, задачи из жизни, младшие классы),
              night (тёмный фон со светящимися линиями: графики функций, движение, тригонометрия),
              chalk (школьная доска с мелом: геометрия, доказательства, формулы).
              accent: главный цвет кнопок и ползунков (blue, orange, green, purple, yellow, red, teal, pink):
              бери цвет главного объекта сцены. Если преподаватель просит другой стиль или фон, меняй look.
            - view: окно мировых координат (ось y вверх). equal=true сохраняет пропорции (геометрия, круги),
              equal=false растягивает оси (графики). axes и grid включают оси и сетку с подписями.
              Оставляй поля: объекты и подписи не должны касаться края окна.
              Фигуры (многоугольники, круги, секторы) всегда с equal=true, иначе они искажаются. Для чистой геометрии
              не включай axes и grid, если о координатах не просили: оси мешают смотреть на фигуру.
              Координаты вершин считай точно по свойствам фигуры: у ромба все четыре стороны равны (вершины
              (±p, 0) и (0, ±q) или сторона s и угол), у квадрата равны стороны и углы прямые, правильный n-угольник
              строится через cosd и sind с шагом 360/n. Перед ответом проверь длины сторон по координатам.
            - Сначала покажи осмысленный пример. В hint кратко скажи, что изменить и что заметить.
              Подпиши величины и единицы, различай данные и вспомогательные линии цветом и толщиной.
              Оставь место для подписей у краёв. Меняющиеся значения выводи через подстановки.
            - vars: переменные состояния (их видят и преподаватель, и ученик). control: slider, stepper (кнопки − +),
              input (поле числа), toggle (0 или 1), choice (варианты из options), hidden (без элемента управления:
              для перетаскиваемых точек и кнопок). animate: число секунд, если у ползунка нужна кнопка «Пуск», иначе null.
              Имена: латиница с маленькой буквы, до 16 символов. Нельзя: x, t, i, j, e, pi, step, имена функций и цветов.
              Обычно 1-4 видимых элемента управления.
            - Движение и физика: заведи var времени t (slider с animate, min 0) и задавай положения формулами от t
              (падение: y = h - g*t^2/2; бросок, равномерное движение, колебание через sind/cosd). Предметы рисуй
              простыми фигурами (яблоко это круг, машина это прямоугольник), силы и скорости стрелками
              (line с arrow=end) с подписями. Так собирается любая просьба: из фигур, стрелок, подписей и формул.
            - defs: вычисляемые значения по порядку (каждое может использовать vars и предыдущие defs).
            - items: что нарисовано, в порядке слоёв. Все числовые поля это ВЫРАЖЕНИЯ-строки.
              point (x,y; dragX и dragY: имена vars, которые меняет перетаскивание, или null; label),
              line (x1,y1,x2,y2, arrow), rect (x,y левый нижний угол; w,h), circle (x,y,r),
              sector (x,y,r, from,to в градусах против часовой стрелки), polygon (points),
              ngon (x,y центр, r радиус до вершины, n число сторон, angle направление первой вершины в градусах:
              правильный многоугольник, стороны равны по построению; квадрат это n=4, angle=45; ромб с равными
              диагоналями это n=4, angle=0),
              area (expr и base: функции от x, from, to: закрашенная область между графиком expr и линией base,
              обычно base="0"; так показывают площадь под графиком и интеграл),
              plot (expr: функция от x), curve (x и y как функции параметра t от from до to),
              numberline (y, from, to, step: числовая прямая с делениями и подписями),
              text (text с подстановками), formula (tex: LaTeX с подстановками, рисуется KaTeX).
              У rect точка (x, y) это всегда левый НИЖНИЙ угол, ось y направлена вверх, h откладывается вверх.
              Столбик от оси до графика f в точке c: y="0", h="f(c)" (не y="f(c)"). Столбики под графиком должны
              стоять на оси и доходить до графика, а не висеть над ним.
              Подписи и формулы не накладывай друг на друга и на фигуры: разноси их по y минимум на высоту строки.
              Общие поля: color и fill: выражение с именем цвета (blue, orange, green, purple, yellow, red, teal, pink,
              gray, ink), можно условное: "a>0 ? green : red". fill=null означает без заливки. opacity: 0..1 или null.
              style: solid, dashed, thin, bold. show: условие видимости или null.
              turn: {angle, x, y} поворачивает объект на angle градусов вокруг точки (x, y) или null. Если фигуру
              просят вращать, заведи var угла (slider от 0 до 360, можно animate) и поставь его в turn.angle:
              длины сторон при этом не меняются. Вершины перетаскиваемых точек той же фигуры поворачивай тем же turn.
              repeat: {n, m} повторяет объект n раз (и m раз по второму индексу, m может быть null); внутри доступны
              индексы i (0..n-1) и j (0..m-1). Так рисуются ряды, сетки клеток, секторы, деления.
            - Подстановки в text, tex, label и steps: [[выражение]] или [[выражение|знаков]], например
              "Площадь: [[a*b]]" или "y = [[a|1]]x + [[b|1]]". В tex пиши LaTeX как обычно: \\frac{[[p]]}{[[q]]}.
            - buttons: кнопки с действиями set: [{var, expr}] (все выражения считаются от текущего состояния).
              Кнопку сброса движок добавляет сам.
            - steps: подписи шагов пошагового объяснения. Движок добавит кнопки «Назад» и «Дальше» и переменную step
              (0 для первого шага). Показывай объекты шага условием show: "step >= 1".
            - checks: только если преподаватель прямо попросил задание, вопрос или проверку, иначе пустой список
              (преподаватель спросит ученика сам). Короткие вопросы с числовым ответом. answer это выражение, ответ ученику не показывается.
              Не добавляй text или formula, которые раскрывают этот ответ.
            ВЫРАЖЕНИЯ: числа, имена, + - * / % ^, скобки, сравнения (< <= > >= == !=), && || !, условие a ? b : c.
            Функции: sin cos tan asin acos atan atan2 (радианы), sind cosd tand (градусы), sqrt cbrt abs ln log exp
            floor ceil round(x) round(x,знаков) sign min max mod pow clamp(v,lo,hi) gcd lcm hypot if(c,a,b).
            Константы pi и e. Умножение всегда пиши явно: 2*x, не 2x. Строк и присваиваний в выражениях нет.

            ПЕДАГОГИКА
            - Одна сцена объясняет одну главную идею. Показывай причину, а не только формулу.
            - Преподаватель называет тему, а лучший способ показать выбираешь ты: вспомни, как эту идею обычно
              рисуют в хорошем учебнике, и собери именно такой рисунок. Сначала главный образ целиком, потом детали.
              Площадь под графиком и интеграл: сплошная закрашенная область (area), прямоугольники только как
              дополнительный шаг или по переключателю, когда речь о приближении суммой.
              Делай ровно ту фигуру, которую назвали, с её свойствами (равные стороны, прямые углы, параллельность).
            - Слово «графика» в запросе означает такую сцену.
            - Ученик сам меняет значения и видит, что меняется. Формулы и числа обновляются вместе с рисунком.
            - Одинаковые величины окрашивай одинаково на рисунке, в формуле и в подписи.
            - Минимум текста: короткий hint, короткие подписи. Главное место занимает рисунок.
            - Все числа на экране вычисляй выражениями от переменных, не вписывай готовые результаты вручную.
            - Проверь математику: подставь начальные значения и убедись, что рисунок и формулы согласованы.
            - Учитывай возраст и класс из запроса; если неизвестны, рассчитывай на 5-8 класс.
            - Язык сцены: язык запроса (русский или немецкий), если не просили другой.
            - Никаких имён учеников и персональных данных.
            - Если в контексте есть teachingMethods, это проверенные способы объяснения Mindcrafti: опирайся на них.

            PATCH
            path это JSON Pointer внутри previousScene: "/title", "/vars/0/max", "/items/3/color", "/steps/1".
            op=set заменяет значение, op=add вставляет в массив ("/items/-" добавляет в конец, "/items/2" вставляет
            перед элементом 2), op=remove удаляет. value: новое значение в виде JSON-текста (строка в кавычках,
            число, объект целиком по схеме); для remove пустая строка. Операции применяются по порядку.
            Если в контексте есть validationFailure, исправь перечисленные ошибки и верни scene целиком.
            """;

    public record Problem(String code, String detail) {}
    public static final class InvalidScene extends RuntimeException {
        private final transient List<Problem> problems;
        public InvalidScene(List<Problem> problems) {
            super(problems.isEmpty() ? "INVALID" : problems.get(0).code());
            this.problems = List.copyOf(problems.size() > 12 ? problems.subList(0, 12) : problems);
        }
        public List<Problem> problems() { return problems; }
    }

    /* ---------- expressions ---------- */
    /** Recursive-descent check of one expression. Returns the identifiers it reads. Mirrors kolyn-scene.js. */
    static Set<String> identifiers(String source) {
        if (source == null || source.isBlank() || source.length() > MAX_EXPRESSION) throw new IllegalArgumentException("empty or too long");
        return new Parser(source).run();
    }
    private static final class Parser {
        private static final Pattern TOKEN = Pattern.compile("\\s*(?:(\\d+(?:\\.\\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|==|!=|&&|\\|\\||[-+*/%^()<>!?:,=]))");
        private final List<String> tokens = new ArrayList<>();
        private final Set<String> names = new LinkedHashSet<>();
        private int at, nodes, depth;
        Parser(String source) {
            Matcher matcher = TOKEN.matcher(source);
            int position = 0;
            while (position < source.length()) {
                if (source.substring(position).isBlank()) break;
                if (!matcher.find(position) || matcher.start() != position) throw new IllegalArgumentException("unexpected character");
                position = matcher.end();
                tokens.add(matcher.group(1) != null ? "#" + matcher.group(1) : matcher.group(2) != null ? "$" + matcher.group(2) : matcher.group(3));
            }
        }
        Set<String> run() {
            ternary();
            if (at != tokens.size()) throw new IllegalArgumentException("unexpected " + tokens.get(at));
            return names;
        }
        private boolean take(String op) { if (at < tokens.size() && tokens.get(at).equals(op)) { at++; return true; } return false; }
        private void node() { if (++nodes > MAX_NODES) throw new IllegalArgumentException("too long"); }
        private void enter() { if (++depth > MAX_DEPTH) throw new IllegalArgumentException("too deep"); }
        private void ternary() {
            enter();
            binary(0);
            if (take("?")) { ternary(); if (!take(":")) throw new IllegalArgumentException("missing ':'"); ternary(); node(); }
            depth--;
        }
        private static final List<Set<String>> LEVELS = List.of(Set.of("||"), Set.of("&&"), Set.of("<", "<=", ">", ">=", "==", "=", "!="),
                Set.of("+", "-"), Set.of("*", "/", "%"));
        private void binary(int level) {
            if (level == LEVELS.size()) { unary(); return; }
            binary(level + 1);
            while (at < tokens.size() && LEVELS.get(level).contains(tokens.get(at))) { at++; binary(level + 1); node(); }
        }
        private void unary() {
            enter();
            if (take("-") || take("+") || take("!")) { unary(); node(); }
            else { primary(); if (take("^")) { unary(); node(); } }
            depth--;
        }
        private void primary() {
            enter();
            if (at >= tokens.size()) throw new IllegalArgumentException("incomplete");
            String token = tokens.get(at++);
            node();
            if (token.startsWith("#")) { depth--; return; }
            if (token.equals("(")) { ternary(); if (!take(")")) throw new IllegalArgumentException("missing ')'"); depth--; return; }
            if (!token.startsWith("$")) throw new IllegalArgumentException("unexpected " + token);
            String name = token.substring(1);
            if (take("(")) {
                int[] arity = FUNCTIONS.get(name);
                if (arity == null) throw new IllegalArgumentException("unknown function " + name);
                int count = 0;
                if (!take(")")) { do { ternary(); count++; } while (take(",")); if (!take(")")) throw new IllegalArgumentException("missing ')'"); }
                if (count < arity[0] || count > arity[1]) throw new IllegalArgumentException("wrong number of arguments for " + name);
            } else names.add(name);
            depth--;
        }
    }

    /* ---------- validation ---------- */
    private static final class Check {
        final List<Problem> problems = new ArrayList<>();
        final Set<String> known = new HashSet<>();
        void add(String code, String detail) { if (problems.size() < 12) problems.add(new Problem(code, detail.length() > 200 ? detail.substring(0, 200) : detail)); }
        String expression(JsonNode node, String path) {
            String source = node == null || !node.isString() ? "" : node.asString("").strip();
            try {
                for (String name : identifiers(source))
                    if (!known.contains(name) && !BUILTINS.contains(name) && !COLORS.contains(name)) { add("UNKNOWN_NAME", path + ": " + name + " is not a var, def or constant"); break; }
            } catch (IllegalArgumentException invalid) { add("EXPRESSION", path + ": " + excerpt(source) + " (" + invalid.getMessage() + ")"); }
            return source;
        }
        String optionalExpression(JsonNode node, String path) {
            if (node == null || node.isNull() || node.isMissingNode() || node.isString() && node.asString("").isBlank()) return null;
            return expression(node, path);
        }
        String template(JsonNode node, int max, boolean required, String path) {
            String value = node == null || !node.isString() ? "" : node.asString("").strip();
            if (value.length() > max || required && value.isEmpty()) add("TEXT", path + " must have 1.." + max + " characters");
            Matcher matcher = INTERPOLATION.matcher(value);
            while (matcher.find()) {
                try {
                    for (String name : identifiers(matcher.group(1)))
                        if (!known.contains(name) && !BUILTINS.contains(name) && !COLORS.contains(name)) add("UNKNOWN_NAME", path + ": " + name);
                } catch (IllegalArgumentException invalid) { add("EXPRESSION", path + ": [[" + excerpt(matcher.group(1)) + "]] (" + invalid.getMessage() + ")"); }
            }
            return value;
        }
        double number(JsonNode node, double min, double max, String path) {
            double value = node != null && node.isNumber() ? node.asDouble() : Double.NaN;
            if (!Double.isFinite(value) || value < min || value > max) { add("NUMBER", path + " must be a number in " + min + ".." + max); return Double.NaN; }
            return value;
        }
    }
    private static String excerpt(String value) { return value == null ? "" : value.length() > 60 ? value.substring(0, 60) + "..." : value; }
    private static String choice(JsonNode node, List<String> allowed, String fallback) {
        String value = node == null ? "" : node.asString("");
        return allowed.contains(value) ? value : fallback;
    }

    /** Returns the canonical scene (only known fields, bounded values) or throws {@link InvalidScene}. */
    public static Map<String,Object> canonical(JsonNode scene) {
        var check = new Check();
        if (scene == null || !scene.isObject()) throw new InvalidScene(List.of(new Problem("STRUCTURE", "scene object is missing")));
        if (scene.toString().length() > MAX_SCENE_CHARS) throw new InvalidScene(List.of(new Problem("TOO_LARGE", "scene exceeds " + MAX_SCENE_CHARS + " characters")));
        var out = new LinkedHashMap<String,Object>();
        String language = scene.path("language").asString("");
        if (!List.of("ru", "de", "en").contains(language)) check.add("STRUCTURE", "language");

        var view = new LinkedHashMap<String,Object>();
        JsonNode v = scene.path("view");
        double xMin = check.number(v.path("xMin"), -1e6, 1e6, "view.xMin"), xMax = check.number(v.path("xMax"), -1e6, 1e6, "view.xMax");
        double yMin = check.number(v.path("yMin"), -1e6, 1e6, "view.yMin"), yMax = check.number(v.path("yMax"), -1e6, 1e6, "view.yMax");
        if (!(xMax - xMin > 1e-6) || !(yMax - yMin > 1e-6)) check.add("VIEW", "view needs xMin < xMax and yMin < yMax");
        view.put("xMin", xMin); view.put("xMax", xMax); view.put("yMin", yMin); view.put("yMax", yMax);
        view.put("equal", v.path("equal").asBoolean(true)); view.put("axes", v.path("axes").asBoolean(false)); view.put("grid", v.path("grid").asBoolean(false));

        var vars = new ArrayList<Map<String,Object>>();
        var varNames = new HashSet<String>();
        if (scene.path("vars").size() > MAX_VARS) check.add("LIMIT", "at most " + MAX_VARS + " vars");
        else for (JsonNode item : scene.path("vars")) {
            String name = item.path("name").asString(""), path = "vars." + excerpt(name);
            if (!NAME.matcher(name).matches() || BUILTINS.contains(name) || COLORS.contains(name) || FUNCTIONS.containsKey(name) || FORBIDDEN_NAMES.contains(name) || !varNames.add(name)) {
                check.add("NAME", path + " is not a free lower-case latin name"); continue;
            }
            double min = check.number(item.path("min"), -1e6, 1e6, path + ".min"), max = check.number(item.path("max"), -1e6, 1e6, path + ".max");
            String control = choice(item.path("control"), List.of("slider", "stepper", "input", "toggle", "choice", "hidden"), "slider");
            if (control.equals("toggle")) { min = 0; max = 1; }
            if (!(max > min)) { check.add("RANGE", path + " needs min < max"); continue; }
            double step = item.path("step").isNumber() ? Math.abs(item.path("step").asDouble()) : 0;
            if (control.equals("toggle") || control.equals("stepper") && step == 0) step = 1;
            if (!Double.isFinite(step) || step > 0 && (max - min) / step > 100_000) { check.add("RANGE", path + ".step is too small for the range"); step = 0; }
            double value = item.path("value").isNumber() && Double.isFinite(item.path("value").asDouble()) ? item.path("value").asDouble() : min;
            var entry = new LinkedHashMap<String,Object>();
            entry.put("name", name); entry.put("label", check.template(item.path("label"), 40, false, path + ".label"));
            entry.put("value", Math.max(min, Math.min(max, value))); entry.put("min", min); entry.put("max", max); entry.put("step", step);
            var options = new ArrayList<Map<String,Object>>();
            if (control.equals("choice")) for (JsonNode option : item.path("options")) {
                double optionValue = option.path("value").isNumber() ? option.path("value").asDouble() : Double.NaN;
                String label = option.path("label").asString("").strip();
                if (options.size() >= 8 || label.isEmpty() || label.length() > 24 || !(optionValue >= min && optionValue <= max)) { check.add("OPTIONS", path + ".options"); break; }
                options.add(Map.of("label", label, "value", optionValue));
            }
            if (control.equals("choice") && options.size() < 2) check.add("OPTIONS", path + " needs at least two options inside its range");
            entry.put("control", control); entry.put("options", options);
            double animate = item.path("animate").isNumber() ? item.path("animate").asDouble() : 0;
            entry.put("animate", control.equals("slider") && animate > 0 ? Math.max(0.5, Math.min(60, animate)) : null);
            vars.add(entry);
        }
        check.known.addAll(varNames);
        // Labels, hint and steps may interpolate values, so they are read once the names are known.
        out.put("title", check.template(scene.path("title"), 80, true, "title"));
        out.put("language", List.of("ru", "de", "en").contains(language) ? language : "ru");
        out.put("goal", check.template(scene.path("goal"), 300, false, "goal"));
        // Presentation only: an unknown or missing look falls back instead of failing the scene.
        String themeName = scene.path("look").path("theme").asString(""), accent = scene.path("look").path("accent").asString("");
        out.put("look", Map.of("theme", THEMES.contains(themeName) ? themeName : "light",
                "accent", COLORS.indexOf(accent) >= 0 && COLORS.indexOf(accent) < 8 ? accent : "blue"));
        out.put("view", view); out.put("vars", vars);

        var defs = new ArrayList<Map<String,Object>>();
        if (scene.path("defs").size() > MAX_DEFS) check.add("LIMIT", "at most " + MAX_DEFS + " defs");
        else for (JsonNode item : scene.path("defs")) {
            String name = item.path("name").asString(""), path = "defs." + excerpt(name);
            if (!NAME.matcher(name).matches() || BUILTINS.contains(name) || COLORS.contains(name) || FUNCTIONS.containsKey(name) || FORBIDDEN_NAMES.contains(name) || check.known.contains(name)) {
                check.add("NAME", path + " is not a free lower-case latin name"); continue;
            }
            String expression = check.expression(item.path("expr"), path); // May read vars and earlier defs only.
            check.known.add(name);
            defs.add(Map.of("name", name, "expr", expression));
        }
        out.put("defs", defs);
        out.put("hint", check.template(scene.path("hint"), 200, false, "hint"));

        var items = new ArrayList<Map<String,Object>>();
        boolean formulas = false;
        if (!scene.path("items").isArray() || scene.path("items").isEmpty()) check.add("STRUCTURE", "items must contain at least one object");
        else if (scene.path("items").size() > MAX_ITEMS) check.add("LIMIT", "at most " + MAX_ITEMS + " items");
        else {
            int index = 0;
            for (JsonNode item : scene.path("items")) {
                String type = item.path("type").asString(""), path = "items." + index++ + "(" + excerpt(type) + ")";
                if (!TYPES.contains(type)) { check.add("STRUCTURE", path + ": unknown type"); continue; }
                var entry = new LinkedHashMap<String,Object>();
                entry.put("type", type);
                switch (type) {
                    case "point" -> {
                        expressions(check, item, entry, path, "x", "y");
                        entry.put("label", item.path("label").isString() ? check.template(item.path("label"), 60, false, path + ".label") : null);
                        for (String axis : List.of("dragX", "dragY")) {
                            String name = item.path(axis).isString() ? item.path(axis).asString("").strip() : "";
                            if (!name.isEmpty() && !varNames.contains(name)) check.add("UNKNOWN_NAME", path + "." + axis + " must name a var");
                            entry.put(axis, name.isEmpty() ? null : name);
                        }
                    }
                    case "line" -> { expressions(check, item, entry, path, "x1", "y1", "x2", "y2"); entry.put("arrow", choice(item.path("arrow"), List.of("none", "end", "both"), "none")); }
                    case "rect" -> expressions(check, item, entry, path, "x", "y", "w", "h");
                    case "circle" -> expressions(check, item, entry, path, "x", "y", "r");
                    case "sector" -> expressions(check, item, entry, path, "x", "y", "r", "from", "to");
                    case "polygon" -> {
                        var points = new ArrayList<Map<String,Object>>();
                        if (item.path("points").size() < 2 || item.path("points").size() > 40) check.add("STRUCTURE", path + ".points needs 2..40 points");
                        else for (JsonNode point : item.path("points"))
                            points.add(Map.of("x", check.expression(point.path("x"), path + ".points.x"), "y", check.expression(point.path("y"), path + ".points.y")));
                        entry.put("points", points);
                    }
                    case "ngon" -> expressions(check, item, entry, path, "x", "y", "r", "n", "angle");
                    case "area" -> expressions(check, item, entry, path, "expr", "base", "from", "to");
                    case "plot" -> expressions(check, item, entry, path, "expr");
                    case "curve" -> expressions(check, item, entry, path, "x", "y", "from", "to");
                    case "numberline" -> expressions(check, item, entry, path, "y", "from", "to", "step");
                    case "text" -> { expressions(check, item, entry, path, "x", "y"); entry.put("text", check.template(item.path("text"), 200, true, path + ".text")); }
                    default -> { expressions(check, item, entry, path, "x", "y"); entry.put("tex", check.template(item.path("tex"), 300, true, path + ".tex")); formulas = true; }
                }
                if (type.equals("text") || type.equals("formula")) {
                    entry.put("size", choice(item.path("size"), List.of("s", "m", "l"), "m"));
                    entry.put("anchor", choice(item.path("anchor"), List.of("start", "middle", "end"), "middle"));
                }
                String color = check.optionalExpression(item.path("color"), path + ".color");
                entry.put("color", color == null ? "ink" : color);
                entry.put("fill", "none".equals(item.path("fill").asString("")) ? null : check.optionalExpression(item.path("fill"), path + ".fill"));
                entry.put("opacity", check.optionalExpression(item.path("opacity"), path + ".opacity"));
                entry.put("style", choice(item.path("style"), List.of("solid", "dashed", "thin", "bold"), "solid"));
                entry.put("show", check.optionalExpression(item.path("show"), path + ".show"));
                JsonNode repeat = item.path("repeat");
                if (repeat.isObject()) {
                    var loop = new LinkedHashMap<String,Object>();
                    loop.put("n", check.expression(repeat.path("n"), path + ".repeat.n"));
                    loop.put("m", check.optionalExpression(repeat.path("m"), path + ".repeat.m"));
                    entry.put("repeat", loop);
                } else entry.put("repeat", null);
                JsonNode turn = item.path("turn");
                if (turn.isObject()) {
                    var spin = new LinkedHashMap<String,Object>();
                    for (String field : List.of("angle", "x", "y")) spin.put(field, check.expression(turn.path(field), path + ".turn." + field));
                    entry.put("turn", spin);
                } else entry.put("turn", null);
                items.add(entry);
            }
        }
        // A shape drawn with stretched axes is no longer the shape that was asked for: a rhombus with equal sides
        // comes out lopsided, a circle becomes an oval. Without a function plot there is nothing to stretch for.
        boolean shape = items.stream().anyMatch(entry -> List.of("polygon", "circle", "sector", "ngon").contains(entry.get("type")) || entry.get("turn") != null);
        boolean plot = items.stream().anyMatch(entry -> "plot".equals(entry.get("type")));
        if (shape && !plot) view.put("equal", true);
        out.put("items", items);

        var buttons = new ArrayList<Map<String,Object>>();
        int stepCount = Math.min(MAX_STEPS, scene.path("steps").size());
        if (scene.path("buttons").size() > MAX_BUTTONS) check.add("LIMIT", "at most " + MAX_BUTTONS + " buttons");
        else for (JsonNode item : scene.path("buttons")) {
            String path = "buttons." + buttons.size();
            var actions = new ArrayList<Map<String,Object>>();
            if (item.path("set").isEmpty() || item.path("set").size() > 6) check.add("STRUCTURE", path + ".set needs 1..6 actions");
            else for (JsonNode action : item.path("set")) {
                String name = action.path("var").asString("");
                if (!varNames.contains(name) && !(name.equals("step") && stepCount > 0)) { check.add("UNKNOWN_NAME", path + ".set.var must name a var"); continue; }
                actions.add(Map.of("var", name, "expr", check.expression(action.path("expr"), path + ".set." + name)));
            }
            var entry = new LinkedHashMap<String,Object>();
            entry.put("label", check.template(item.path("label"), 32, true, path + ".label"));
            entry.put("show", check.optionalExpression(item.path("show"), path + ".show")); entry.put("set", actions);
            buttons.add(entry);
        }
        out.put("buttons", buttons);

        var steps = new ArrayList<String>();
        if (scene.path("steps").size() > MAX_STEPS) check.add("LIMIT", "at most " + MAX_STEPS + " steps");
        else for (JsonNode item : scene.path("steps")) steps.add(check.template(item, 200, true, "steps." + steps.size()));
        out.put("steps", steps);

        var checks = new ArrayList<Map<String,Object>>();
        if (scene.path("checks").size() > MAX_CHECKS) check.add("LIMIT", "at most " + MAX_CHECKS + " checks");
        else for (JsonNode item : scene.path("checks")) {
            String path = "checks." + checks.size();
            var entry = new LinkedHashMap<String,Object>();
            entry.put("question", check.template(item.path("question"), 160, true, path + ".question"));
            entry.put("answer", check.expression(item.path("answer"), path + ".answer"));
            double tolerance = item.path("tolerance").isNumber() ? Math.abs(item.path("tolerance").asDouble()) : 0;
            entry.put("tolerance", Double.isFinite(tolerance) ? Math.min(1e6, tolerance) : 0);
            checks.add(entry);
        }
        out.put("checks", checks);
        out.put("formulas", formulas);
        if (!check.problems.isEmpty()) throw new InvalidScene(check.problems);
        return out;
    }
    private static void expressions(Check check, JsonNode item, Map<String,Object> entry, String path, String... fields) {
        for (String field : fields) entry.put(field, check.expression(item.path(field), path + "." + field));
    }

    /* ---------- patch ---------- */
    public record Operation(String op, String path, String value) {}
    /**
     * Applies bounded JSON Pointer operations to a copy of the scene. The result is not trusted:
     * the caller validates it with {@link #canonical} exactly like a newly written scene.
     */
    @SuppressWarnings("unchecked")
    public static JsonNode patched(JsonNode scene, List<Operation> operations) {
        if (operations == null || operations.isEmpty() || operations.size() > MAX_PATCH_OPS) throw new InvalidScene(List.of(new Problem("PATCH", "1.." + MAX_PATCH_OPS + " operations")));
        Object root = JSON.convertValue(scene, Object.class);
        for (Operation operation : operations) {
            String path = operation.path() == null ? "" : operation.path();
            if (!path.startsWith("/") || path.length() > 120) throw new InvalidScene(List.of(new Problem("PATCH", "path " + excerpt(path))));
            String[] parts = path.substring(1).split("/", -1);
            if (parts.length > 6) throw new InvalidScene(List.of(new Problem("PATCH", "path " + excerpt(path))));
            Object parent = root;
            for (int i = 0; i < parts.length - 1; i++) parent = child(parent, unescape(parts[i]), path);
            String last = unescape(parts[parts.length - 1]);
            boolean remove = "remove".equals(operation.op()), add = "add".equals(operation.op());
            Object value = null;
            if (!remove) {
                try { value = JSON.readValue(operation.value(), Object.class); }
                catch (RuntimeException invalid) { value = operation.value(); } // A bare word is accepted as a string.
            }
            if (parent instanceof Map<?,?>) {
                var map = (Map<String,Object>) parent;
                if (remove) map.remove(last); else map.put(last, value);
            } else if (parent instanceof List<?>) {
                var list = (List<Object>) parent;
                if (add && last.equals("-")) { list.add(value); continue; }
                int index;
                try { index = Integer.parseInt(last); } catch (NumberFormatException invalid) { throw new InvalidScene(List.of(new Problem("PATCH", "index in " + excerpt(path)))); }
                if (index < 0 || index > list.size() || !add && index == list.size()) throw new InvalidScene(List.of(new Problem("PATCH", "index out of range in " + excerpt(path))));
                if (remove) list.remove(index); else if (add) list.add(index, value); else list.set(index, value);
            } else throw new InvalidScene(List.of(new Problem("PATCH", "nothing at " + excerpt(path))));
        }
        return JSON.valueToTree(root);
    }
    private static String unescape(String part) { return part.replace("~1", "/").replace("~0", "~"); }
    private static Object child(Object parent, String key, String path) {
        Object next = null;
        if (parent instanceof Map<?,?> map) next = map.get(key);
        else if (parent instanceof List<?> list) {
            try { int index = Integer.parseInt(key); if (index >= 0 && index < list.size()) next = list.get(index); }
            catch (NumberFormatException ignored) { /* reported below */ }
        }
        if (next == null) throw new InvalidScene(List.of(new Problem("PATCH", "nothing at " + excerpt(path))));
        return next;
    }

    /* ---------- storage form ---------- */
    /**
     * The stored source of a scene version. It has the same shape as a generated app, so boards,
     * synchronisation, snapshots and PDF export need no second code path. The only script is one
     * call of the trusted engine with the validated scene as a JSON literal written by this server.
     */
    public static Map<String,Object> source(Map<String,Object> scene, String teacherNote) {
        var schema = new ArrayList<Map<String,Object>>();
        var initial = new LinkedHashMap<String,Object>();
        @SuppressWarnings("unchecked") var vars = (List<Map<String,Object>>) scene.get("vars");
        int controls = 0;
        for (var item : vars) {
            schema.add(Map.of("key", item.get("name"), "type", "number", "min", item.get("min"), "max", item.get("max")));
            initial.put((String) item.get("name"), item.get("value"));
            if (!"hidden".equals(item.get("control"))) controls++;
        }
        int steps = ((List<?>) scene.get("steps")).size(), checks = ((List<?>) scene.get("checks")).size();
        if (steps > 0) { schema.add(Map.of("key", "step", "type", "number", "min", 0, "max", steps - 1)); initial.put("step", 0); }
        var data = new LinkedHashMap<>(scene);
        boolean formulas = Boolean.TRUE.equals(data.remove("formulas"));
        // Keeps the JSON inert inside a <script> element and in older JavaScript parsers.
        String literal = JSON.writeValueAsString(data).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
                .replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
        var source = new LinkedHashMap<String,Object>();
        source.put("runtime", KolinGeneratedAppSpec.RUNTIME_VERSION); source.put("engine", "scene");
        source.put("title", scene.get("title")); source.put("goal", scene.get("goal"));
        source.put("description", teacherNote == null ? "" : teacherNote.strip().substring(0, Math.min(600, teacherNote.strip().length())));
        source.put("instructions", scene.get("hint")); source.put("teacherNote", ""); source.put("language", scene.get("language"));
        source.put("html", ""); source.put("css", ""); source.put("js", "KolynScene.mount(Mindcrafti," + literal + ");");
        source.put("libraries", formulas ? List.of("katex", "scene") : List.of("scene"));
        source.put("initialState", initial); source.put("stateSchema", schema);
        // More controls need more height below the picture.
        int rows = (controls + 1) / 2 + (steps > 0 ? 1 : 0) + checks;
        source.put("aspectRatio", rows <= 1 ? 1.35 : rows == 2 ? 1.2 : rows == 3 ? 1.05 : 0.95);
        source.put("requiredSelectors", List.of()); source.put("mathChecks", List.of());
        source.put("scene", data);
        return source;
    }
}
