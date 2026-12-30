import {
  GoogleGenAI,
  Modality,
  EndSensitivity,
  StartSensitivity,
  ActivityHandling,
  type LiveServerMessage,
  type Session,
} from '@google/genai';

export type LiveVoiceName = 'Puck' | 'Aoede' | 'Charon' | 'Kore';
export type LiveConnectionState = 'idle' | 'connecting' | 'connected' | 'error';

export interface GeminiLiveCallbacks {
  onStateChange?: (state: LiveConnectionState, detail?: string) => void;
  onSpeakingChange?: (speaking: boolean) => void;
  onMicVolume?: (volume: number) => void;
  onUserTranscript?: (text: string, isFinal?: boolean) => void;
  onModelTranscript?: (text: string, isFinal?: boolean) => void;
  onTurnComplete?: (userText: string, modelText: string) => void;
  onOutputAudioChunk?: (float32Pcm: Float32Array, sampleRate: number) => void;
  onInterrupt?: () => void;
  onError?: (message: string) => void;
}

export interface GeminiLiveOptions {
  apiKey: string;
  voiceName: LiveVoiceName;
  systemInstruction: string;
  useHostMic: boolean;
  muted?: boolean;
  /** 'instant' = phản hồi tức thì như ChatGPT Voice (dùng tai nghe); 'speaker_safe' = giảm bắt nhầm tiếng loa */
  voiceReplyMode?: 'instant' | 'speaker_safe';
  /** Bật Google Search (chỉ nên bật ở chế độ Thời sự/Phóng sự; tắt ở Podcast/Bán hàng để phản hồi nhanh gấp 3-5 lần!) */
  enableGoogleSearch?: boolean;
  callbacks?: GeminiLiveCallbacks;
}

const FALLBACK_MODELS = [
  'gemini-2.5-flash-native-audio-preview-12-2025',
  'gemini-2.5-flash-native-audio-preview-09-2025',
  'gemini-2.5-flash-native-audio-latest',
  'gemini-live-2.5-flash-preview',
  'gemini-2.0-flash-live-001',
];

const CACHED_MODEL_KEY = 'studio_live_model_v1';
const CACHED_TIER_KEY = 'studio_live_tier_v1';
type ConnectTier = 'full' | 'basic' | 'compat';

