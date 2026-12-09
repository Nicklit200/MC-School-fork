import { request } from './client';
import type { User } from './types';

export interface TrialGuestInvitation {
  title: string;
  startsAt: string;
  endsAt: string;
  canJoin: boolean;
  claimed: boolean;
}

export interface TrialGuestJoined {
  classId: string;
  auth: {
    accessToken: string;
    tokenType: string;
    expiresAt: string;
    user: User;
  };
}

export const trialInvitationsApi = {
  listMine: () => request<string[]>('GET', '/trial-invitations'),
  issue: (eventId: string) =>
    request<{ token: string; classId: string; expiresAt: string }>(
      'POST', '/trial-invitations/' + encodeURIComponent(eventId)),
  revoke: (eventId: string) =>
    request<void>('DELETE', '/trial-invitations/' + encodeURIComponent(eventId)),
  info: (token: string) =>
    request<TrialGuestInvitation>('GET', '/public/trial-invitations/' + encodeURIComponent(token)),
  join: (token: string, name: string, grade?: number) =>
    request<TrialGuestJoined>('POST', '/public/trial-invitations/' + encodeURIComponent(token) + '/join',
      grade ? { name, grade } : { name }),
  report: (eventId: string) =>
    request<TrialLessonReport>('GET', '/trial-invitations/' + encodeURIComponent(eventId) + '/report'),
  setGrade: (eventId: string, grade: number) =>
    request<TrialLessonReport>('PUT', '/trial-invitations/' + encodeURIComponent(eventId) + '/report/grade', { grade }),
  createManual: (eventId: string, name: string, grade: number) =>
    request<TrialLessonReport>('POST', '/trial-invitations/' + encodeURIComponent(eventId) + '/report/manual', { name, grade }),
  manualSkills: (eventId: string) =>
    request<ManualTrialSkills>('GET', '/trial-invitations/' + encodeURIComponent(eventId) + '/report/manual/skills'),
  saveManualSkill: (eventId: string, body: ManualSkillRequest) =>
    request<TrialLessonReport>('PUT', '/trial-invitations/' + encodeURIComponent(eventId) + '/report/manual/skill', body),
  revokeParentLink: (eventId: string) =>
    request<void>('DELETE', '/trial-invitations/' + encodeURIComponent(eventId) + '/report/parent-share'),
  parentShare: (eventId: string) =>
    request<{ token: string }>('POST', '/trial-invitations/' + encodeURIComponent(eventId) + '/report/parent-share'),
};

export type TrialReviewState = 'NOT_ENDED' | 'QUEUED' | 'RECORDED' | 'NO_EVIDENCE' | 'NO_BOARD' | 'ERROR';

export interface TrialLessonReport {
  guestJoined: boolean;
  guestName: string | null;
  grade: number | null;
  boardId: string | null;
  review: TrialReviewState;
  observations: number;
  manualAvailable?: boolean;
  manualDiagnostic?: boolean;
  guestId?: string | null;
}

export interface ManualTrialSkills {
  boardId: string;
  skills: { skillId: string; title: string; de: string; mastery: number | null }[];
}

export interface ManualSkillRequest {
  boardId: string;
  skillId: string;
  mastery: number;
  explanation: string;
  observationKey: string;
}
