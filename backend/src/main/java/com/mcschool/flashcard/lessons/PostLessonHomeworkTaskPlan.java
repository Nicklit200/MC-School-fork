package com.mcschool.flashcard.lessons;

import java.util.*;
import tools.jackson.databind.ObjectMapper;

/** Model selects the actual exercises; the trusted server owns the entire worksheet. */
final class PostLessonHomeworkTaskPlan {
    private PostLessonHomeworkTaskPlan() {}

    private static Map<String,Object> str(){return Map.of("type","string");}
    private static Map<String,Object> enumeration(String... values){return Map.of("type","string","enum",List.of(values));}
    private static Map<String,Object> number(){return Map.of("type","number");}
    private static Map<String,Object> integer(){return Map.of("type","integer");}
    private static Map<String,Object> array(Object items,int min,int max){
        return Map.of("type","array","items",items,"minItems",min,"maxItems",max);
    }
    private static Map<String,Object> object(Map<String,Object> fields){
        return Map.of("type","object","properties",fields,"required",new ArrayList<>(fields.keySet()),"additionalProperties",false);
    }

    static Map<String,Object> schema(int days){
        var series=object(Map.of("kind",enumeration("constant","linear","quadratic","polynomial","sine","cosine","absolute","reciprocal","sqrt","exponential","logarithmic","rational"),
                "parameters",array(number(),1,5),"denominator",array(number(),0,5)));
        var graph=object(Map.of("type",enumeration("graph"),"objective",enumeration("zeros","value","aboveBelow","draw","intersections","extrema"),
                "series",array(series,1,2),"xRange",array(number(),2,2),"yRange",array(number(),2,2),
                "at",Map.of("type",List.of("number","null")),"level",Map.of("type",List.of("number","null"))));
        var geometry=object(Map.of("type",enumeration("geometry"),
                "figure",enumeration("triangle","rectangle","quadrilateral","polygon","circle","cube","cuboid","cylinder","cone","sphere"),
                "objective",enumeration("area","perimeter","side","angle","volume","surface"),
                "vertices",array(array(number(),2,2),0,8),"parameters",array(number(),0,3),"index",integer()));
        var fraction=object(Map.of("type",enumeration("fractionCircle"),"parts",integer(),"selected",integer()));
        var task=object(Map.of("kind",enumeration("expression","equation","visual"),"title",str(),
                "description",str(),"expression",str(),"variable",enumeration("","x","y","z","a","b","c","m","n"),
                "restrictions",array(str(),0,8),"visual",Map.of("anyOf",List.of(graph,geometry,fraction,Map.of("type","null"))),
                "sourceReference",str(),"evidenceStatus",enumeration("SOLVED_INDEPENDENT","SOLVED_WITH_HELP","STARTED","UNCLEAR")));
        var day=object(Map.of("day",integer(),"topic",str(),"subtitle",str(),"hint",str(),
                "tasks",array(task,1,2)));
        return object(Map.of("days",array(day,days,days)));
    }

    private static IllegalArgumentException invalid(String code){
        return new IllegalArgumentException("HOMEWORK_TASK_PLAN_"+code);
    }
    private static String text(Map<?,?> obj,String key,int max,boolean required){
        Object raw=obj.get(key);
        if(!(raw instanceof String s))throw invalid("TEXT");
        s=s.strip();
        if(s.length()>max || (required&&s.isBlank()) || s.codePoints().anyMatch(Character::isISOControl))
            throw invalid("TEXT_"+key.toUpperCase(Locale.ROOT));
        return s;
    }
    private static Map<String,Object> map(Object raw){
        if(!(raw instanceof Map<?,?> m))throw invalid("OBJECT");
        Map<String,Object> result=new LinkedHashMap<>();
        m.forEach((key,value)->result.put(String.valueOf(key),value));
        return result;
    }
    private static List<?> list(Object raw){
        if(!(raw instanceof List<?> items))throw invalid("ARRAY");
        return items;
    }

    record SeriesResult(List<Map<String,Object>> accepted, Map<Integer,String> rejected) {}

    @FunctionalInterface
    interface VisualPreflight {
        Map<String,Object> prepare(Map<String,Object> spec,List<Map<String,Object>> reserved,int day) throws Exception;
    }

