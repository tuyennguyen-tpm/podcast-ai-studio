// POST /api/simli-token — Cấp session_token & ICE servers Simli v3 mà KHÔNG lộ SIMLI_API_KEY ra trình duyệt!
export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const requiredPin = (process.env.HOST_PIN || '').trim();
  const providedPin = String(req.body?.hostPin || req.headers['x-host-pin'] || '').trim();
  if (requiredPin && providedPin !== requiredPin) {
    return res.status(401).json({ error: 'Sai mã khóa Host.' });
  }

  const apiKey = (process.env.SIMLI_API_KEY || '').trim();
  const faceId = String(req.body?.faceId || process.env.SIMLI_FACE_ID || '').trim();

  if (!apiKey) {
    return res.status(400).json({ error: 'Chưa cài SIMLI_API_KEY trên Vercel Environment Variables.' });
  }
  if (!faceId) {
    return res.status(400).json({ error: 'Thiếu Simli Face ID.' });
  }

  try {
    const tokenRes = await fetch('https://api.simli.ai/compose/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-simli-api-key': apiKey,
      },
      body: JSON.stringify({
        faceId,
        handleSilence: true,
        maxSessionLength: 1800,
        maxIdleTime: 240,
      }),
    });

    if (!tokenRes.ok) {
      const txt = await tokenRes.text().catch(() => '');
      return res.status(tokenRes.status).json({
        error: `Simli từ chối (${tokenRes.status}): ${txt.slice(0, 180)}`,
      });
    }

    const tokenJson = (await tokenRes.json()) as { session_token?: string };
    let iceServers: any[] = [{ urls: ['stun:stun.l.google.com:19302'] }];

    try {
      const iceRes = await fetch('https://api.simli.ai/compose/ice', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'x-simli-api-key': apiKey,
        },
      });
      if (iceRes.ok) {
        const parsed = await iceRes.json();
        if (Array.isArray(parsed) && parsed.length > 0) {
          iceServers = parsed;
        }
      }
    } catch {
      // Fallback STUN mặc định
    }

    return res.status(200).json({
      session_token: tokenJson.session_token,
      iceServers,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Lỗi máy chủ khi gọi Simli.' });
  }
}
