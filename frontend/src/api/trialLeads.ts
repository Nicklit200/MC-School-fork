import { getAccessToken } from './client';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1';

export type TrialLeadStatus =
  | 'NEW'
  | 'GRADE_SELECTED'
  | 'SCHOOL_SELECTED'
  | 'SUBJECT_SELECTED'
  | 'GOAL_SELECTED'
  | 'PRIORITY_SELECTED'
  | 'FORM_COMPLETED'
  | 'TEACHER_SELECTED'
  | 'CALENDAR_OPENED'
  | 'BOOKED'
  | 'CONTACTED'
  | 'QUALIFIED_LEAD'
  | 'CONTRACT'
  | 'NO_RESPONSE'
  | 'DECLINED';

export type TrialLead = {
  id: string;
  trackingToken: string;
  phone: string;
  grade?: string | null;
  schoolType?: string | null;
  subject?: string | null;
  goal?: string | null;
  priority?: string | null;
  teacherId?: string | null;
  teacherName?: string | null;
  source?: string | null;
  status: TrialLeadStatus;
  metaScheduleSentAt?: string | null;
  metaQualifiedLeadSentAt?: string | null;
  // Contract completion uses ConvertedLead until a paid purchase is recorded.
  metaPurchaseSentAt?: string | null;
  createdAt: string;
  updatedAt: string;
};


export type SiteVisit = {
  id: string;
  sessionId: string;
  countryCode?: string | null;
  path?: string | null;
  source?: string | null;
  referrer?: string | null;
  deviceType?: string | null;
  deviceModel?: string | null;
  osName?: string | null;
  osVersion?: string | null;
  browserName?: string | null;
  browserVersion?: string | null;
  screenSize?: string | null;
  viewportSize?: string | null;
  language?: string | null;
  userAgent?: string | null;
  funnelStage?: string | null;
  diagnosticStage?: string | null;
  grade?: string | null;
  schoolType?: string | null;
  subject?: string | null;
  goal?: string | null;
  priority?: string | null;
  firstInteractionLabel?: string | null;
  furthestSectionId?: string | null;
  furthestSectionLabel?: string | null;
  maxScrollPercent?: number | null;
  maxActiveSeconds?: number | null;
  clientError?: string | null;
  trialPageLoadedAt?: string | null;
  gradeOptionsVisibleAt?: string | null;
  firstInteractionAt?: string | null;
  firstScrollAt?: string | null;
  leadPhone?: string | null;
  leadStatus?: TrialLeadStatus | null;
  createdAt: string;
  updatedAt?: string | null;
};

export type FunnelAnalytics = {
  fromDate: string;
  toDate: string;
  timezone: string;
  totals: {
    visits: number;
    interactions: number;
    leads: number;
    bookings: number;
    contracts: number;
    interactionRatePct: number;
    leadConversionPct: number;
    bookingConversionPct: number;
    contractConversionPct: number;
    averageActiveSeconds?: number | null;
    averageActiveMinutes?: number | null;
  };
  funnel: Array<{
    stage: string;
    label: string;
    sessions: number;
    conversionFromVisitPct: number;
    conversionFromPreviousPct: number;
    dropOffFromPrevious: number;
  }>;
  stepTiming: Array<{
    stage: string;
    label: string;
    samples: number;
    averageSecondsToNext?: number | null;
    averageMinutesToNext?: number | null;
  }>;
  sources: Array<{
    source: string;
    visits: number;
    leads: number;
    bookings: number;
    contracts: number;
    leadConversionPct: number;
    bookingConversionPct: number;
    averageActiveSeconds?: number | null;
  }>;
  devices: Array<{
    device: string;
    visits: number;
    leads: number;
    bookings: number;
    contracts: number;
    leadConversionPct: number;
    bookingConversionPct: number;
    averageActiveSeconds?: number | null;
  }>;
  countries: Array<{
    countryCode: string;
    visits: number;
    leads: number;
    bookings: number;
    contracts: number;
    leadConversionPct: number;
    bookingConversionPct: number;
    averageActiveSeconds?: number | null;
  }>;
  recentVisits: Array<Record<string, unknown>>;
  measurementLimitations: string[];
};

function headers(): Record<string, string> {
  const token = getAccessToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const payload = text ? JSON.parse(text) : undefined;
  if (!response.ok) throw new Error(payload?.message ?? response.statusText);
  return payload as T;
}

export type WhatsappAttempt = {
  id: string;
  sessionId?: string | null;
  evidence: 'CLICK' | 'LEGACY_INTERACTION';
  decision: 'PENDING' | 'NO_MESSAGE' | 'CONFIRMED';
  createdAt: string;
  grade?: string | null;
  schoolType?: string | null;
  subject?: string | null;
  goal?: string | null;
  priority?: string | null;
  source?: string | null;
};
export type WhatsappConfirm = {
  attemptId?: string;
  sessionId?: string;
  phone: string;
  grade?: string;
  subject?: string;
  goal?: string;
  source?: string;
  createdAt?: string;
};
export const trialLeadsApi = {
  listWhatsappAttempts: async (): Promise<WhatsappAttempt[]> =>
    parse<WhatsappAttempt[]>(await fetch(`${BASE_URL}/admin/trial-leads/whatsapp-attempts`, { headers: headers() })),
  confirmWhatsapp: async (body: WhatsappConfirm): Promise<{id:string;created:boolean;status:TrialLeadStatus}> =>
    parse(await fetch(`${BASE_URL}/admin/trial-leads/whatsapp-confirm`, { method: 'POST', headers: headers(), body: JSON.stringify(body) })),
  rejectWhatsapp: async (id: string): Promise<void> => {
    await parse(await fetch(`${BASE_URL}/admin/trial-leads/whatsapp-attempts/${id}/reject`, { method: 'POST', headers: headers() }));
  },
  list: async (): Promise<TrialLead[]> => parse<TrialLead[]>(await fetch(`${BASE_URL}/admin/trial-leads`, { headers: headers() })),
  listVisits: async (): Promise<SiteVisit[]> => parse<SiteVisit[]>(await fetch(`${BASE_URL}/admin/site-visits`, { headers: headers() })),
  deleteVisit: async (id: string): Promise<void> => {
    await parse(await fetch(`${BASE_URL}/admin/site-visits/${id}`, {
      method: 'DELETE',
      headers: headers(),
    }));
  },
  funnelAnalytics: async (fromDate: string, toDate: string, recentLimit = 50): Promise<FunnelAnalytics> =>
    parse<FunnelAnalytics>(await fetch(
      `${BASE_URL}/admin/site-visits/analytics?fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}&recentLimit=${recentLimit}`,
      { headers: headers() },
    )),
  setStatus: async (id: string, status: TrialLeadStatus): Promise<void> => {
    await parse(await fetch(`${BASE_URL}/admin/trial-leads/${id}/status`, {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({ status }),
    }));
  },
  delete: async (id: string): Promise<void> => {
    await parse(await fetch(`${BASE_URL}/admin/trial-leads/${id}`, {
      method: 'DELETE',
      headers: headers(),
    }));
  },
};
