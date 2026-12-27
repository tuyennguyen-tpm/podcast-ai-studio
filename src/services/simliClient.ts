/**
 * Simli v3 WebRTC Client cho AI Live Studio:
 * - Hỗ trợ chế độ ẨN KEY qua Vercel `/api/simli-token` (khuyên dùng toàn cầu)
 * - Và tự động fallback dùng Key cục bộ của Host nếu chạy ở máy cá nhân chưa gắn Vercel Env Vars
 * - Nội suy tuyến tính 24kHz → 16kHz + gom chuẩn 6000 byte (simli-client@3.2.0) + ngắt lời SKIP
 */

export interface SimliConnectOptions {
  /** true = ưu tiên gọi /api/simli-token trên Vercel để giấu kín Key */
  useServerProxy: boolean;
  hostPin?: string;
  apiKey?: string;
  faceId?: string;
  onVideoStream: (stream: MediaStream) => void;
  onAudioStream: (stream: MediaStream) => void;
  onStatus: (state: 'connecting' | 'connected' | 'error', detail?: string) => void;
}

export function resampleTo16kInt16(float32: Float32Array, inputRate: number): Uint8Array<ArrayBuffer> {
  const target = 16000;
  if (inputRate === target) {
    const out = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i++) {
      const s = Math.max(-1, Math.min(1, float32[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return new Uint8Array(out.buffer);
  }
  const ratio = inputRate / target;
  const len = Math.max(1, Math.floor(float32.length / ratio));
  const out = new Int16Array(len);
  const maxIdx = float32.length - 1;
  for (let i = 0; i < len; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(maxIdx, i0 + 1);
    const f = pos - i0;
    const val = Math.max(-1, Math.min(1, float32[i0] * (1 - f) + float32[i1] * f));
    out[i] = val < 0 ? val * 0x8000 : val * 0x7fff;
  }
  return new Uint8Array(out.buffer);
}

export class StudioSimliClient {
  private pc: RTCPeerConnection | null = null;
  private ws: WebSocket | null = null;
  private ready = false;
  private disposed = false;
  private readonly chunkSizeBytes = 6000;
  private pcmBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(0));
  private flushTimer: number | null = null;
  private isFirstBurst = true;

  public async connect(opts: SimliConnectOptions): Promise<boolean> {
    this.disconnect();
    this.disposed = false;
    opts.onStatus('connecting', 'Đang kết nối Simli HD...');

    try {
      let sessionToken = '';
      let iceServers: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302'] }];

      if (opts.useServerProxy) {
        const res = await fetch('/api/simli-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            faceId: opts.faceId?.trim() || undefined,
            hostPin: opts.hostPin?.trim() || undefined,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.session_token) {
          throw new Error(data?.error || `Máy chủ Simli lỗi (${res.status})`);
        }
        sessionToken = data.session_token;
        if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
          iceServers = data.iceServers;
        }
      } else {
        const apiKey = (opts.apiKey || '').trim();
        const faceId = (opts.faceId || '').trim();
        if (!apiKey || !faceId) {
          throw new Error('Chưa nhập Simli API Key / Face ID');
        }
        const tokenRes = await fetch('https://api.simli.ai/compose/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-simli-api-key': apiKey },
          body: JSON.stringify({ faceId, handleSilence: true, maxSessionLength: 1800, maxIdleTime: 240 }),
        });
        if (!tokenRes.ok) {
          const txt = await tokenRes.text().catch(() => '');
          throw new Error(`Simli từ chối (${tokenRes.status}): ${txt.slice(0, 120)}`);
        }
        const tokenJson = await tokenRes.json();
        sessionToken = tokenJson?.session_token || '';
        if (!sessionToken) throw new Error('Không nhận được session_token từ Simli');

        try {
          const iceRes = await fetch('https://api.simli.ai/compose/ice', {
            headers: { 'Content-Type': 'application/json', 'x-simli-api-key': apiKey },
          });
          if (iceRes.ok) {
            const parsed = await iceRes.json();
            if (Array.isArray(parsed) && parsed.length > 0) iceServers = parsed;
          }
        } catch {}
      }

      if (this.disposed) return false;

      const pc = new RTCPeerConnection({ iceServers });
      this.pc = pc;
      pc.addTransceiver('audio', { direction: 'recvonly' });
      pc.addTransceiver('video', { direction: 'recvonly' });

      let iceCount = 0;
      let prevIceCount = -1;
      pc.onicecandidate = (e) => { if (e.candidate) iceCount++; };
      pc.ontrack = (e) => {
        if (this.disposed) return;
        const stream = e.streams?.[0] || new MediaStream([e.track]);
        if (e.track.kind === 'video') opts.onVideoStream(stream);
        if (e.track.kind === 'audio') opts.onAudioStream(stream);
      };
      pc.onconnectionstatechange = () => {
        if (!this.disposed && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) {
          this.ready = false;
          opts.onStatus('error', 'Simli ngắt kết nối — tự chuyển dự phòng');
        }
      };

      const wsUrl = new URL('wss://api.simli.ai/compose/webrtc/p2p');
      wsUrl.searchParams.set('session_token', sessionToken);
      wsUrl.searchParams.set('enableSFU', 'true');
      const ws = new WebSocket(wsUrl.toString());
      this.ws = ws;

      const wsOpen = new Promise<void>((resolve, reject) => {
        const t = window.setTimeout(() => reject(new Error('Hết giờ mở WebSocket Simli')), 10000);
        ws.onopen = () => { window.clearTimeout(t); resolve(); };
        ws.onerror = () => { window.clearTimeout(t); reject(new Error('Lỗi WebSocket Simli')); };
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === 'complete') return resolve();
        let polls = 0;
        const check = () => {
          polls++;
          if (pc.iceGatheringState === 'complete' || (polls >= 2 && iceCount === prevIceCount) || polls >= 22) {
            return resolve();
          }
          prevIceCount = iceCount;
          window.setTimeout(check, 160);
        };
        window.setTimeout(check, 180);
      });

      if (this.disposed) return false;
      await wsOpen;

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const timeout = window.setTimeout(() => fail(new Error('Hết giờ chờ video Simli')), 14000);
        const ok = () => { if (!settled) { settled = true; window.clearTimeout(timeout); resolve(); } };
        const fail = (err: Error) => { if (!settled) { settled = true; window.clearTimeout(timeout); reject(err); } };

        ws.onmessage = async (ev) => {
          try {
            const raw = typeof ev.data === 'string' ? ev.data : '';
            if (!raw) return;
            const head = raw.toUpperCase().split(' ')[0];
            if (head === 'ERROR' || head === 'ERROR:' || head === 'CLOSING' || head === 'RATE' || head === 'STOP') {
              const err = new Error(`Simli: ${raw.slice(0, 120)}`);
              if (!settled) fail(err);
              else if (!this.disposed) {
                this.ready = false;
                opts.onStatus('error', err.message);
              }
              return;
            }
            if (raw.startsWith('{')) {
              const msg = JSON.parse(raw);
              if (msg?.sdp && msg?.type === 'answer') {
                await pc.setRemoteDescription(new RTCSessionDescription(msg));
                this.ready = true;
                opts.onStatus('connected', 'Simli HD LIVE');
                ok();
              }
            }
          } catch (e: any) {
            fail(new Error(e?.message || 'Lỗi SDP Simli'));
          }
        };
        ws.onclose = () => {
          if (!settled) fail(new Error('Simli đóng kết nối sớm'));
          else if (!this.disposed && this.ready) {
            this.ready = false;
            opts.onStatus('error', 'Simli ngắt kết nối');
          }
        };
        if (pc.localDescription) ws.send(JSON.stringify(pc.localDescription));
        else fail(new Error('Không tạo được SDP offer'));
      });

      return true;
    } catch (err: any) {
      this.disconnect();
      opts.onStatus('error', err?.message || 'Lỗi kết nối Simli');
      return false;
    }
  }

  public sendPcm16k(bytes: Uint8Array<ArrayBuffer>): void {
    if (!this.ready || !this.ws || this.ws.readyState !== WebSocket.OPEN || !bytes.length) return;
    // Nếu đường truyền đang tắc quá mức (>384KB ~12 giây audio), bỏ gói cũ để tránh trễ tích tụ
    if (this.ws.bufferedAmount > 384000) {
      this.pcmBuffer = new Uint8Array(new ArrayBuffer(0));
      return;
    }

    const merged = new Uint8Array(new ArrayBuffer(this.pcmBuffer.byteLength + bytes.byteLength));
    merged.set(this.pcmBuffer, 0);
    merged.set(bytes, this.pcmBuffer.byteLength);

    let off = 0;
    while (merged.byteLength - off >= this.chunkSizeBytes) {
      try {
        this.ws.send(merged.slice(off, off + this.chunkSizeBytes));
        this.isFirstBurst = false;
      } catch {
        break;
      }
      off += this.chunkSizeBytes;
    }
    this.pcmBuffer = merged.slice(off);

    // Gói đầu của câu xả sớm (110ms) để MC nhép môi phản hồi tức thì;
    // các gói sau chờ 190ms (vừa khít 1 gói 6000 byte = 187.5ms) để không bị giật/lẻ gói.
    const waitMs = this.isFirstBurst ? 110 : 190;
    if (this.flushTimer !== null) window.clearTimeout(this.flushTimer);
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      this.flush();
    }, waitMs);
  }

  public flushBuffer(): void {
    if (this.flushTimer !== null) {
      window.clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.flush();
    this.isFirstBurst = true;
  }

  private flush(): void {
    if (!this.ready || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.pcmBuffer = new Uint8Array(new ArrayBuffer(0));
      return;
    }
    const len = this.pcmBuffer.byteLength - (this.pcmBuffer.byteLength % 2);
    if (len <= 0) return;
    const part = this.pcmBuffer.slice(0, len);
    this.pcmBuffer = this.pcmBuffer.slice(len);
    this.isFirstBurst = false;
    try { this.ws.send(part); } catch {}
  }

  public clearBuffer(): void {
    this.pcmBuffer = new Uint8Array(new ArrayBuffer(0));
    this.isFirstBurst = true;
    if (this.flushTimer !== null) {
      window.clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.ready && this.ws && this.ws.readyState === WebSocket.OPEN) {
      try { this.ws.send('SKIP'); } catch {}
    }
  }

  public disconnect(): void {
    this.disposed = true;
    this.ready = false;
    this.pcmBuffer = new Uint8Array(new ArrayBuffer(0));
    if (this.flushTimer !== null) {
      window.clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try { this.ws.send('DONE'); } catch {}
    }
    try { this.ws?.close(); } catch {}
    try { this.pc?.close(); } catch {}
    this.ws = null;
    this.pc = null;
  }
}
