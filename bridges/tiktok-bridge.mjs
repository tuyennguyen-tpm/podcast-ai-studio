import { WebSocketServer } from 'ws';
import { TikTokLiveConnection } from 'tiktok-live-connector';

const username = (process.argv[2] || '').replace(/^@/, '').trim();
const port = Number(process.env.PORT || 8765);

if (!username) {
  console.log('Cach dung: node tiktok-bridge.mjs <ten_kenh_tiktok>');
  process.exit(1);
}

const wss = new WebSocketServer({ port });
const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log(`[Studio] Da ket noi (${clients.size} tab dang mo).`);
  ws.on('close', () => clients.delete(ws));
});

const broadcast = (payload) => {
  const json = JSON.stringify(payload);
  for (const ws of clients) {
    if (ws.readyState === 1) ws.send(json);
  }
};

console.log(`[TikTok Bridge] Dang mo WebSocket tai ws://localhost:${port}`);
console.log(`[TikTok Bridge] Dang ket noi phong live cua @${username}...`);

const conn = new TikTokLiveConnection(username);

conn
  .connect()
  .then((state) => {
    console.log(`[TikTok Bridge] DA KET NOI! Room ID: ${state.roomId}`);
  })
  .catch((err) => {
    console.error('[TikTok Bridge] Khong ket noi duoc (kiem tra kenh da bat Live chua):', err?.message || err);
  });

conn.on('chat', (data) => {
  const author = data?.nickname || data?.uniqueId || 'Khach TikTok';
  const text = String(data?.comment || '').trim();
  if (!text) return;
  console.log(`💬 ${author}: ${text}`);
  broadcast({
    id: `tt_${data?.msgId || Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    author,
    text,
    platform: 'tiktok',
    timestamp: Date.now(),
  });
});

conn.on('disconnected', () => {
  console.log('[TikTok Bridge] Da ngat ket noi khoi TikTok Live.');
});
