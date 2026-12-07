// Native parent screens read the same authenticated JSON API as the website.
// Only data crosses the network; the screens themselves ship inside the app.

export type HomeworkStatus = {
  homeworkId: string; startDate: string; hasWorksheet: boolean; filename: string | null;
  submitted: boolean; submittedAt: string | null; deadlineAt: string; overdue: boolean;
  submittedLate: boolean; totalCards: number; learnedCards: number;
};

export type ChildStatus = {
  studentId: string; studentName: string; homeworkAssignedToday: number;
  homeworkCompletedToday: number; homeworkOpenToday: number; cardsDueToday: number;
  homeworks: HomeworkStatus[];
};

export type SkillChange = {
  skillId: string; skillTitle: string; previous: number | null; current: number;
  changedAt: string; sourceType: string; explanation: string; excerpt: string | null;
};

export type SkillsDashboard = {
  studentId: string; studentName: string; grade: number | null; boardId: string | null;
  boardTitle: string | null; confirmedPercent: number | null; assessedSkills: number;
  totalSkills: number; updatedAt: string | null;
  topics: { id: string; title: string; totalSkills: number; assessedSkills: number;
    averagePercent: number | null; confirmedPercent: number }[];
  skills: { id: string; title: string; germanTitle: string | null; topicId: string | null;
    mastery: number | null; updatedAt: string | null }[];
  lessonProgress: { lessonId: string; lessonTitle: string; endedAt: string;
    confirmedPercent: number | null; assessedSkills: number; changes: SkillChange[] }[];
  lessons: { id: string; title: string; endedAt: string; summary: string | null }[];
};

export type ChatMessage = {
  id: string; studentId: string; senderId: string; senderName: string; senderRole: string;
  text: string | null; hasImage: boolean; createdAt: string;
};

export class SessionExpired extends Error {
  constructor() { super('Session expired'); this.name = 'SessionExpired'; }
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); this.name = 'ApiError'; }
}

const TIMEOUT_MS = 10000;

export function createParentApi(apiBase: string, token: string, fetcher: typeof fetch = fetch) {
  async function call<T>(method: 'GET' | 'POST', path: string, body?: FormData): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetcher(apiBase + path, {
        method, body, signal: controller.signal,
        headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      });
      if (response.status === 401) throw new SessionExpired();
      const text = await response.text();
      let payload: any;
      try { payload = text ? JSON.parse(text) : undefined; } catch { payload = undefined; }
      if (!response.ok) throw new ApiError(payload?.message ?? 'HTTP ' + response.status, response.status);
      return payload as T;
    } finally {
      clearTimeout(timer);
    }
  }
  const id = encodeURIComponent;
  return {
    children: () => call<ChildStatus[]>('GET', '/parent/children'),
    skills: (studentId: string) => call<SkillsDashboard>('GET', `/parent/children/${id(studentId)}/skills`),
    messages: (studentId: string) => call<ChatMessage[]>('GET', `/students/${id(studentId)}/messages`),
    send: (studentId: string, text: string) => {
      const form = new FormData();
      form.append('text', text.trim());
      return call<ChatMessage>('POST', `/students/${id(studentId)}/messages`, form);
    },
  };
}

export type ParentApi = ReturnType<typeof createParentApi>;
