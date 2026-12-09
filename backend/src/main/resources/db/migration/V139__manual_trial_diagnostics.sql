-- Staff-created diagnostic profiles are distinct from redeemed trial invitations.
-- No classroom claim, admission or attendance is created.
ALTER TABLE trial_lesson_invitations
  ADD COLUMN manual_guest_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD CONSTRAINT trial_invitation_single_guest
    CHECK (guest_user_id IS NULL OR manual_guest_user_id IS NULL);
CREATE UNIQUE INDEX trial_invitation_manual_guest_idx
  ON trial_lesson_invitations(manual_guest_user_id) WHERE manual_guest_user_id IS NOT NULL;
