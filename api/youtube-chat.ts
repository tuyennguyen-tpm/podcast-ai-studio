// POST /api/youtube-chat — Đọc bình luận trực tiếp từ YouTube Live (API chính thức YouTube Data API v3)
function extractVideoId(input: string): string {
  const s = (input || '').trim();
  if (!s) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.searchParams.get('v')) return u.searchParams.get('v') || '';
    const liveMatch = u.pathname.match(/\/live\/([a-zA-Z0-9_-]{11})/);
    if (liveMatch) return liveMatch[1];
    const shortMatch = u.pathname.match(/\/([a-zA-Z0-9_-]{11})$/);
    if (shortMatch && u.hostname.includes('youtu.be')) return shortMatch[1];
  } catch {
    // ignore
  }
  return '';
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = (process.env.YOUTUBE_API_KEY || req.body?.apiKey || '').trim();
  if (!apiKey) {
    return res.status(400).json({ error: 'Chưa có YouTube API Key (cài YOUTUBE_API_KEY trên Vercel hoặc nhập trong Cài đặt).' });
  }

  try {
    let liveChatId = String(req.body?.liveChatId || '').trim();
    const pageToken = String(req.body?.pageToken || '').trim();

    if (!liveChatId) {
      const videoId = extractVideoId(String(req.body?.videoUrl || ''));
      if (!videoId) {
        return res.status(400).json({ error: 'Link hoặc mã Video YouTube Live không hợp lệ.' });
      }
      const vidRes = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`
      );
      if (!vidRes.ok) {
        const txt = await vidRes.text().catch(() => '');
        return res.status(vidRes.status).json({ error: `YouTube API lỗi (${vidRes.status}): ${txt.slice(0, 160)}` });
      }
      const vidData: any = await vidRes.json();
      liveChatId = vidData?.items?.[0]?.liveStreamingDetails?.activeLiveChatId || '';
      if (!liveChatId) {
        return res.status(404).json({ error: 'Video này hiện chưa phát trực tiếp hoặc đã tắt khung chat.' });
      }
    }

    const chatUrl = new URL('https://www.googleapis.com/youtube/v3/liveChat/messages');
    chatUrl.searchParams.set('liveChatId', liveChatId);
    chatUrl.searchParams.set('part', 'snippet,authorDetails');
    chatUrl.searchParams.set('maxResults', '40');
    chatUrl.searchParams.set('key', apiKey);
    if (pageToken) chatUrl.searchParams.set('pageToken', pageToken);

    const chatRes = await fetch(chatUrl.toString());
    if (!chatRes.ok) {
      const txt = await chatRes.text().catch(() => '');
      return res.status(chatRes.status).json({ error: `YouTube Chat lỗi (${chatRes.status}): ${txt.slice(0, 160)}` });
    }

    const chatData: any = await chatRes.json();
    const items = Array.isArray(chatData?.items) ? chatData.items : [];
    const comments = items
      .map((it: any) => ({
        id: String(it.id || ''),
        author: String(it.authorDetails?.displayName || 'Khán giả YouTube'),
        text: String(it.snippet?.displayMessage || '').trim(),
        platform: 'youtube',
        timestamp: Date.parse(it.snippet?.publishedAt || '') || Date.now(),
      }))
      .filter((c: any) => c.id && c.text);

    return res.status(200).json({
      liveChatId,
      nextPageToken: chatData?.nextPageToken || '',
      pollingIntervalMillis: Math.max(4000, Number(chatData?.pollingIntervalMillis) || 5000),
      comments,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Lỗi đọc bình luận YouTube Live.' });
  }
}
