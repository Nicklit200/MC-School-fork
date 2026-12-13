-- Visual self-check of a generated app: one picture of the first frame is compared with the teacher's request.
-- NULL means not reviewed yet. RUNNING, OK, WRONG, ERROR or SKIPPED afterwards; the first claim decides.
ALTER TABLE kolyn_generated_app_versions ADD COLUMN review_status varchar(16);
ALTER TABLE kolyn_generated_app_versions ADD COLUMN review_report text;
