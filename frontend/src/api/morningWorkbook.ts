import { request } from './client';

export type MorningWorkbookSetting = {
  studentId: string;
  studentName: string;
  /** false: the 09:00 job does not generate a personal workbook for this pupil. */
  autoGenerate: boolean;
};

export const morningWorkbookApi = {
  list: () => request<MorningWorkbookSetting[]>('GET', '/morning-workbook/students'),
  get: (studentId: string) =>
    request<MorningWorkbookSetting>('GET', `/morning-workbook/students/${encodeURIComponent(studentId)}`),
  update: (studentId: string, autoGenerate: boolean) =>
    request<MorningWorkbookSetting>('PUT', `/morning-workbook/students/${encodeURIComponent(studentId)}`, { autoGenerate }),
};
