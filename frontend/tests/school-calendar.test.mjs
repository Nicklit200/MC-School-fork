import test from "node:test";
import assert from "node:assert/strict";
import {
  schoolCalendarNodeId, defaultSchoolProfile, savedSchoolCalendar,
  emptySchoolCalendar, validateSchoolCalendar, calendarSectionSkills, collectMonthSkills
} from "../public/skills-board/school-calendar.js";

const board = {
  grade:6, nodes:[
    {id:"topic-4",kind:"topic",title:"Ganze Zahlen"},
    {id:"skill-4-1",kind:"skill",title:"Negative Zahlen"},
    {id:"skill-4-2",kind:"skill",title:"Betrag",schoolTypes:["GYMNASIUM"]},
    {id:"skill-4-3",kind:"skill",title:"Archiviert",archived:true},
    {id:"topic-7",kind:"topic",title:"Brüche"},
    {id:"skill-7-1",kind:"skill",title:"Bruchteile"}
  ],
  edges:[
    {id:"e1",source:"topic-4",target:"skill-4-1",kind:"contains"},
    {id:"e2",source:"topic-4",target:"skill-4-2",kind:"contains"},
    {id:"e3",source:"topic-4",target:"skill-4-3",kind:"contains"},
    {id:"e4",source:"topic-7",target:"skill-7-1",kind:"contains"}
  ]
};
function sample() {
  const plan = emptySchoolCalendar("WIRTSCHAFTSSCHULE",6,"vierstufig");
  plan.status="EXAMPLE_NOT_SCHOOL_CONFIRMED";
  plan.sourceLabel="Example 2019/20";
  plan.months=[{month:11,weeks:"KW 45–48",note:"Illustrative",
    topics:[{name:"Ganze Zahlen",boardTopicId:"topic-4",skillIds:["skill-4-1"]}],
    skillIds:["skill-4-1"]}];
  return plan;
}
test("calendar IDs are stable and school-profile specific",()=>{
  assert.equal(defaultSchoolProfile("WIRTSCHAFTSSCHULE"),"vierstufig");
  assert.equal(schoolCalendarNodeId("WIRTSCHAFTSSCHULE",6,"vierstufig"),
    "school_calendar_wirtschaftsschule_6_vierstufig");
  assert.notEqual(schoolCalendarNodeId("WIRTSCHAFTSSCHULE",6,"zweistufig"),
    schoolCalendarNodeId("WIRTSCHAFTSSCHULE",6,"vierstufig"));
});
test("valid example references existing skill topics, not mastery",()=>{
  assert.equal(validateSchoolCalendar(sample(),board),true);
  const plan=sample();
  const withNote={...board,nodes:[
    ...board.nodes,{id:schoolCalendarNodeId(plan.schoolType,plan.grade,plan.profile),
      kind:"note",description:JSON.stringify(plan)}]};
  assert.deepEqual(savedSchoolCalendar(withNote,"WIRTSCHAFTSSCHULE","vierstufig"),plan);
  assert.equal(savedSchoolCalendar(withNote,"REALSCHULE","allgemein"),null);
  assert.equal(withNote.nodes[0].id,"topic-4");
});
test("reject invalid month, unknown skill and missing school confirmation",()=>{
  const duplicate=sample();duplicate.months.push({...duplicate.months[0]});
  assert.throws(()=>validateSchoolCalendar(duplicate,board),/месяц/i);
  const unknown=sample();unknown.months[0].topics[0].boardTopicId="not-real";
  assert.throws(()=>validateSchoolCalendar(unknown,board),/раздел/i);
  const fake=sample();fake.status="SCHOOL_CONFIRMED";fake.sourceLabel="";
  assert.throws(()=>validateSchoolCalendar(fake,board),/подтверждённого/i);
});
test("corrupt notes never break skills map",()=>{
  const corrupt={...board,nodes:[...board.nodes,
    {id:"school_calendar_wirtschaftsschule_6_vierstufig",
      kind:"note",description:"{broken"}]};
  assert.equal(savedSchoolCalendar(corrupt,"WIRTSCHAFTSSCHULE","vierstufig"),null);
});
test("a section offers only its active skills for this school type",()=>{
  assert.deepEqual(calendarSectionSkills(board,"topic-4","WIRTSCHAFTSSCHULE").map(n=>n.id),["skill-4-1"]);
  assert.deepEqual(calendarSectionSkills(board,"topic-4","GYMNASIUM").map(n=>n.id),["skill-4-1","skill-4-2"]);
});
test("the month lists exactly the skills of its topics",()=>{
  const record={month:11,topics:[
    {name:"A",boardTopicId:"topic-4",skillIds:["skill-4-1"]},
    {name:"B",boardTopicId:"topic-7",skillIds:["skill-7-1"]},
    {name:"C",boardTopicId:"topic-4",skillIds:["skill-4-1"]}],
    skillIds:["old"],unmappedTopics:["x"]};
  collectMonthSkills(record);
  assert.deepEqual(record.skillIds,["skill-4-1","skill-7-1"]);
  assert.equal(record.unmappedTopics,undefined);
});
test("a topic without a section or its own skills cannot be saved",()=>{
  const unlinked=sample();unlinked.months[0].topics[0].boardTopicId=null;
  assert.throws(()=>validateSchoolCalendar(unlinked,board),/не привязана/);
  const empty=sample();empty.months[0].topics[0].skillIds=[];empty.months[0].skillIds=[];
  assert.throws(()=>validateSchoolCalendar(empty,board),/отметьте навыки/);
  const foreign=sample();foreign.months[0].topics[0].skillIds=["skill-7-1"];foreign.months[0].skillIds=["skill-7-1"];
  assert.throws(()=>validateSchoolCalendar(foreign,board),/не из её раздела/);
  const otherSchool=sample();otherSchool.months[0].topics[0].skillIds=["skill-4-2"];otherSchool.months[0].skillIds=["skill-4-2"];
  assert.throws(()=>validateSchoolCalendar(otherSchool,board),/не из её раздела/);
  const stale=sample();stale.months[0].skillIds=["skill-7-1"];
  assert.throws(()=>validateSchoolCalendar(stale,board),/не совпадает/);
  const noTopics=sample();noTopics.months[0].topics=[];noTopics.months[0].skillIds=[];
  assert.throws(()=>validateSchoolCalendar(noTopics,board),/хотя бы одну тему/);
});
