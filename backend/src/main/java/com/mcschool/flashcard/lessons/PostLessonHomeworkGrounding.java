package com.mcschool.flashcard.lessons;

import java.util.*;

/** Closed evidence contract: a plan cannot authorize its own curriculum. */
final class PostLessonHomeworkGrounding {
    private PostLessonHomeworkGrounding(){}
    static final String INVALID="HOMEWORK_TOPIC_UNCONFIRMED";
    static final Set<String> SOURCES=Set.of("transcript","liveTranscript","personalTeacherNotes","teacherNotes","coveredMaterial");
    static final Set<String> FORMS=Set.of("expression","equation","graph","geometry","fractionCircle");
    static Map<String,Object> schema(){
        Map<String,Object> str=Map.of("type","string");
        Map<String,Object> item=Map.of("type","object","additionalProperties",false,
                "properties",Map.of("skill",str,"form",Map.of("type","string","enum",FORMS.stream().sorted().toList()),
                        "source",Map.of("type","string","enum",SOURCES.stream().sorted().toList()),"quote",str),
                "required",List.of("skill","form","source","quote"));
        return Map.of("type","object","additionalProperties",false,"properties",
                Map.of("skills",Map.of("type","array","items",item,"maxItems",12)),"required",List.of("skills"));
    }
    static List<Map<String,Object>> verify(Map<String,Object> result,Map<String,Object> evidence){
        List<Map<String,Object>> accepted=new ArrayList<>();
        if(!(result.get("skills") instanceof List<?> skills)||skills.size()>12)throw new IllegalArgumentException(INVALID);
        for(Object raw:skills){
            if(!(raw instanceof Map<?,?> row))throw new IllegalArgumentException(INVALID);
            String skill=Objects.toString(row.get("skill"),"").strip(),form=Objects.toString(row.get("form"),""),
                    source=Objects.toString(row.get("source"),""),quote=Objects.toString(row.get("quote"),"").strip();
            if(skill.isEmpty()||skill.length()>180||!FORMS.contains(form)||!SOURCES.contains(source)
                    ||quote.length()<12||quote.length()>800||!Objects.toString(evidence.get(source),"").contains(quote))
                continue;
            accepted.add(Map.of("skill",skill,"form",form,"source",source,"quote",quote));
        }
        if(accepted.isEmpty())throw new IllegalStateException(INVALID);
        return List.copyOf(accepted);
    }
    static boolean permitted(Map<?,?> task,List<Map<String,Object>> skills){
        String form=Objects.toString(task.get("kind"),"");
        if("visual".equals(form)){
            if(!(task.get("visual") instanceof Map<?,?> visual))return false;
            form=Objects.toString(visual.get("type"),"");
        }
        String ref=Objects.toString(task.get("sourceReference"),"").strip();
        for(Map<String,Object> skill:skills)
            if(form.equals(skill.get("form"))&&ref.equals(skill.get("skill")))return true;
        return false;
    }
    static Map<String,Object> reviewSchema(int count){
        return Map.of("type","object","additionalProperties",false,"required",List.of("days"),
                "properties",Map.of("days",Map.of("type","array","minItems",count,"maxItems",count,
                "items",Map.of("type","object","additionalProperties",false,"required",List.of("day","approved"),
                "properties",Map.of("day",Map.of("type","integer"),"approved",Map.of("type","boolean"))))));
    }
    static Set<Integer> approved(Map<String,Object> result,Set<Integer> requested){
        Set<Integer> good=new HashSet<>(),seen=new HashSet<>();
        if(!(result.get("days") instanceof List<?> rows))return Set.of();
        for(Object raw:rows){
            if(!(raw instanceof Map<?,?> row)||!(row.get("day") instanceof Number n)
                    ||n.doubleValue()!=n.intValue()||!requested.contains(n.intValue())||!seen.add(n.intValue()))
                return Set.of();
            if(Boolean.TRUE.equals(row.get("approved")))good.add(n.intValue());
        }
        return good;
    }
}