    /** Recheck a compiled visual before saving, including old plans after a retry.
     * Only the trusted native compiler can accept or repair the mathematical spec.
     * Preserve private evidence notes and recompute the review fingerprint from
     * the actual repaired task, never from the model's original proposal. */
    @SuppressWarnings("unchecked")
    static Map<String,Object> preflightDay(ObjectMapper json,Map<String,Object> primary,
            List<?> history,int day,VisualPreflight preflight)throws Exception {
        if(preflight==null)return primary;
        String source=(String)primary.get("lessonJson");
        Map<String,Object> doc=json.readValue(source,Map.class);
        List<?> pages=list(doc.get("workbookPages"));
        Map<String,Object> page=(Map<String,Object>)pages.get(0);
        List<?> blocks=list(page.get("blocks"));
        List<Map<String,Object>> visualBlocks=new ArrayList<>();
        for(Object raw:blocks)if(raw instanceof Map<?,?> b&&"visualTask".equals(b.get("type")))
            visualBlocks.add((Map<String,Object>)b);
        if(visualBlocks.isEmpty())return primary;
        if(visualBlocks.size()!=1)throw invalid("ONE_VISUAL_PER_PAGE");
        List<Map<String,Object>> reserved=new ArrayList<>();
        for(Object raw:history)if(raw instanceof Map<?,?> row&&row.get("tasks") instanceof List<?> prior)
            for(Object item:prior)if(item instanceof Map<?,?> t&&t.get("visual") instanceof Map<?,?> visual)
                reserved.add(map(visual));
        Map<String,Object> block=visualBlocks.get(0);
        Map<String,Object> original=map(block.get("spec"));
        Map<String,Object> result=preflight.prepare(original,reserved,day);
        Map<String,Object> checked=map(result.get("spec"));
        if(!Objects.equals(original.get("type"),checked.get("type"))
                ||!Objects.equals(original.get("objective"),checked.get("objective"))
                ||!Objects.equals(original.get("figure"),checked.get("figure")))
            throw new IllegalStateException("WORKBOOK_RENDER_VISUAL_SPEC");
        block.put("spec",checked);
        boolean repaired=Boolean.TRUE.equals(result.get("repaired"));
        // Specific numerical hints may no longer fit a locally replaced graph.
        // Keep a useful non-answer hint in the same language on supported days.
        if(repaired){
            boolean de="de".equals(checked.get("language"));
            String hint=switch(Objects.toString(checked.get("type"),"")){
                case "graph" -> de?"Beachte die Achsen und ihre Skalierung.": "Обрати внимание на оси и их масштаб.";
                case "geometry" -> de?"Beachte die gegebenen Maße und die passende Formel.": "Учитывай данные размеры и подходящую формулу.";
                default -> de?"Zähle die gleich großen Teile.": "Посчитай равные части.";
            };
            for(Object raw:blocks)if(raw instanceof Map<?,?> b&&"callout".equals(b.get("type")))
                ((Map<String,Object>)b).put("text",hint);
        }
        String updated=json.writeValueAsString(doc);
        var actual=PostLessonHomeworkCanonicalAdapter.inspect(json,
                new WorkbookContentService.Content(updated,"",""),Map.of());
        Map<String,Object> review=new LinkedHashMap<>(map(primary.get("review")));
        List<?> oldTasks=list(review.get("tasks"));
        List<?> actualTasks=list(actual.review().get("tasks"));
        if(oldTasks.size()!=actualTasks.size())throw invalid("TASK_COUNT");
        List<Map<String,Object>> checkedTasks=new ArrayList<>();
        for(int i=0;i<actualTasks.size();i++){
            Map<String,Object> task=map(oldTasks.get(i));
            task.put("expression",map(actualTasks.get(i)).get("expression"));
            task.put("visual",checked);
            checkedTasks.add(task);
        }
        review.put("tasks",checkedTasks);
        if(repaired){
            String reason=Objects.toString(result.get("reason"),"");
            review.put("visualRepairCode",OwnerWorkbookPdfRenderService.isVisualFailureCode(reason)?reason:"WORKBOOK_RENDER_VISUAL_SPEC");
        }
        Map<String,Object> copy=new LinkedHashMap<>(primary);
        copy.put("lessonJson",updated);copy.put("review",review);
        return copy;
    }

    static Map<String,Object> preflightPersistedPlan(ObjectMapper json,Map<String,Object> plan,
            List<?> history,int day,VisualPreflight preflight)throws Exception {
        Map<String,Object> primary=map(plan.get("primary"));
        Map<String,Object> checked=preflightDay(json,primary,history,day,preflight);
        if(checked==primary)return plan;
        PostLessonHomeworkSeriesDiversity.validate(map(checked.get("review")),history,day);
        Map<String,Object> result=new LinkedHashMap<>(plan);
        result.put("primary",checked);
        return result;
    }

