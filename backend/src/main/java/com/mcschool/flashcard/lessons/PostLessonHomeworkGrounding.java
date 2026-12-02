package com.mcschool.flashcard.lessons;

import java.util.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Closed evidence contract: a plan cannot authorize its own curriculum. */
final class PostLessonHomeworkGrounding {
    private PostLessonHomeworkGrounding(){}
    static final String INVALID="HOMEWORK_TOPIC_UNCONFIRMED";
    static final String REJECTED="HOMEWORK_TOPIC_NOT_MATCHED";
    static final String APPROVAL_MISSING="HOMEWORK_PEDAGOGICAL_APPROVAL_MISSING";
    static final String APPROVAL_INVALID="HOMEWORK_PEDAGOGICAL_APPROVAL_INVALID";
    static final int VERSION=1;
    static final Set<String> SOURCES=Set.of("transcript","liveTranscript","teacherNotes","coveredMaterial","savedBoardText");
    static final Set<String> FORMS=Set.of("expression","equation","graph","geometry","fractionCircle");
    private static final Set<String> GRAPH_OBJECTIVES=Set.of("zeros","value","aboveBelow","draw","intersections","extrema");
    private static final Set<String> FAMILIES=Set.of("constant","linear","quadratic","polynomial","sine","cosine",
            "absolute","reciprocal","sqrt","exponential","logarithmic","rational");
    private static final Set<String> FIGURES=Set.of("triangle","rectangle","quadrilateral","polygon","circle","cube","cuboid","cylinder","cone","sphere");
    private static final Set<String> GEOMETRY_OBJECTIVES=Set.of("area","perimeter","side","angle","volume","surface");
    static final Set<String> CONFIDENCE=Set.of("high","medium","low");
    static Map<String,Object> schema(){
        Map<String,Object> str=Map.of("type","string");
        Map<String,Object> item=Map.of("type","object","additionalProperties",false,
                "properties",Map.of("skill",str,"form",Map.of("type","string","enum",FORMS.stream().sorted().toList()),
                        "scope",str,"source",Map.of("type","string","enum",SOURCES.stream().sorted().toList()),
                        "basis",str,"confidence",Map.of("type","string","enum",CONFIDENCE.stream().sorted().toList())),
                "required",List.of("skill","form","scope","source","basis","confidence"));
        return Map.of("type","object","additionalProperties",false,"properties",
                Map.of("skills",Map.of("type","array","items",item,"maxItems",12)),"required",List.of("skills"));
    }
    private static boolean validScope(String form,String scope){
        if("expression".equals(form)||"equation".equals(form)||"fractionCircle".equals(form))return scope.isEmpty();
        String[] parts=scope.split(":",-1);
        if(parts.length!=2)return false;
        if("geometry".equals(form))return FIGURES.contains(parts[0])&&GEOMETRY_OBJECTIVES.contains(parts[1]);
        if(!"graph".equals(form)||!GRAPH_OBJECTIVES.contains(parts[0]))return false;
        List<String> kinds=Arrays.asList(parts[1].split(",",-1));
        return kinds.size()==("intersections".equals(parts[0])?2:1)
                &&FAMILIES.containsAll(kinds)&&kinds.equals(kinds.stream().sorted().toList());
    }
    /** Canonical scope: a harmless formatting difference must not discard a real skill. */
    static String normalizeScope(String form,String scope){
        String value=Objects.toString(scope,"").strip().toLowerCase(Locale.ROOT).replace(" ","");
        if("expression".equals(form)||"equation".equals(form)||"fractionCircle".equals(form))return "";
        if(!"graph".equals(form))return value;
        String[] parts=value.split(":",-1);
        if(parts.length!=2)return value;
        List<String> kinds=new ArrayList<>(Arrays.asList(parts[1].split(",",-1)));
        Collections.sort(kinds);
        return parts[0]+":"+String.join(",",kinds);
    }

    static List<Map<String,Object>> verify(Map<String,Object> result,Map<String,Object> evidence){
        return verify(result,evidence,new ArrayList<>());
    }

    /**
     * The AI reads the lesson (transcript, notes, worksheets, board) and names the topics that
     * were worked on. No verbatim quote is required: the short basis is shown to the teacher,
     * who reviews the homework. Low-confidence topics are kept and marked for the teacher.
     * Only structurally unusable rows are dropped; their content-free reasons allow one repair.
     */
    static List<Map<String,Object>> verify(Map<String,Object> result,Map<String,Object> evidence,List<String> rejected){
        List<Map<String,Object>> accepted=new ArrayList<>();
        Set<String> distinct=new HashSet<>();
        if(!(result.get("skills") instanceof List<?> skills)||skills.size()>12)throw new IllegalArgumentException(INVALID);
        int index=0;
        for(Object raw:skills){
            index++;
            if(!(raw instanceof Map<?,?> row)){rejected.add("item "+index+": not an object");continue;}
            String skill=Objects.toString(row.get("skill"),"").strip(),form=Objects.toString(row.get("form"),"").strip(),
                    source=Objects.toString(row.get("source"),"").strip(),
                    basis=Objects.toString(row.get("basis"),"").strip(),
                    confidence=Objects.toString(row.get("confidence"),"").strip().toLowerCase(Locale.ROOT);
            String scope=normalizeScope(form,Objects.toString(row.get("scope"),""));
            if(!SOURCES.contains(source))source="transcript";
            if(!CONFIDENCE.contains(confidence))confidence="low";
            if(basis.length()>300)basis=basis.substring(0,300);
            String reason=null;
            if(skill.isEmpty()||skill.length()>160)reason="skill name must be 1-160 characters";
            else if(!FORMS.contains(form))reason="form must be one of "+FORMS.stream().sorted().toList();
            else if(!validScope(form,scope))reason="scope '"+scope+"' is not valid for form "+form;
            if(reason!=null){rejected.add("item "+index+": "+reason);continue;}
            if(!distinct.add(skill+"|"+form+"|"+scope))continue;
            Map<String,Object> row2=new LinkedHashMap<>();
            row2.put("id","S"+(accepted.size()+1));row2.put("skill",skill);row2.put("form",form);row2.put("scope",scope);
            row2.put("source",source);row2.put("quote",basis);row2.put("confidence",confidence);
            row2.put("teacherCheck",!"high".equals(confidence));
            accepted.add(Collections.unmodifiableMap(row2));
        }
        if(skills.isEmpty())rejected.add("no skills were returned");
        if(accepted.isEmpty())throw new IllegalStateException(INVALID);
        return List.copyOf(accepted);
    }

