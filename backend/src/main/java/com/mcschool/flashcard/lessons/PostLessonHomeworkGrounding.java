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
    static Map<String,Object> schema(){
        Map<String,Object> str=Map.of("type","string");
        Map<String,Object> item=Map.of("type","object","additionalProperties",false,
                "properties",Map.of("skill",str,"form",Map.of("type","string","enum",FORMS.stream().sorted().toList()),
                        "scope",str,"source",Map.of("type","string","enum",SOURCES.stream().sorted().toList()),"quote",str),
                "required",List.of("skill","form","scope","source","quote"));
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

    /** Typography-insensitive text: quotes, dashes, ellipses, spacing and case. */
    static String normalizeText(String value){
        String s=Objects.toString(value,"").toLowerCase(Locale.ROOT);
        s=s.replaceAll("[\u00AB\u00BB\u201C\u201D\u201E\u201F\u2033\"]","\"");
        s=s.replaceAll("[\u2018\u2019\u201A\u201B\u0060\u00B4]","'");
        s=s.replaceAll("[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]","-");
        s=s.replace("\u2026","...");
        s=s.replaceAll("[\\s\u00A0\u2007\u202F]+"," ");
        return s.strip();
    }

    /**
     * The quote must still come from the evidence. Exact contiguous text matches after
     * typography normalization; an elided quote ("A ... B") matches when every fragment of
     * at least 12 characters appears in order. Invented wording is still rejected.
     */
    static boolean quoteFound(String quote,String evidence){
        String text=normalizeText(evidence),q=normalizeText(quote);
        q=q.replaceAll("^[\"'\\s.,:;-]+|[\"'\\s.,:;-]+$","");
        if(q.length()<12||text.isEmpty())return false;
        if(text.contains(q))return true;
        String[] fragments=q.split("\\s*\\.\\.\\.\\s*");
        if(fragments.length<2)return false;
        int from=0,matched=0;
        for(String raw:fragments){
            String fragment=raw.strip();
            if(fragment.isEmpty())continue;
            if(fragment.length()<12)return false;
            int at=text.indexOf(fragment,from);
            if(at<0)return false;
            from=at+fragment.length();matched++;
        }
        return matched>=2;
    }

    static List<Map<String,Object>> verify(Map<String,Object> result,Map<String,Object> evidence){
        return verify(result,evidence,new ArrayList<>());
    }

    /** Adds content-free rejection reasons so a single repair request can correct the format. */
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
                    quote=Objects.toString(row.get("quote"),"").strip();
            String scope=normalizeScope(form,Objects.toString(row.get("scope"),""));
            String reason=null;
            if(skill.isEmpty()||skill.length()>160)reason="skill name must be 1-160 characters";
            else if(!FORMS.contains(form))reason="form must be one of "+FORMS.stream().sorted().toList();
            else if(!validScope(form,scope))reason="scope '"+scope+"' is not valid for form "+form;
            else if(!SOURCES.contains(source))reason="source must be one of "+SOURCES.stream().sorted().toList();
            else if(quote.length()<12||quote.length()>800)reason="quote must be 12-800 characters";
            else if(!quoteFound(quote,Objects.toString(evidence.get(source),"")))
                reason="quote was not found in "+source+"; copy the words exactly from that source";
            if(reason!=null){rejected.add("item "+index+": "+reason);continue;}
            if(!distinct.add(skill+"|"+form+"|"+scope))continue;
            accepted.add(Map.of("id","S"+(accepted.size()+1),"skill",skill,"form",form,"scope",scope,"source",source,"quote",quote));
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
        for(Object raw:skills)
            if(raw instanceof Map<?,?> skill&&form.equals(skill.get("form"))&&scope.equals(skill.get("scope"))
                    &&ref.equals(skill.get("id")))return true;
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