    /** Validate each requested day independently. Keep the diversity rules across
     * accepted and previously persisted days, including visual fingerprints. */
    static SeriesResult compilePartial(ObjectMapper json,Map<String,Object> response,
            List<Integer> pending,int totalDays,String studentName,Map<String,Object> evidence)throws Exception {
        return compilePartial(json,response,pending,totalDays,studentName,evidence,null);
    }

    static SeriesResult compilePartial(ObjectMapper json,Map<String,Object> response,
            List<Integer> pending,int totalDays,String studentName,Map<String,Object> evidence,
            VisualPreflight preflight)throws Exception {
        if(pending.isEmpty())return new SeriesResult(List.of(),Map.of());
        List<?> proposed=list(response.get("days"));
        Map<Integer,Map<String,Object>> byDay=new HashMap<>();
        Set<Integer> duplicateDays=new HashSet<>();
        for(Object raw:proposed){
            if(!(raw instanceof Map<?,?>))continue;
            Map<String,Object> day=map(raw);
            if(!(day.get("day") instanceof Number n)||n.doubleValue()!=n.intValue()
                    ||!pending.contains(n.intValue()))continue;
            if(byDay.putIfAbsent(n.intValue(),day)!=null)duplicateDays.add(n.intValue());
        }
        List<Object> history=new ArrayList<>();
        if(evidence.get("previousGeneratedHomework") instanceof List<?> prior)history.addAll(prior);
        List<Map<String,Object>> accepted=new ArrayList<>();
        Map<Integer,String> rejected=new LinkedHashMap<>();
        for(int day:pending.stream().sorted().toList()){
            if(duplicateDays.contains(day)||!byDay.containsKey(day)){
                rejected.put(day,"HOMEWORK_TASK_PLAN_DAY_ID");
                continue;
            }
            try{
                Map<String,Object> content=byDay.get(day);
                List<?> tasks=list(content.get("tasks"));
                if(tasks.isEmpty()||tasks.size()>2)throw invalid("TASK_COUNT");
                for(Object raw:tasks){
                    Map<String,Object> task=map(raw);
                    if(evidence.get("confirmedSkills") instanceof List<?> skills
                            &&!PostLessonHomeworkGrounding.permitted(task,skills))
                        throw new IllegalArgumentException(PostLessonHomeworkGrounding.REJECTED);
                    if("visual".equals(task.get("kind"))&&tasks.size()!=1)throw invalid("ONE_VISUAL_PER_PAGE");
                }
                Map<String,Object> primary=compileDay(json,content,tasks,day,totalDays,studentName,evidence);
                primary=preflightDay(json,primary,history,day,preflight);
                @SuppressWarnings("unchecked") Map<String,Object> summary=(Map<String,Object>)primary.get("review");
                // The canonical adapter fingerprints visual mathematics without viewport
                // or language. The same check works on new and persisted review rows.
                PostLessonHomeworkSeriesDiversity.validate(summary,history,day);
                Map<String,Object> entry=new LinkedHashMap<>();
                entry.put("day",day);
                entry.put("primary",primary);
                if(tasks.size()==2){
                    entry.put("alternatives",List.of(
                            compileDay(json,content,List.of(tasks.get(0)),day,totalDays,studentName,evidence),
                            compileDay(json,content,List.of(tasks.get(1)),day,totalDays,studentName,evidence)));
                }else entry.put("alternatives",List.of());
                // Repairing an earlier day must not introduce a prohibited
                // three-day pattern ending on an already accepted later day.
                List<Object> combined=new ArrayList<>(history);
                combined.add(Map.of("day",day,"tasks",summary.get("tasks")));
                for(Object old:history){
                    if(!(old instanceof Map<?,?> prior)||!(prior.get("day") instanceof Number n)
                            ||n.intValue()<=day||n.intValue()>day+2)continue;
                    if(!(prior.get("tasks") instanceof List<?> priorTasks))continue;
                    var earlier=combined.stream().filter(item->item instanceof Map<?,?> row
                            &&row.get("day") instanceof Number d&&d.intValue()<n.intValue()).toList();
                    PostLessonHomeworkSeriesDiversity.validate(Map.of("tasks",priorTasks),earlier,n.intValue());
                }
                history.add(Map.of("day",day,"tasks",summary.get("tasks")));
                accepted.add(entry);
            }catch(IllegalArgumentException failure){
                String reason=Objects.toString(failure.getMessage(),"");
                rejected.put(day,(reason.matches("HOMEWORK_[A-Z_]{1,90}")||OwnerWorkbookPdfRenderService.isVisualFailureCode(reason))?reason:"HOMEWORK_TASK_PLAN_SCHEMA");
            }
        }
        return new SeriesResult(List.copyOf(accepted),Collections.unmodifiableMap(rejected));
    }

