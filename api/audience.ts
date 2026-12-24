// GET/POST /api/audience — Kênh câu hỏi khán giả dự phòng (hữu ích khi live Facebook cá nhân hoặc Podcast riêng)
// Lưu tạm trên bộ nhớ instance Serverless (nếu cần đồng bộ vĩnh viễn đa vùng, có thể gắn thêm Firebase/Supabase REST sau).
interface QueueMsg {
  id: string;
  room: string;
  author: string;
  text: string;
  platform: 'web';
  timestamp: number;
}

const g = globalThis as any;
if (!Array.isArray(g.__PODCAST_AUDIENCE_QUEUE__)) {
  g.__PODCAST_AUDIENCE_QUEUE__ = [];
}
const store: QueueMsg[] = g.__PODCAST_AUDIENCE_QUEUE__;

export default function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST') {
    const author = String(req.body?.author || 'Khán giả').trim().slice(0, 48);
    const text = String(req.body?.text || '').trim().slice(0, 320);
    const room = String(req.body?.room || 'default').trim().slice(0, 48);
    if (!text) return res.status(400).json({ error: 'Nội dung câu hỏi trống.' });

    const msg: QueueMsg = {
      id: `web_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      room,
      author: author || 'Khán giả',
      text,
      platform: 'web',
      timestamp: Date.now(),
    };
    store.push(msg);
    if (store.length > 200) store.splice(0, store.length - 200);
    return res.status(200).json({ ok: true, comment: msg });
  }

  if (req.method === 'GET') {
    const room = String(req.query?.room || 'default').trim();
    const since = Number(req.query?.since || 0);
    const comments = store.filter((m) => m.room === room && m.timestamp > since);
    return res.status(200).json({ comments });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
