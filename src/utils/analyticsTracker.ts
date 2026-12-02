import { getAuthHeaders } from './authHeaders';

const SESSION_KEY = 'mywp_analytics_sid';

export function getAnalyticsSessionId(): string {
  if (typeof window === 'undefined') return 'ssr';
  try {
    let sid = sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = `sid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return 'anon';
  }
}

export type ClientAnalyticsEventType =
  | 'page_view'
  | 'wallpaper_view'
  | 'wallpaper_download'
  | 'search'
  | 'tool_open'
  | 'wallscan_search'
  | 'wallscan_download'
  | 'ai_generate'
  | 'collection_create';

export interface TrackEventPayload {
  eventType: ClientAnalyticsEventType;
  targetId?: string | null;
  targetLabel?: string | null;
  meta?: Record<string, unknown> | null;
  path?: string | null;
  referrer?: string | null;
}

let lastPageViewKey = '';
let lastPageViewTs = 0;

export function trackAnalyticsEvent(payload: TrackEventPayload): void {
  if (typeof window === 'undefined') return;

  const cleanPath =
    payload.path !== undefined && payload.path !== null
      ? payload.path
      : `${window.location.pathname}${window.location.search ? '' : ''}`;

  if (payload.eventType === 'page_view') {
    const key = `${cleanPath}|${payload.targetLabel || ''}`;
    const now = Date.now();
    if (key === lastPageViewKey && now - lastPageViewTs < 2500) {
      return;
    }
    lastPageViewKey = key;
    lastPageViewTs = now;
  }

  try {
    const body = JSON.stringify({
      eventType: payload.eventType,
      targetId: payload.targetId ?? null,
      targetLabel: payload.targetLabel ?? null,
      meta: payload.meta ?? null,
      path: cleanPath,
      referrer:
        payload.referrer !== undefined
          ? payload.referrer
          : document.referrer || null,
      sessionId: getAnalyticsSessionId(),
    });

    fetch('/api/analytics/event', {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body,
    }).catch(() => {});
  } catch {
    // Non-blocking telemetry: ignore network or storage failures
  }
}
