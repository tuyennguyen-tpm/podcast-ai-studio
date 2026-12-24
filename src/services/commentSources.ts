import type { AudienceComment } from '../types';

const BANNED_PATTERNS = [
  /địt|đụ|lồn|cặc|buồi|đéo|vãi lồn|óc chó|súc vật/i,
  /(https?:\/\/[^\s]+)/i,
  /(zalo\s*\d{8,}|0\d{9}\s*ib|lừa đảo)/i,
];

/**
 * Lọc spam, đường link rác, nội dung phản cảm & câu quá ngắn vô nghĩa trước khi MC đọc lên sóng.
 */
export function isCleanComment(text: string): boolean {
  const s = (text || '').trim();
  if (s.length < 2 || s.length > 320) return false;
  if (/^[\p{Emoji}\s.,!?]+$/u.test(s)) return false;
  return !BANNED_PATTERNS.some((re) => re.test(s));
}

export async function fetchYoutubeComments(params: {
  videoUrl: string;
  apiKey?: string;
  liveChatId?: string;
  pageToken?: string;
}): Promise<{
  comments: AudienceComment[];
  liveChatId: string;
  nextPageToken: string;
  pollingIntervalMillis: number;
  error?: string;
}> {
  try {
    const res = await fetch('/api/youtube-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        comments: [],
        liveChatId: params.liveChatId || '',
        nextPageToken: params.pageToken || '',
        pollingIntervalMillis: 8000,
        error: data?.error || `YouTube lỗi (${res.status})`,
      };
    }
    return {
      comments: Array.isArray(data.comments) ? data.comments : [],
      liveChatId: data.liveChatId || '',
      nextPageToken: data.nextPageToken || '',
      pollingIntervalMillis: data.pollingIntervalMillis || 5000,
    };
  } catch (err: any) {
    return {
      comments: [],
      liveChatId: params.liveChatId || '',
      nextPageToken: params.pageToken || '',
      pollingIntervalMillis: 8000,
      error: err?.message || 'Không gọi được API YouTube Live.',
    };
  }
}

export async function fetchFacebookComments(params: {
  liveVideoId: string;
  accessToken?: string;
}): Promise<{ comments: AudienceComment[]; error?: string }> {
  try {
    const res = await fetch('/api/facebook-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { comments: [], error: data?.error || `Facebook lỗi (${res.status})` };
    }
    return { comments: Array.isArray(data.comments) ? data.comments : [] };
  } catch (err: any) {
    return { comments: [], error: err?.message || 'Không gọi được API Facebook Live.' };
  }
}

export async function fetchWebAudienceComments(
  room: string,
  since: number
): Promise<AudienceComment[]> {
  try {
    const res = await fetch(`/api/audience?room=${encodeURIComponent(room)}&since=${since}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.comments) ? data.comments : [];
  } catch {
    return [];
  }
}

export async function submitWebAudienceComment(
  room: string,
  author: string,
  text: string
): Promise<{ ok: boolean; comment?: AudienceComment; error?: string }> {
  // Gửi đồng thời qua BroadcastChannel để test tức thì trên cùng 1 máy tính (2 tab)
  const localMsg: AudienceComment = {
    id: `web_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    author: author.trim() || 'Khán giả',
    text: text.trim(),
    platform: 'web',
    timestamp: Date.now(),
  };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(`ai_live_studio_audience_${room}`);
      ch.postMessage(localMsg);
      ch.close();
    }
  } catch {}

  try {
    const res = await fetch('/api/audience', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room, author, text }),
    });
    if (res.ok) {
      const data = await res.json();
      return { ok: true, comment: data.comment || localMsg };
    }
  } catch {
    // fallback local BroadcastChannel
  }
  return { ok: true, comment: localMsg };
}