function downsampleTo16kInt16(float32Data: Float32Array, inputSampleRate: number): Int16Array {
  const targetRate = 16000;
  if (inputSampleRate === targetRate) {
    const out = new Int16Array(float32Data.length);
    for (let i = 0; i < float32Data.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Data[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputSampleRate / targetRate;
  const newLength = Math.floor(float32Data.length / ratio);
  const result = new Int16Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(float32Data.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += float32Data[j];
      count++;
    }
    const val = Math.max(-1, Math.min(1, count > 0 ? sum / count : 0));
    result[i] = val < 0 ? val * 0x8000 : val * 0x7fff;
  }
  return result;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToFloat32Pcm(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
  const out = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    out[i] = int16[i] / 32768;
  }
  return out;
}

export function getVietnamTimeInfo(now: Date = new Date()) {
  const tz = 'Asia/Ho_Chi_Minh';
  const time = new Intl.DateTimeFormat('vi-VN', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);
  const date = new Intl.DateTimeFormat('vi-VN', {
    timeZone: tz,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);
  const weekday = new Intl.DateTimeFormat('vi-VN', {
    timeZone: tz,
    weekday: 'long',
  }).format(now);
  const hourNum = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', hour12: false }).format(now)
  );
  const partOfDay =
    hourNum >= 5 && hourNum < 11
      ? 'buổi sáng'
      : hourNum >= 11 && hourNum < 13
        ? 'buổi trưa'
        : hourNum >= 13 && hourNum < 18
          ? 'buổi chiều'
          : hourNum >= 18 && hourNum < 22
            ? 'buổi tối'
            : 'ban đêm';
  return {
    time,
    date,
    weekday,
    partOfDay,
    timezone: 'Asia/Ho_Chi_Minh (GMT+7)',
    formatted: `${time} (${partOfDay}), ${weekday}, ngày ${date} (giờ Việt Nam GMT+7)`,
  };
}

export class StudioGeminiLiveClient {
  private session: Session | null = null;
  private mediaStream: MediaStream | null = null;
  private captureCtx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;

  private playbackCtx: AudioContext | null = null;
  private playbackGain: GainNode | null = null;
  private playbackAnalyser: AnalyserNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextPlayTime = 0;
  private mutedEndTimeMs = 0;
  private speakingEndTimer: number | null = null;
  private lastMicEmitTs = 0;

  private isConnected = false;
  private isDisconnecting = false;
  private isMuted = false;
  private isMicMuted = false;
  private isSpeaking = false;
  private currentUserText = '';
  private currentModelText = '';
  private resumptionHandle: string | null = null;
  private callbacks: GeminiLiveCallbacks = {};

  public get connected(): boolean {
    return this.isConnected;
  }

  public get speaking(): boolean {
    return this.isSpeaking;
  }

  public getPlaybackAnalyser(): AnalyserNode | null {
    return this.playbackAnalyser;
  }

  public setMuted(muted: boolean): void {
    const wasMuted = this.isMuted;
    this.isMuted = muted;
    if (this.playbackGain && this.playbackCtx) {
      this.playbackGain.gain.setValueAtTime(muted ? 0 : 1, this.playbackCtx.currentTime);
    }
    if (wasMuted && !muted) {
      this.nextPlayTime = 0;
    }
    if (!wasMuted && muted) {
      this.mutedEndTimeMs = 0;
    }
  }

  public setMicMuted(muted: boolean): void {
    this.isMicMuted = muted;
    if (muted) this.callbacks.onMicVolume?.(0);
  }

  public async connect(options: GeminiLiveOptions): Promise<boolean> {
    await this.disconnect();
    this.isDisconnecting = false;
    this.callbacks = options.callbacks || {};
    this.isMuted = Boolean(options.muted);
    this.currentUserText = '';
    this.currentModelText = '';

    const apiKey = options.apiKey.trim();
    if (!apiKey) {
      const msg = 'Chưa có Gemini API Key. Hãy nhập trong mục Cài đặt Studio trước khi lên sóng.';
      this.callbacks.onStateChange?.('error', msg);
      this.callbacks.onError?.(msg);
      return false;
    }

    this.callbacks.onStateChange?.('connecting', 'Đang kết nối phòng thu AI Live...');

    // Xin quyền Micro & mở AudioContext ngay trong cử chỉ bấm (quan trọng cho cả iPhone Safari và Windows PC!)
    if (options.useHostMic) {
      try {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
          video: false,
        });
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        this.captureCtx = new AudioCtx();
        if (this.captureCtx.state === 'suspended') await this.captureCtx.resume();
      } catch (micErr: any) {
        this.callbacks.onError?.(
          `Micro Host chưa bật được (${micErr?.message || micErr}) — MC vẫn tự đọc bình luận khán giả bình thường.`
        );
      }
    }

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.playbackCtx = new AudioCtx({ sampleRate: 24000 });
      if (this.playbackCtx.state === 'suspended') {
        await this.playbackCtx.resume();
      }
      this.playbackGain = this.playbackCtx.createGain();
      this.playbackGain.gain.value = this.isMuted ? 0 : 1;
      this.playbackAnalyser = this.playbackCtx.createAnalyser();
      this.playbackAnalyser.fftSize = 256;
      this.playbackAnalyser.smoothingTimeConstant = 0.45;
      this.playbackGain.connect(this.playbackAnalyser);
      this.playbackAnalyser.connect(this.playbackCtx.destination);
      this.nextPlayTime = 0;
    } catch (err: any) {
      this.callbacks.onStateChange?.('error', `Lỗi khởi tạo âm thanh: ${err?.message || err}`);
      return false;
    }

    const ai = new GoogleGenAI({ apiKey });
    const cachedModel = localStorage.getItem(CACHED_MODEL_KEY)?.trim() || '';
    const cachedTier = (localStorage.getItem(CACHED_TIER_KEY)?.trim() || '') as ConnectTier | '';
    const candidateModels = cachedModel
      ? [cachedModel, ...FALLBACK_MODELS.filter((m) => m !== cachedModel)]
      : FALLBACK_MODELS;
    const defaultTiers: ConnectTier[] = ['full', 'basic', 'compat'];
    const orderedTiers: ConnectTier[] =
      cachedTier && defaultTiers.includes(cachedTier)
        ? [cachedTier, ...defaultTiers.filter((t) => t !== cachedTier)]
        : defaultTiers;

    let lastError = '';
    let attempts = 0;

    for (const model of candidateModels) {
      if (this.isDisconnecting) return false;
      for (const tier of orderedTiers) {
        if (this.isDisconnecting) return false;
        attempts += 1;
        this.callbacks.onStateChange?.('connecting', `Đang kết nối AI (${model.replace('gemini-', '').slice(0, 22)} • ${tier})...`);
        try {
          this.session = await this.openSession(ai, model, options, tier);
          this.isConnected = true;
          localStorage.setItem(CACHED_MODEL_KEY, model);
          localStorage.setItem(CACHED_TIER_KEY, tier);
          console.log(`[StudioGeminiLive] Kết nối thành công ${model} (${tier})`);
          break;
        } catch (err: any) {
          lastError = err?.message || String(err);
          console.warn(`[StudioGeminiLive] ${model} (${tier}) lỗi:`, lastError);
          if (/API key|403|401|invalid|leaked/i.test(lastError)) break;
          // Tránh chờ quá lâu nếu mạng đang lỗi — tối đa 6 lần thử (~15-20s) rồi báo rõ lỗi
          if (attempts >= 6) break;
        }
      }
      if (this.session && this.isConnected) break;
      if (/API key|403|401|invalid|leaked/i.test(lastError) || attempts >= 6) break;
    }

    if (!this.session || !this.isConnected) {
      await this.disconnect();
      const friendly = `Không kết nối được Gemini Live: ${lastError || 'Kiểm tra mạng & API Key.'}`;
      this.callbacks.onStateChange?.('error', friendly);
      this.callbacks.onError?.(friendly);
      return false;
    }

    // Báo đã kết nối NGAY LẬP TỨC (không chờ Micro để tránh treo giao diện & chặn Simli HD!)
    this.callbacks.onStateChange?.('connected', 'Đã lên sóng trực tiếp!');

    if (options.useHostMic) {
      void this.startMicCapture().catch((err: any) => {
        this.callbacks.onError?.(
          `Micro Host chưa bật được (${err?.message || err}) — MC vẫn tự đọc bình luận khán giả bình thường.`
        );
      });
    }

    return true;
  }

  private openSession(
    ai: GoogleGenAI,
    model: string,
    options: GeminiLiveOptions,
    tier: ConnectTier = 'full'
  ): Promise<Session> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let setupDone = false;
      let localSession: Session | null = null;

      const tryResolve = () => {
        if (!settled && localSession && setupDone) {
          settled = true;
          window.clearTimeout(timer);
          resolve(localSession);
        }
      };

      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try { localSession?.close(); } catch {}
          reject(new Error(`Timeout kết nối ${model} (${tier})`));
        }
      }, 4500);

      const liveConfig: Record<string, any> = {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: options.voiceName },
          },
        },
        outputAudioTranscription: {},
        systemInstruction: { parts: [{ text: options.systemInstruction }] },
      };

      if (tier === 'full' || tier === 'basic') {
        const instant = (options.voiceReplyMode || 'instant') === 'instant';
        liveConfig.inputAudioTranscription = {};
        if (options.enableGoogleSearch) {
          liveConfig.tools = [{ googleSearch: {} }];
        }
        liveConfig.thinkingConfig = { thinkingBudget: 0 };
        liveConfig.realtimeInputConfig = {
          activityHandling: ActivityHandling.START_OF_ACTIVITY_INTERRUPTS,
          automaticActivityDetection: {
            startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
            endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_HIGH,
            prefixPaddingMs: instant ? 120 : 180,
            silenceDurationMs: instant ? 300 : 480,
          },
        };
      }

      if (tier === 'full') {
        const toolsList: any[] = [];
        if (options.enableGoogleSearch) {
          toolsList.push({ googleSearch: {} });
        }
        toolsList.push({
          functionDeclarations: [
            {
              name: 'get_current_vietnam_time',
              description:
                'Lấy ngày giờ hiện tại CHÍNH XÁC theo thời gian thực tại Việt Nam (múi giờ Asia/Ho_Chi_Minh, GMT+7). Chỉ gọi khi người dùng hỏi mấy giờ, thứ mấy, ngày bao nhiêu.',
              parameters: {
                type: 'OBJECT',
                properties: {},
              },
            },
          ],
        });
        liveConfig.tools = toolsList;
        liveConfig.contextWindowCompression = { slidingWindow: {} };
        liveConfig.sessionResumption = this.resumptionHandle ? { handle: this.resumptionHandle } : {};
      }

      ai.live
        .connect({
          model,
          config: liveConfig,
          callbacks: {
            onmessage: (msg: LiveServerMessage) => {
              if (msg.setupComplete) {
                setupDone = true;
                tryResolve();
              }
              this.handleMessage(msg);
            },
            onerror: (err: ErrorEvent) => {
              const m = err?.message || 'Lỗi WebSocket Gemini Live';
              if (!settled) {
                settled = true;
                window.clearTimeout(timer);
                reject(new Error(m));
              } else if (!this.isDisconnecting) {
                this.callbacks.onError?.(m);
              }
            },
            onclose: (ev: CloseEvent) => {
              if (!settled) {
                settled = true;
                window.clearTimeout(timer);
                reject(new Error(ev?.reason || `Đóng kết nối ${ev?.code || 1000}`));
              } else if (!this.isDisconnecting && this.isConnected) {
                this.isConnected = false;
                this.stopAllPlayback();
                this.callbacks.onStateChange?.('error', ev?.reason || 'Phiên Live đã ngắt');
              }
            },
          },
        })
        .then((sess) => {
          localSession = sess;
          // Nếu setupComplete đã tới trước khi .then() trả về sess → resolve ngay lập tức!
          tryResolve();
          // Dự phòng nếu server không gửi setupComplete riêng
          window.setTimeout(() => {
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              resolve(sess);
            }
          }, 1200);
        })
        .catch((err) => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            reject(err);
          }
        });
    });
  }

  private async startMicCapture(): Promise<void> {
    if (!this.mediaStream) {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        video: false,
      });
    }
    if (!this.captureCtx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.captureCtx = new AudioCtx();
    }
    if (this.captureCtx.state === 'suspended') await this.captureCtx.resume();
    this.sourceNode = this.captureCtx.createMediaStreamSource(this.mediaStream);
    const inputRate = this.captureCtx.sampleRate;

    const process = (data: Float32Array) => {
      if (!this.isConnected || !this.session || this.isMicMuted) return;
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      const level = Math.min(1, Math.sqrt(sum / Math.max(1, data.length)) * 6);
      const now = performance.now();
      if (now - this.lastMicEmitTs > 85) {
        this.lastMicEmitTs = now;
        this.callbacks.onMicVolume?.(level);
      }
      const pcm = downsampleTo16kInt16(data, inputRate);
      if (pcm.length === 0) return;
      try {
        this.session.sendRealtimeInput({
          audio: { data: int16ToBase64(pcm), mimeType: 'audio/pcm;rate=16000' },
        });
      } catch {
        // ignore
      }
    };

    let workletOk = false;
    if (this.captureCtx.audioWorklet && typeof Blob !== 'undefined') {
      try {
        const code = `
          class CapturePcm extends AudioWorkletProcessor {
            constructor() { super(); this.buf = new Float32Array(1024); this.off = 0; }
            process(inputs) {
              const ch = inputs[0]?.[0];
              if (!ch) return true;
              for (let i = 0; i < ch.length; i++) {
                this.buf[this.off++] = ch[i];
                if (this.off >= this.buf.length) {
                  this.port.postMessage(this.buf.slice());
                  this.off = 0;
                }
              }
              return true;
            }
          }
          registerProcessor('studio-capture-pcm', CapturePcm);
        `;
        const url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
        try { await this.captureCtx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
        this.workletNode = new AudioWorkletNode(this.captureCtx, 'studio-capture-pcm');
        this.workletNode.port.onmessage = (e: MessageEvent) => {
          if (e.data instanceof Float32Array) process(e.data);
        };
        const g = this.captureCtx.createGain();
        g.gain.value = 0;
        this.sourceNode.connect(this.workletNode);
        this.workletNode.connect(g);
        g.connect(this.captureCtx.destination);
        workletOk = true;
      } catch {
        // fallback below
      }
    }

    if (!workletOk) {
      this.scriptNode = this.captureCtx.createScriptProcessor(4096, 1, 1);
      this.scriptNode.onaudioprocess = (ev) => process(new Float32Array(ev.inputBuffer.getChannelData(0)));
      const g = this.captureCtx.createGain();
      g.gain.value = 0;
      this.sourceNode.connect(this.scriptNode);
      this.scriptNode.connect(g);
      g.connect(this.captureCtx.destination);
    }
  }

  private handleMessage(msg: LiveServerMessage): void {
    if (msg.sessionResumptionUpdate?.newHandle && msg.sessionResumptionUpdate?.resumable !== false) {
      this.resumptionHandle = msg.sessionResumptionUpdate.newHandle;
    }
    if (msg.toolCall?.functionCalls && msg.toolCall.functionCalls.length > 0 && this.session) {
      const responses = msg.toolCall.functionCalls
        .filter((fc) => fc.name === 'get_current_vietnam_time')
        .map((fc) => ({
          id: fc.id,
          name: fc.name,
          response: getVietnamTimeInfo(),
        }));
      if (responses.length > 0) {
        try {
          this.session.sendToolResponse({ functionResponses: responses });
        } catch {
          // ignore
        }
      }
    }
    const c = msg.serverContent;
    if (!c) return;

    if (c.interrupted) {
      this.stopAllPlayback();
      this.callbacks.onInterrupt?.();
      this.currentModelText = '';
    }
    if (c.inputTranscription?.text) {
      this.currentUserText += c.inputTranscription.text;
      this.callbacks.onUserTranscript?.(this.currentUserText.trim(), false);
    }
    if (c.outputTranscription?.text) {
      this.currentModelText += c.outputTranscription.text;
      this.callbacks.onModelTranscript?.(this.currentModelText.trim(), false);
    }
    if (c.modelTurn?.parts) {
      for (const p of c.modelTurn.parts) {
        if (p.inlineData?.data && p.inlineData?.mimeType?.startsWith('audio/pcm')) {
          const rateMatch = p.inlineData.mimeType.match(/rate=(\d+)/);
          const rate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
          this.enqueueAudio(p.inlineData.data, rate);
        }
      }
    }
    if (c.turnComplete) {
      const u = this.currentUserText.trim();
      const m = this.currentModelText.trim();
      if (u) this.callbacks.onUserTranscript?.(u, true);
      if (m) this.callbacks.onModelTranscript?.(m, true);
      if (u || m) this.callbacks.onTurnComplete?.(u, m);
      this.currentUserText = '';
      this.currentModelText = '';
    }
  }

  private enqueueAudio(base64: string, sampleRate: number): void {
    if (!this.playbackCtx || !this.playbackGain) return;
    if (this.playbackCtx.state === 'suspended') this.playbackCtx.resume().catch(() => {});
    const float32 = base64ToFloat32Pcm(base64);
    if (float32.length === 0) return;

    this.callbacks.onOutputAudioChunk?.(float32, sampleRate);

    if (this.isMuted) {
      const durMs = Math.max(40, (float32.length / sampleRate) * 1000);
      const nowMs = performance.now();
      const end = Math.max(nowMs, this.mutedEndTimeMs) + durMs;
      this.mutedEndTimeMs = end;
      if (!this.isSpeaking) {
        this.isSpeaking = true;
        this.callbacks.onSpeakingChange?.(true);
      }
      if (this.speakingEndTimer !== null) window.clearTimeout(this.speakingEndTimer);
      this.speakingEndTimer = window.setTimeout(() => {
        this.speakingEndTimer = null;
        if (this.isSpeaking && this.activeSources.size === 0) {
          this.isSpeaking = false;
          this.callbacks.onSpeakingChange?.(false);
        }
      }, Math.max(220, end - nowMs + 260));
      return;
    }

    const buf = this.playbackCtx.createBuffer(1, float32.length, sampleRate);
    buf.copyToChannel(float32 as Float32Array<ArrayBuffer>, 0);
    const src = this.playbackCtx.createBufferSource();
    src.buffer = buf;
    src.connect(this.playbackGain);

    const now = this.playbackCtx.currentTime;
    if (this.speakingEndTimer !== null) {
      window.clearTimeout(this.speakingEndTimer);
      this.speakingEndTimer = null;
    }
    // Giảm đệm đầu câu xuống 60ms (40ms giữa câu) để AI đáp tức thì như người thật
    const leadIn = this.isSpeaking ? 0.04 : 0.06;
    const startTime = this.nextPlayTime > now + 0.01 ? this.nextPlayTime : now + leadIn;
    this.nextPlayTime = startTime + buf.duration;
    this.activeSources.add(src);

    if (!this.isSpeaking) {
      this.isSpeaking = true;
      this.callbacks.onSpeakingChange?.(true);
    }

    src.onended = () => {
      this.activeSources.delete(src);
      if (this.activeSources.size === 0 && this.isSpeaking && this.speakingEndTimer === null) {
        this.speakingEndTimer = window.setTimeout(() => {
          this.speakingEndTimer = null;
          if (this.activeSources.size === 0 && this.isSpeaking) {
            this.isSpeaking = false;
            this.callbacks.onSpeakingChange?.(false);
          }
        }, 300);
      }
    };

    try { src.start(startTime); } catch { this.activeSources.delete(src); }
  }

  public stopAllPlayback(): void {
    if (this.speakingEndTimer !== null) {
      window.clearTimeout(this.speakingEndTimer);
      this.speakingEndTimer = null;
    }
    for (const s of this.activeSources) {
      try { s.stop(); s.disconnect(); } catch {}
    }
    this.activeSources.clear();
    this.nextPlayTime = 0;
    this.mutedEndTimeMs = 0;
    if (this.isSpeaking) {
      this.isSpeaking = false;
      this.callbacks.onSpeakingChange?.(false);
    }
  }

  public sendPrompt(text: string, interruptCurrent = true): boolean {
    if (!this.session || !this.isConnected || !text.trim()) return false;
    try {
      if (interruptCurrent) {
        this.stopAllPlayback();
        this.callbacks.onInterrupt?.();
      }
      this.session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: text.trim() }] }],
        turnComplete: true,
      });
      return true;
    } catch {
      return false;
    }
  }

  /** Gửi 1 khung hình Camera (JPEG base64 không kèm prefix data:) để MC AI nhìn thấy đồ vật trực tiếp */
  public sendVideoFrame(base64Jpeg: string): boolean {
    if (!this.session || !this.isConnected || !base64Jpeg) return false;
    try {
      this.session.sendRealtimeInput({
        video: { data: base64Jpeg, mimeType: 'image/jpeg' },
      });
      return true;
    } catch {
      return false;
    }
  }

  public async disconnect(): Promise<void> {
    this.isDisconnecting = true;
    this.isConnected = false;
    this.stopAllPlayback();

    try { this.workletNode?.disconnect(); } catch {}
    try { this.scriptNode?.disconnect(); } catch {}
    try { this.sourceNode?.disconnect(); } catch {}
    this.workletNode = null;
    this.scriptNode = null;
    this.sourceNode = null;
    if (this.captureCtx) { try { await this.captureCtx.close(); } catch {} this.captureCtx = null; }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
      this.mediaStream = null;
    }
    if (this.session) { try { this.session.close(); } catch {} this.session = null; }
    if (this.playbackCtx) { try { await this.playbackCtx.close(); } catch {} this.playbackCtx = null; }
    this.playbackGain = null;
    this.playbackAnalyser = null;
    this.isDisconnecting = false;
    this.callbacks.onStateChange?.('idle');
  }
}