    /** Strict wrapper used for callers that require an entire valid series. */
    static List<Map<String,Object>> compileSeries(ObjectMapper json,Map<String,Object> response,
            List<Integer> pending,int totalDays,String studentName,Map<String,Object> evidence)throws Exception {
        var result=compilePartial(json,response,pending,totalDays,studentName,evidence);
        if(!result.rejected().isEmpty())throw new IllegalArgumentException(result.rejected().values().iterator().next());
        return result.accepted();
    }

    // Source attribution is staff-only, not pupil content. Normalize line breaks
    // and shorten an overlong reference without inventing evidence or changing math.
    private static String sourceReference(Map<String,Object> task){
        if(!(task.get("sourceReference") instanceof String raw))throw invalid("TEXT_SOURCEREFERENCE");
        String source=raw.replaceAll("[\\p{Cntrl}]+"," ").strip();
        if(source.length()<=160)return source;
        int end=159;
        if(Character.isHighSurrogate(source.charAt(end-1)))end--;
        return source.substring(0,end)+"…";
    }

    private static Map<String,Object> compileDay(ObjectMapper json,Map<String,Object> content,List<?> tasks,
            int day,int totalDays,String studentName,Map<String,Object> evidence)throws Exception {
        boolean independent=day==totalDays||day>=5;
        String topic=text(content,"topic",88,true),subtitle=text(content,"subtitle",120,false);
        String hint=text(content,"hint",200,!independent);
        if (Boolean.TRUE.equals(evidence.get("homeworkGermanOnly"))) {
            McpHomeworkDraftValidator.requireGerman(List.of(topic, subtitle, hint));
        }
        List<Map<String,Object>> blocks=new ArrayList<>(),checks=new ArrayList<>();
        List<String> sources=new ArrayList<>();
        if(!independent)blocks.add(Map.of("type","callout","label","Merke","text",hint));
        for(int i=0;i<tasks.size();i++){
            Map<String,Object> task=map(tasks.get(i));
            int n=i+1;
            String kind=text(task,"kind",20,true),title=text(task,"title",100,true);
            String description=text(task,"description",160,false);
            if (Boolean.TRUE.equals(evidence.get("homeworkGermanOnly")))
                McpHomeworkDraftValidator.requireGerman(List.of(title, description));
            String expression=text(task,"expression",200,false),variable=text(task,"variable",8,false);
            String source=sourceReference(task),status=text(task,"evidenceStatus",30,true);
            if(!Set.of("SOLVED_INDEPENDENT","SOLVED_WITH_HELP","STARTED","UNCLEAR").contains(status))
                throw invalid("EVIDENCE");
            if(evidence.get("confirmedSkills") instanceof List<?> skills){
                Map<?,?> match=skills.stream().filter(item->item instanceof Map<?,?> skill
                        &&Objects.equals(skill.get("id"),source)).map(item->(Map<?,?>)item).findFirst()
                        .orElseThrow(()->new IllegalArgumentException(PostLessonHomeworkGrounding.REJECTED));
                sources.add((Boolean.TRUE.equals(match.get("teacherCheck"))?"[bitte prüfen / проверить тему] ":"")
                        +Objects.toString(match.get("skill"),"")+" ["+match.get("source")+"]: "+
                        Objects.toString(match.get("quote"),""));
            }else if(!source.isBlank())sources.add(source+" ("+status+")");
            List<String> restrictions=new ArrayList<>();
            for(Object restriction:list(task.get("restrictions"))){
                if(!(restriction instanceof String s)||s.isBlank()||s.length()>80||
                        !s.matches("[a-z]\\s*!=\\s*[-+0-9a-z*/(). ^]+"))
                    throw invalid("RESTRICTION");
                restrictions.add(s);
            }
            if(restrictions.size()>8)throw invalid("RESTRICTION");
            if("visual".equals(kind)){
                if(!expression.isBlank()||!variable.isBlank()||!restrictions.isEmpty())throw invalid("VISUAL_FIELDS");
                Map<String,Object> spec=map(task.get("visual"));
                if(!Set.of("graph","geometry","fractionCircle").contains(spec.get("type")))throw invalid("VISUAL_TYPE");
                spec.values().removeIf(Objects::isNull);
                String language=Objects.toString(evidence.get("preferredLanguage"),"").toUpperCase(Locale.ROOT);
                String notes=(Objects.toString(evidence.get("teacherNotes"),"")+" "+Objects.toString(evidence.get("personalTeacherNotes"),"")).toLowerCase(Locale.ROOT);
                boolean german=independent||Set.of("DE","GERMAN","DEUTSCH","DE_DE").contains(language)
                        ||notes.matches("(?s).*(?:nur deutsch|auf deutsch|на немецком|немецком языке).*");
                spec.put("language",german?"de":"ru");
                blocks.add(Map.of("type","visualTask","number",n,"title",title,"spec",spec));
                blocks.add(Map.of("type","answerLines","lines",6,"spacing","8mm"));
                checks.add(Map.of("number",n,"kind","visualValue"));
                continue;
            }
            if(task.get("visual")!=null||expression.isBlank())throw invalid("EXPRESSION");
            String displayKind=switch(kind){
                case "expression" -> "equivalence";
                case "equation" -> "solution";
                default -> throw invalid("KIND");
            };
            PostLessonHomeworkMch3Template.verifyPedagogicalTitle(title,expression);
            Map<String,Object> math=PostLessonHomeworkMath.student(expression,displayKind,variable);
            if(!restrictions.isEmpty()){
                String printed=String.join("; ",restrictions).replace("!=","≠");
                description=(description.isBlank()?"":description+" ")+"("+printed+")";
            }
            Map<String,Object> exercise=new LinkedHashMap<>();
            exercise.put("type","exercise");exercise.put("number",n);exercise.put("title",title);
            if(!description.isBlank())exercise.put("description",description);
            exercise.put("rows",List.of(Map.of("label","","math",math,"work",false)));
            exercise.put("writeLines",6);
            blocks.add(exercise);
            if("expression".equals(kind))
                checks.add(Map.of("number",n,"kind","expressionValue","expression",expression,"restrictions",restrictions));
            else
                checks.add(Map.of("number",n,"kind","equationValue","equation",expression,"variable",variable,"restrictions",restrictions));
        }
        Map<String,Object> meta=Map.of("school","MINDCRAFTI SCHOOL","subject","MATHEMATIK","durationMinutes",30,
                "homeworkEstimatedMinutes",tasks.size()==1?6:9,"homeworkMode",true,"homeworkStudentOnly",true);
        Map<String,Object> document=Map.of("meta",meta,"workbookPages",List.of(Map.of("title",topic,"subtitle",subtitle,"blocks",blocks)),
                "teacherPages",List.of(),"qa",Map.of("algebra",checks));
        String checked=McpHomeworkDraftValidator.normalize(json,json.writeValueAsString(document),day,totalDays,studentName);
        OwnerWorkbookPdfRenderService.validateDocument(json.readValue(checked,Map.class));
        var authored=new WorkbookContentService.Content(checked,String.join("; ",sources),"");
        var review=PostLessonHomeworkCanonicalAdapter.inspect(json,authored,evidence);
        Map<String,Object> metadata=new LinkedHashMap<>(review.review());
        metadata.put("generator","SERVER_TASK_PLAN_V1");
        // Preserve the actual visual parameters for the next request. A hash is
        // sufficient for server deduplication but cannot tell the model which
        // graph or fraction diagram it must not repeat.
        if(metadata.get("tasks") instanceof List<?> reviewed && reviewed.size()==tasks.size()){
            for(int i=0;i<tasks.size();i++){
                Map<String,Object> original=map(tasks.get(i));
                if("visual".equals(original.get("kind")) && reviewed.get(i) instanceof Map<?,?> item){
                    @SuppressWarnings("unchecked") Map<String,Object> info=(Map<String,Object>)item;
                    Map<String,Object> visual=map(original.get("visual"));
                    visual.values().removeIf(Objects::isNull);
                    info.put("visual",visual);
                }
                if(evidence.get("confirmedSkills") instanceof List<?> && reviewed.get(i) instanceof Map<?,?> item){
                    @SuppressWarnings("unchecked") Map<String,Object> info=(Map<String,Object>)item;
                    info.put("confirmedSkillId",Objects.toString(original.get("sourceReference"),""));
                }
            }
        }
        return Map.of("lessonJson",checked,"review",metadata);
    }
}
