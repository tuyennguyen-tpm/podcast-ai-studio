// POST /api/facebook-chat — Đọc bình luận trực tiếp từ Facebook Fanpage Live (Graph API)
export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const accessToken = (process.env.FB_PAGE_ACCESS_TOKEN || req.body?.accessToken || '').trim();
  const liveVideoId = String(req.body?.liveVideoId || '').trim();

  if (!accessToken) {
    return res.status(400).json({ error: 'Chưa có Facebook Page Access Token (cài FB_PAGE_ACCESS_TOKEN trên Vercel hoặc nhập trong Cài đặt).' });
  }
  if (!liveVideoId) {
    return res.status(400).json({ error: 'Thiếu ID Video Live Facebook Fanpage.' });
  }

  try {
    const url = new URL(`https://graph.facebook.com/v21.0/${encodeURIComponent(liveVideoId)}/comments`);
    url.searchParams.set('order', 'reverse_chronological');
    url.searchParams.set('limit', '25');
    url.searchParams.set('fields', 'id,message,from,created_time');
    url.searchParams.set('access_token', accessToken);

    const fbRes = await fetch(url.toString());
    if (!fbRes.ok) {
      const txt = await fbRes.text().catch(() => '');
      return res.status(fbRes.status).json({ error: `Facebook API lỗi (${fbRes.status}): ${txt.slice(0, 180)}` });
    }
    const data: any = await fbRes.json();
    const list = Array.isArray(data?.data) ? data.data : [];
    const comments = list
      .reverse()
      .map((c: any) => ({
        id: `fb_${c.id}`,
        author: String(c.from?.name || 'Khán giả Facebook'),
        text: String(c.message || '').trim(),
        platform: 'facebook',
        timestamp: Date.parse(c.created_time || '') || Date.now(),
      }))
      .filter((c: any) => c.text);

    return res.status(200).json({ comments });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Lỗi đọc bình luận Facebook Live.' });
  }
}