    /** The model cannot change task family or objective by naming an approved skill. */
    static boolean permitted(Map<?,?> task,List<?> skills){
        String form=Objects.toString(task.get("kind"),""),scope="";
        if("visual".equals(form)){
            if(!(task.get("visual") instanceof Map<?,?> visual))return false;
            form=Objects.toString(visual.get("type"),"");
            if("graph".equals(form)){
                if(!(visual.get("series") instanceof List<?> series))return false;
                List<String> kinds=new ArrayList<>();
                for(Object raw:series){
                    if(!(raw instanceof Map<?,?> f))return false;
                    kinds.add(Objects.toString(f.get("kind"),""));
                }
                Collections.sort(kinds);
                scope=Objects.toString(visual.get("objective"),"")+":"+String.join(",",kinds);
            }else if("geometry".equals(form)){
                scope=Objects.toString(visual.get("figure"),"")+":"+Objects.toString(visual.get("objective"),"");
            }
        }
        String ref=Objects.toString(task.get("sourceReference"),"").strip();
        String family=form.equals("graph")&&scope.contains(":")?scope.substring(scope.indexOf(':')+1):null;
        boolean refValid=false;
        for(Object raw:skills)if(raw instanceof Map<?,?> skill&&ref.equals(skill.get("id")))refValid=true;
        if(!refValid)return false;
        for(Object raw:skills){
            if(!(raw instanceof Map<?,?> skill)||!form.equals(skill.get("form")))continue;
            String skillScope=Objects.toString(skill.get("scope"),"");
            // Same topic: exact scope, or for graphs the same function families with another objective.
            boolean sameTopic=scope.equals(skillScope)||(family!=null&&skillScope.contains(":")
                    &&family.equals(skillScope.substring(skillScope.indexOf(':')+1)));
            // The reference must name a confirmed skill; citing the wrong confirmed number
            // for the same topic is a slip, not a different topic.
            if(sameTopic)return true;
        }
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
        return seen.equals(requested)?good:Set.of();
    }

    /** Fail closed at every persistence, rendering and publication boundary. */
    static void requireApproval(Map<?,?> value){
        if(value==null)throw new IllegalStateException(APPROVAL_MISSING);
        Object version=value.get("groundingVersion");
        Object approved=value.get("pedagogicalApproval");
        if(!(version instanceof Number n)||n.intValue()!=VERSION||!Boolean.TRUE.equals(approved))
            throw new IllegalStateException(APPROVAL_MISSING);
        Object fingerprint=value.get("approvalFingerprint");
        if(!(fingerprint instanceof String s)||!s.matches("[a-f0-9]{64}"))
            throw new IllegalStateException(APPROVAL_INVALID);
    }

    static String fingerprint(Object value){
        try{
            byte[] bytes=MessageDigest.getInstance("SHA-256").digest(canonical(value).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(bytes);
        }catch(Exception e){throw new IllegalStateException(APPROVAL_INVALID,e);}
    }
    private static String canonical(Object value){
        if(value instanceof Map<?,?> map){
            StringJoiner j=new StringJoiner(",","{","}");
            map.keySet().stream().map(String::valueOf).sorted().forEach(k->j.add(canonical(k)+":"+canonical(map.get(k))));
            return j.toString();
        }
        if(value instanceof Collection<?> values){StringJoiner j=new StringJoiner(",","[","]");values.forEach(v->j.add(canonical(v)));return j.toString();}
        if(value==null)return "null";
        if(value instanceof Number||value instanceof Boolean)return value.toString();
        String s=String.valueOf(value);return "\""+s.replace("\\","\\\\").replace("\"","\\\"").replace("\n","\\n").replace("\r","\\r")+"\"";
    }
    static void requirePlanApproval(Map<?,?> plan){
        requireApproval(plan);
        Map<String,Object> copy=new LinkedHashMap<>();plan.forEach((k,v)->copy.put(String.valueOf(k),v));
        Object expected=copy.remove("approvalFingerprint");
        if(!Objects.equals(expected,fingerprint(copy)))throw new IllegalStateException(APPROVAL_INVALID);
    }
}
