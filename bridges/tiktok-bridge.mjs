import { WebSocketServer } from 'ws';
import { TikTokLiveConnection } from 'tiktok-live-connector';

const initialUsername = (process.argv[2] || '').replace(/^@/, '').trim();
const port = Number(process.env.PORT || 8765);

const wss = new WebSocketServer({ port });
const clients = new Set();

let currentConn = null;
let currentUsername = '';
let lastStatus = {
  type: 'status',
  status: 'waiting',
  username: '',
  detail: 'San sang - Hay nhap ID kenh TikTok ngay tren trang web AI Live Studio!',
};

const broadcast = (payload) => {
  const json = JSON.stringify(payload);
  for (const ws of clients) {
    if (ws.readyState === 1) ws.send(json);
  }
};

const setStatus = (status, username, detail) => {
  lastStatus = { type: 'status', status, username, detail };
  broadcast(lastStatus);
};

const disconnectCurrent = () => {
  if (currentConn) {
    try {
      currentConn.removeAllListeners();
      currentConn.disconnect();
    } catch {}
    currentConn = null;
  }
  currentUsername = '';
};

const connectToChannel = (rawName) => {
  const username = String(rawName || '').replace(/^@/, '').trim();
  if (!username) {
    disconnectCurrent();
    setStatus('waiting', '', 'Chua nhap ID kenh TikTok');
    return;
  }

  disconnectCurrent();
  currentUsername = username;
  console.log(`[TikTok Bridge] Dang ket noi phong live cua @${username}...`);
  setStatus('connecting', username, `Dang ket noi @${username}...`);

  const conn = new TikTokLiveConnection(username);
  currentConn = conn;

  conn
    .connect()
    .then((state) => {
      if (currentConn !== conn) return;
      console.log(`[TikTok Bridge] DA KET NOI @${username}! Room ID: ${state.roomId}`);
      setStatus('connected', username, `Dang hut @${username}`);
    })
    .catch((err) => {
      if (currentConn !== conn) return;
      const msg = String(err?.message || err || '');
      const friendly = /isn't online|offline/i.test(msg)
        ? `Kenh @${username} chua bat LIVE`
        : `Loi ket noi @${username}: ${msg.slice(0, 80)}`;
      console.error(`[TikTok Bridge] ${friendly}`);
      setStatus('error', username, friendly);
    });

  conn.on('chat', (data) => {
    if (currentConn !== conn) return;
    const author = data?.nickname || data?.uniqueId || 'Khach TikTok';
    const text = String(data?.comment || '').trim();
    if (!text) return;
    console.log(`💬 [${username}] ${author}: ${text}`);
    broadcast({
      id: `tt_${data?.msgId || Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      author,
      text,
      platform: 'tiktok',
      timestamp: Date.now(),
    });
  });

  conn.on('disconnected', () => {
    if (currentConn !== conn) return;
    console.log(`[TikTok Bridge] Da ngat ket noi khoi @${username}.`);
    setStatus('waiting', username, `Da ngat ket noi @${username}`);
  });
};

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log(`[Studio] Web da ket noi (${clients.size} tab).`);
  ws.send(JSON.stringify(lastStatus));

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw || '{}'));
      if (msg?.action === 'connect') {
        connectToChannel(msg.username);
      } else if (msg?.action === 'disconnect') {
        disconnectCurrent();
        setStatus('waiting', '', 'Da ngat kenh TikTok');
      }
    } catch {}
  });

  ws.on('close', () => clients.delete(ws));
});

console.log('=======================================================');
console.log(`  [TikTok Bridge] DANG CHAY TAI ws://localhost:${port}`);
console.log('  Chi can mo cua so nay 1 LAN — doi kenh TikTok ngay');
console.log('  tren trang web AI Live Studio (tab MC & Key)!');
console.log('=======================================================');

if (initialUsername) {
  connectToChannel(initialUsername);
}
