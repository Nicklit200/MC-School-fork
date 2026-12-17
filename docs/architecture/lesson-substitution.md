# Single-occurrence teacher substitution (draft)

## Implementation

- Admin lesson detail assigns or cancels one occurrence. Use exact sourceTeacherId,
  eventId and substituteTeacherId. No permanent student/group transfer.
- The canonical teacher and event ID remain the storage keys. The same classroom
  has a separate actual instructor. Do not copy rooms or update lesson_history.teacher_id.
- Only a future SCHEDULED classroom can be assigned. The target's saved timetable
  and active substitutions are checked for overlaps; simultaneous grants serialize
  on the teacher and occurrence. An assigned scheduled/live occurrence blocks normal
  roster changes and manual rescheduling/removal; calendar refresh preserves it.
- Teacher schedule lists incoming and outgoing substitutions. Incoming assignments
  allow opening the same classroom, adding a shared worksheet, and navigating the
  pupils' previous lesson history. Canonical worksheet, board and homework/skill
  storage are used; actual user identity is preserved for classroom actions.
- History permission is limited to the intersection of the assigned pupil snapshot
  and current roster, up to 24h after the scheduled end. Each read checks the grant.
  Historical group transcripts may include peers present in those lessons; no
  speaker-based redaction is claimed.

## MCH3

Discover `lesson_substitution` using list_site_functions and inspect
`lesson_substitution.grant` using get_site_function before executing.
Call execute_site_function with:

    functionId: lesson_substitution.grant
    arguments:
      sourceTeacherId: <original teacher UUID>
      eventId: <exact saved occurrence ID>
      body:
        substituteTeacherId: <active replacement teacher UUID>
    confirm: true
    idempotencyKey: <unique stable operation key>

Use `lesson_substitution.get` to verify the resulting assignment and
`lesson_substitution.revoke` to cancel before opening (same sourceTeacherId
and eventId, no body). Teachers use `substitution_preparation.list` and
`substitution_preparation.outgoing`. For each specified pupil use
`lesson_history.list`, `lesson_history.detail`, and paginated
`lesson_history.transcriptText` to read available automatic, manual, and PDF
transcript sources. ChatGPT with MCH3 can prepare the lesson from that history.
Embedded Kolyn historical retrieval is not included in this draft.

## Validation and release gate

Do not deploy until the Java backend compiles and the database integration suite
passes. Test ordinary and substituted individual and group classrooms, existing
board/ink and private PDF artifacts, exact roster and unchanged pupil entry links,
actual instructor presence, LiveKit/Soniox, end-of-lesson processing, cancellation,
reassignment, concurrency, connector admin permission, unrelated pupil denial,
expiry and teacher archival. Check permanent teacher/student transfer and
Google-calendar conflict edge cases and payroll counting before release.
TypeScript typecheck passed locally; new backend integration assertions have not
yet been executed. No production changes are implied by this draft.
