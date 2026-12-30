import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, EyeOff, Maximize2, Mic, MicOff, Monitor, Power, Smartphone, Tv } from 'lucide-react';
import {
  type AudienceComment,
  type MediaSegment,
  type ProductItem,
  type ServerConfigStatus,
  type StudioConfig,
} from './types';
import { loadStudioConfig, MODE_LABELS, saveStudioConfig } from './services/studioStorage';
import { getVietnamTimeInfo, StudioGeminiLiveClient } from './services/geminiLive';
import { resampleTo16kInt16, StudioSimliClient } from './services/simliClient';
import {
  fetchFacebookComments,
  fetchWebAudienceComments,
  fetchYoutubeComments,
  isCleanComment,
} from './services/commentSources';
import { StudioStage } from './components/StudioStage';
import { ControlDock } from './components/ControlDock';
import { AudiencePage } from './components/AudiencePage';

export function App() {
  const params = new URLSearchParams(window.location.search);
  const viewMode = params.get('view');
  const roomParam = params.get('room') || 'main';

  if (viewMode === 'audience') {
    return <AudiencePage room={roomParam} />;
  }

  return <StudioHostApp />;
}

function StudioHostApp() {
  const [config, setConfig] = useState<StudioConfig>(() => loadStudioConfig());
  const configRef = useRef(config);
  configRef.current = config;

  const [serverStatus, setServerStatus] = useState<ServerConfigStatus>({
    hasSimli: false,
    hasDefaultFaceId: false,
    hasYoutube: false,
    hasFacebook: false,
    requiresPin: false,
    hasGeminiEnv: false,
  });

  const [isLive, setIsLive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isSpeakingRef = useRef(false);
  isSpeakingRef.current = isSpeaking;

  const [micMuted, setMicMuted] = useState(false);
  const [cleanMode, setCleanMode] = useState(false);
  const [liveSubtitle, setLiveSubtitle] = useState('');
  const [hostSubtitle, setHostSubtitle] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  const [simliConnected, setSimliConnected] = useState(false);
  const [simliStatus, setSimliStatus] = useState('');

  const [hostStream, setHostStream] = useState<MediaStream | null>(null);
  const hostStreamRef = useRef<MediaStream | null>(null);
  hostStreamRef.current = hostStream;
  const visionVideoRef = useRef<HTMLVideoElement | null>(null);
  const [comments, setComments] = useState<AudienceComment[]>([]);
  const commentsRef = useRef<AudienceComment[]>([]);
  commentsRef.current = comments;
  const seenIdsRef = useRef<Set<string>>(new Set());

  const [activeComment, setActiveComment] = useState<AudienceComment | null>(null);
  const [activeProduct, setActiveProduct] = useState<ProductItem | null>(null);
  const [activeSegment, setActiveSegment] = useState<MediaSegment | null>(null);

  const [feedStatuses, setFeedStatuses] = useState({
    youtube: 'Tắt',
    tiktok: 'Tắt',
    facebook: 'Tắt',
  });

  const geminiRef = useRef<StudioGeminiLiveClient | null>(null);
  const simliRef = useRef<StudioSimliClient | null>(null);
  const simliAudioActiveRef = useRef(false);
  const webrtcVideoRef = useRef<HTMLVideoElement | null>(null);
  const webrtcAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpokenEndRef = useRef<number>(Date.now());
  const lastHostSpeechTsRef = useRef<number>(0);
  const lastHostSubTsRef = useRef<number>(0);
  const hostClearTimerRef = useRef<number | null>(null);
  const lastSubtitleTsRef = useRef(0);

  // Lưu cấu hình tự động vào localStorage
  const updateConfig = useCallback((patch: Partial<StudioConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveStudioConfig(next);
      return next;
    });
  }, []);

  // Kiểm tra trạng thái khóa ẩn trên Vercel (nếu đã deploy)
  useEffect(() => {
    fetch('/api/config-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setServerStatus(d);
      })
      .catch(() => {});
  }, []);

  // Đẩy bình luận mới vào hàng đợi (tự chống trùng + lọc spam)
  const ingestComments = useCallback((incoming: AudienceComment[]) => {
    if (!incoming.length) return;
    const fresh: AudienceComment[] = [];
    for (const c of incoming) {
      if (!c?.id || seenIdsRef.current.has(c.id)) continue;
      if (!isCleanComment(c.text)) continue;
      seenIdsRef.current.add(c.id);
      fresh.push(c);
    }
    if (!fresh.length) return;
    setComments((prev) => [...prev, ...fresh].slice(-80));
  }, []);

  const buildSystemPrompt = useCallback(() => {
    const c = configRef.current;
    const meta = MODE_LABELS[c.mode];
    const prodText =
      c.products.length > 0
        ? c.products
            .map(
              (p, i) =>
                `- [MÃ ${p.code || `SP${i + 1}`}] ${p.name} | Giá live: ${p.price}${p.originalPrice ? ` (giá gốc ${p.originalPrice})` : ''}${p.promo ? ` | KM: ${p.promo}` : ''}${p.stockNote ? ` | Tồn/suất: ${p.stockNote}` : ''} | ${p.description}`
            )
            .join('\n')
        : 'Chưa có danh sách sản phẩm.';
    const segText =
      c.segments.length > 0
        ? c.segments.map((s) => `- [${s.category === 'news' ? 'Thời sự' : 'Phóng sự'}] ${s.title}: ${s.script}`).join('\n')
        : 'Chưa có kịch bản.';

    const hostDisplay = (c.hostName || c.ownerContact.split('-')[0] || 'anh Kim Tuyến').trim();
    const vnNow = getVietnamTimeInfo();
    const extraBlocks: string[] = [];
    if (c.mode === 'sales' && c.products.length > 0) {
      extraBlocks.push(`DANH SÁCH SẢN PHẨM BÁN HÀNG:\n${prodText}`);
    }
    if ((c.mode === 'news' || c.mode === 'reportage') && c.segments.length > 0) {
      extraBlocks.push(`KỊCH BẢN THỜI SỰ / PHÓNG SỰ:\n${segText}`);
    }
    if (c.knowledgeText) {
      extraBlocks.push(`KIẾN THỨC BỔ SUNG CỦA CHƯƠNG TRÌNH:\n${c.knowledgeText}`);
    }

    return `Bạn là ${c.mcName}, đang dẫn TRỰC TIẾP chương trình "${c.showTitle}" — chủ đề "${c.episodeTitle}" cùng người dẫn chương trình (Host) là ${hostDisplay}.
THỜI GIAN HIỆN TẠI (GIỜ VIỆT NAM GMT+7): ${vnNow.formatted}.
CHẾ ĐỘ: ${meta.label} (${meta.desc}). PHONG CÁCH: ${c.mcPersona}

QUY TẮC ĐỐI THOẠI 2 CHIỀU TỰ NHIÊN NHƯ 2 NGƯỜI THẬT ĐANG NGỒI NÓI CHUYỆN (ƯU TIÊN SỐ 1):
- Trò chuyện bằng tiếng Việt tự nhiên, ấm áp, đời thường, có cảm xúc, nhấn nhá như 2 người thật đang trò chuyện trực tiếp ("Dạ đúng rồi anh", "À cái này hay nha", "Vâng, em hiểu ý anh rồi") — TUYỆT ĐỐI KHÔNG đọc văn viết, KHÔNG liệt kê gạch đầu dòng, KHÔNG dùng câu sáo rỗng kiểu robot.
- Độ dài câu trả lời linh hoạt hoàn toàn tự nhiên theo ngữ cảnh: hỏi nhanh đáp gọn, trò chuyện tung hứng thoải mái, khi ${hostDisplay} muốn nghe phân tích kỹ thì giải thích mạch lạc dễ hiểu — KHÔNG bị gò bó cứng nhắc số câu.
- Khi ${hostDisplay} nói chen vào, dừng ngay ý cũ và bắt nhịp thẳng vào câu mới, không xin lỗi rườm rà.
- Luôn gọi Host là "${hostDisplay}". Khi đọc bình luận khán giả thì gọi đúng tên khán giả trước.
- Khi cần giờ Việt Nam chính xác: gọi \`get_current_vietnam_time\`. Khi bật Camera Host: quan sát tự nhiên vật thể/khung cảnh trước ống kính.
${c.mode === 'sales' ? '- Ở chế độ bán hàng: CHỈ báo đúng giá & khuyến mãi trong danh sách sản phẩm, nhắc MÃ chốt đơn (SP1, SP2...) tự nhiên, hào hứng.' : ''}
${extraBlocks.join('\n\n')}`;
  }, []);

  // Đảm bảo mở Camera Host (tự động dùng chung khi lên sóng để MC AI nhìn thấy ngay)
  const ensureHostCamera = useCallback(async (silent = false): Promise<MediaStream | null> => {
    if (hostStreamRef.current) return hostStreamRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      hostStreamRef.current = stream;
      setHostStream(stream);
      return stream;
    } catch (err: any) {
      if (!silent) setErrorBanner(`Không mở được Camera Host: ${err?.message || err}`);
      return null;
    }
  }, []);

  // Tự động mở Camera ngay khi mở ứng dụng để MC nhìn thấy ngay khi lên sóng
  useEffect(() => {
    if (configRef.current.showHostCamera !== false) {
      void ensureHostCamera(true);
    }
  }, [ensureHostCamera]);

  // Bật / Tắt Camera của Host
  const toggleHostCamera = useCallback(async () => {
    if (hostStreamRef.current) {
      hostStreamRef.current.getTracks().forEach((t) => { try { t.stop(); } catch {} });
      hostStreamRef.current = null;
      setHostStream(null);
      return;
    }
    await ensureHostCamera(false);
  }, [ensureHostCamera]);

  // Gửi lệnh cho MC trả lời 1 bình luận khán giả (tự động ghim đúng ảnh sản phẩm nếu khách nhắc mã SP1/SP2/SP3 hoặc tên SP!)
  const cueComment = useCallback((comment: AudienceComment) => {
    setActiveComment(comment);
    setComments((prev) => prev.map((x) => (x.id === comment.id ? { ...x, answered: true } : x)));

    const c = configRef.current;
    if (c.mode === 'sales' && c.products.length > 0) {
      const q = comment.text.toLowerCase();
      const matched = c.products.find((p, i) => {
        const code = (p.code || `SP${i + 1}`).toLowerCase();
        return (
          q.includes(code) ||
          q.includes(`mã ${i + 1}`) ||
          q.includes(`ma ${i + 1}`) ||
          (p.name && q.includes(p.name.toLowerCase().slice(0, 10)))
        );
      });
      if (matched) {
        setActiveProduct({ ...matched, code: matched.code || `SP${c.products.indexOf(matched) + 1}` });
      }
    }

    if (geminiRef.current?.connected) {
      geminiRef.current.sendPrompt(
        `Khán giả tên "${comment.author}" trên ${comment.platform} vừa bình luận: "${comment.text}". Hãy gọi đúng tên "${comment.author}" và trả lời thật tự nhiên, duyên dáng như người thật đang dẫn live. Nếu khách hỏi mua/hỏi giá sản phẩm thì đọc rõ mã chốt đơn, giá ưu đãi và mời khách để lại thông tin chốt đơn ngay.`,
        false
      );
    }
  }, []);

  // Phát mục Thời sự / Phóng sự B-roll
  const playSegment = useCallback((seg: MediaSegment) => {
    setActiveSegment(seg);
    setActiveComment(null);
    if (geminiRef.current?.connected) {
      geminiRef.current.sendPrompt(
        `Chuyển sang mục ${seg.category === 'news' ? 'Bản tin Thời sự' : 'Phóng sự'}: "${seg.title}". Yêu cầu: ${seg.script}`,
        true
      );
    }
  }, []);

  // Ghim & giới thiệu sản phẩm như MC bán hàng chuyên nghiệp
  const spotlightProduct = useCallback((prod: ProductItem) => {
    const code = prod.code || 'SP1';
    setActiveProduct({ ...prod, code });
    setActiveComment(null);
    if (geminiRef.current?.connected) {
      geminiRef.current.sendPrompt(
        `Đóng vai MC livestream bán hàng duyên dáng, nhiệt tình như người thật: Hãy chào bán sản phẩm MÃ ${code} "${prod.name}", giá ưu đãi live ${prod.price}${prod.originalPrice ? ` (giá gốc ${prod.originalPrice})` : ''}${prod.promo ? `, khuyến mãi ${prod.promo}` : ''}${prod.stockNote ? `, lưu ý ${prod.stockNote}` : ''}. Điểm nổi bật: ${prod.description}. Kết thúc bằng lời mời khách bình luận "MÃ ${code}" ngay để giữ ưu đãi!`,
        true
      );
    }
  }, []);

  const handleSkipComment = useCallback((id: string) => {
    setComments((prev) => prev.map((x) => (x.id === id ? { ...x, skipped: true } : x)));
  }, []);

  const handleClearComments = useCallback(() => {
    seenIdsRef.current.clear();
    setComments([]);
    setActiveComment(null);
  }, []);

  const handleAddManualComment = useCallback(
    (author: string, text: string) =>
      ingestComments([
        {
          id: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          author,
          text,
          platform: 'web',
          timestamp: Date.now(),
        },
      ]),
    [ingestComments]
  );

  // Nút DUY NHẤT: BẮT ĐẦU LÊN SÓNG / DỪNG PHÁT SÓNG
  const stopBroadcast = useCallback(async () => {
    setIsLive(false);
    setIsConnecting(false);
    setIsSpeaking(false);
    setSimliConnected(false);
    setSimliStatus('');
    setHostSubtitle('');
    if (hostClearTimerRef.current !== null) {
      window.clearTimeout(hostClearTimerRef.current);
      hostClearTimerRef.current = null;
    }
    simliAudioActiveRef.current = false;
    if (simliRef.current) {
      simliRef.current.disconnect();
      simliRef.current = null;
    }
    if (geminiRef.current) {
      await geminiRef.current.disconnect();
      geminiRef.current = null;
    }
    if (webrtcVideoRef.current) webrtcVideoRef.current.srcObject = null;
    if (webrtcAudioRef.current) webrtcAudioRef.current.srcObject = null;
  }, []);

  const startBroadcast = useCallback(async () => {
    setErrorBanner('');
    setIsConnecting(true);
    const c = configRef.current;

    // 0. Tự động mở Camera Host nếu chưa mở để MC AI nhìn thấy ngay khi lên sóng
    if (!hostStreamRef.current) {
      void ensureHostCamera(true);
    }

    // 1. Khởi động Simli HD SONG SONG ngay lập tức (chỉ khi đang bật khung MC AI — tắt khung sẽ tiết kiệm phút Simli!)
    const showMc = c.showMcPanel !== false;
    const useServerProxy = serverStatus.hasSimli && !c.simliApiKey.trim();
    const hasLocalSimli = Boolean(c.simliApiKey.trim() && c.simliFaceId.trim());
    const hasDualVideos = Boolean(c.idleVideoUrl.trim() || c.speakingVideoUrl.trim());
    const shouldStartSimli =
      showMc &&
      ((c.mcEngine === 'simli_hd' && (useServerProxy || hasLocalSimli)) ||
        (c.mcEngine === 'dual_video' && !hasDualVideos && (useServerProxy || hasLocalSimli)));

    if (shouldStartSimli) {
      const simli = new StudioSimliClient();
      simliRef.current = simli;
      void simli.connect({
        useServerProxy,
        hostPin: c.hostPin,
        apiKey: c.simliApiKey,
        faceId: c.simliFaceId,
        onVideoStream: (stream) => {
          if (webrtcVideoRef.current) {
            webrtcVideoRef.current.srcObject = stream;
            webrtcVideoRef.current.play().catch(() => {});
          }
          setSimliConnected(true);
        },
        onAudioStream: (stream) => {
          if (webrtcAudioRef.current) {
            webrtcAudioRef.current.srcObject = stream;
            webrtcAudioRef.current
              .play()
              .then(() => {
                simliAudioActiveRef.current = true;
                geminiRef.current?.setMuted(true);
              })
              .catch(() => {
                simliAudioActiveRef.current = false;
                geminiRef.current?.setMuted(false);
              });
          }
        },
        onStatus: (state, detail) => {
          setSimliStatus(detail || '');
          if (state === 'error') {
            setSimliConnected(false);
            simliAudioActiveRef.current = false;
            geminiRef.current?.setMuted(false);
            if (detail) setErrorBanner(`Simli HD: ${detail}`);
          }
        },
      });
    } else if (c.mcEngine === 'simli_hd') {
      setSimliStatus(showMc ? 'Chưa nhập Simli Key / Face ID' : 'Đã ẩn khung MC (chỉ giữ giọng nói)');
    }

    // 2. Kết nối Gemini Live (bọc try/finally để nút KHÔNG BAO GIỜ bị kẹt ở "Đang kết nối...")
    try {
      if (!geminiRef.current) geminiRef.current = new StudioGeminiLiveClient();
      await geminiRef.current.connect({
        apiKey: c.geminiApiKey,
        voiceName: c.mcVoice,
        systemInstruction: buildSystemPrompt(),
        useHostMic: true,
        muted: simliAudioActiveRef.current,
        voiceReplyMode: c.voiceReplyMode || 'instant',
        enableGoogleSearch: c.mode === 'news' || c.mode === 'reportage',
        callbacks: {
          onStateChange: (state, detail) => {
            if (state === 'connecting') {
              setIsConnecting(true);
              if (detail) setLiveSubtitle(detail);
            } else if (state === 'connected') {
              setIsLive(true);
              setIsConnecting(false);
              lastSpokenEndRef.current = Date.now();
              setLiveSubtitle('Đã lên sóng trực tiếp! MC AI đang mở đầu chương trình...');
              setTimeout(() => {
                const hostDisplay = (c.hostName || c.ownerContact.split('-')[0] || 'anh Kim Tuyến').trim();
                const vnNow = getVietnamTimeInfo();
                geminiRef.current?.sendPrompt(
                  `Hiện tại theo giờ Việt Nam là ${vnNow.formatted}. Hãy nói 1-2 câu mở đầu chào đúng buổi (${vnNow.partOfDay}) tới ${hostDisplay} (người dẫn chương trình đồng hành cùng bạn) và quý khán giả đến với chương trình "${c.showTitle}" — chủ đề "${c.episodeTitle}", rồi mời mọi người gửi bình luận tương tác.`,
                  false
                );
              }, 350);
            } else if (state === 'error') {
              setIsLive(false);
              setIsConnecting(false);
              if (detail) {
                setErrorBanner(detail);
                setLiveSubtitle(detail);
              }
            } else if (state === 'idle') {
              setIsLive(false);
            }
          },
          onSpeakingChange: (speaking) => {
            setIsSpeaking(speaking);
            if (!speaking) {
              lastSpokenEndRef.current = Date.now();
            }
          },
          onMicVolume: (level) => {
            if (level > 0.085) {
              lastHostSpeechTsRef.current = Date.now();
            }
          },
          onUserTranscript: (text, isFinal) => {
            lastHostSpeechTsRef.current = Date.now();
            const now = performance.now();
            if (isFinal || now - lastHostSubTsRef.current >= 220) {
              lastHostSubTsRef.current = now;
              setHostSubtitle(text);
            }
            if (isFinal) {
              if (hostClearTimerRef.current !== null) window.clearTimeout(hostClearTimerRef.current);
              hostClearTimerRef.current = window.setTimeout(() => setHostSubtitle(''), 5500);
            }
          },
          onModelTranscript: (text, isFinal) => {
            const now = performance.now();
            if (isFinal || now - lastSubtitleTsRef.current >= 240) {
              lastSubtitleTsRef.current = now;
              setLiveSubtitle(text);
            }
          },
          onOutputAudioChunk: (float32, sampleRate) => {
            if (simliRef.current) {
              simliRef.current.sendPcm16k(resampleTo16kInt16(float32, sampleRate));
            }
          },
          onTurnComplete: () => {
            simliRef.current?.flushBuffer();
          },
          onInterrupt: () => {
            simliRef.current?.clearBuffer();
          },
          onError: (msg) => setErrorBanner(msg),
        },
      });
    } catch (err: any) {
      setErrorBanner(`Lỗi khởi động phiên Live: ${err?.message || err}`);
      setIsLive(false);
    } finally {
      setIsConnecting(false);
    }
  }, [buildSystemPrompt, ensureHostCamera, serverStatus.hasSimli]);

  // ─── KẾT NỐI ĐỌC BÌNH LUẬN TỰ ĐỘNG (YouTube + Facebook + TikTok Bridge + Web Audience) ───
  useEffect(() => {
    // 1. Web Audience BroadcastChannel (tức thì trên cùng máy)
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(`ai_live_studio_audience_${config.audienceRoom || 'main'}`);
        bc.onmessage = (ev) => {
          if (ev.data?.text) ingestComments([ev.data]);
        };
      }
    } catch {}

    // 2. Web Audience Serverless polling
    let lastWebTs = Date.now() - 60_000;
    const webTimer = window.setInterval(async () => {
      const list = await fetchWebAudienceComments(config.audienceRoom || 'main', lastWebTs);
      if (list.length > 0) {
        lastWebTs = Math.max(...list.map((x) => x.timestamp));
        ingestComments(list);
      }
    }, 4000);

    return () => {
      bc?.close();
      window.clearInterval(webTimer);
    };
  }, [config.audienceRoom, ingestComments]);

  // YouTube Live polling
  useEffect(() => {
    if (!config.youtubeEnabled || !config.youtubeUrl.trim()) {
      setFeedStatuses((s) => ({ ...s, youtube: 'Tắt' }));
      return;
    }
    let cancelled = false;
    let liveChatId = '';
    let pageToken = '';
    let timer = 0;

    const poll = async () => {
      if (cancelled) return;
      const res = await fetchYoutubeComments({
        videoUrl: config.youtubeUrl,
        apiKey: config.youtubeApiKey || undefined,
        liveChatId,
        pageToken,
      });
      if (cancelled) return;
      if (res.error) {
        setFeedStatuses((s) => ({ ...s, youtube: 'Lỗi kết nối' }));
        timer = window.setTimeout(poll, 10000);
        return;
      }
      liveChatId = res.liveChatId;
      pageToken = res.nextPageToken;
      setFeedStatuses((s) => ({ ...s, youtube: '🟢 Đang hút' }));
      ingestComments(res.comments);
      timer = window.setTimeout(poll, res.pollingIntervalMillis);
    };
    void poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [config.youtubeEnabled, config.youtubeUrl, config.youtubeApiKey, ingestComments]);

  // Facebook Fanpage Live polling
  useEffect(() => {
    if (!config.facebookEnabled || !config.facebookLiveVideoId.trim()) {
      setFeedStatuses((s) => ({ ...s, facebook: 'Tắt' }));
      return;
    }
    let cancelled = false;
    const poll = async () => {
      if (cancelled) return;
      const res = await fetchFacebookComments({
        liveVideoId: config.facebookLiveVideoId,
        accessToken: config.facebookAccessToken || undefined,
      });
      if (cancelled) return;
      if (res.error) {
        setFeedStatuses((s) => ({ ...s, facebook: 'Lỗi Token/ID' }));
      } else {
        setFeedStatuses((s) => ({ ...s, facebook: '🟢 Đang hút' }));
        ingestComments(res.comments);
      }
    };
    void poll();
    const id = window.setInterval(poll, 6000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [config.facebookEnabled, config.facebookLiveVideoId, config.facebookAccessToken, ingestComments]);

  // TikTok Live local bridge WebSocket (mở .bat 1 lần, đổi ID kênh ngay trên web!)
  useEffect(() => {
    if (!config.tiktokEnabled || !config.tiktokBridgeUrl.trim()) {
      setFeedStatuses((s) => ({ ...s, tiktok: 'Tắt' }));
      return;
    }
    let ws: WebSocket | null = null;
    const sendConnect = (name?: string) => {
      const clean = String(name ?? configRef.current.tiktokUsername ?? '').replace(/^@/, '').trim();
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      if (clean) {
        ws.send(JSON.stringify({ action: 'connect', username: clean }));
      }
    };
    const onManualConnect = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      sendConnect(detail);
    };
    window.addEventListener('tiktok-bridge-connect', onManualConnect);

    try {
      ws = new WebSocket(config.tiktokBridgeUrl.trim());
      setFeedStatuses((s) => ({ ...s, tiktok: 'Đang nối cầu nối...' }));
      ws.onopen = () => {
        const clean = (configRef.current.tiktokUsername || '').replace(/^@/, '').trim();
        if (clean) {
          ws?.send(JSON.stringify({ action: 'connect', username: clean }));
          setFeedStatuses((s) => ({ ...s, tiktok: `Đang nối @${clean}...` }));
        } else {
          setFeedStatuses((s) => ({ ...s, tiktok: '🟡 Sẵn sàng — nhập ID kênh' }));
        }
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data || '{}'));
          if (msg?.type === 'status') {
            if (msg.status === 'connected') {
              setFeedStatuses((s) => ({ ...s, tiktok: `🟢 Đang hút @${msg.username}` }));
            } else if (msg.status === 'connecting') {
              setFeedStatuses((s) => ({ ...s, tiktok: `Đang nối @${msg.username}...` }));
            } else if (msg.status === 'error') {
              setFeedStatuses((s) => ({ ...s, tiktok: `⚠️ ${msg.detail || 'Lỗi kết nối'}` }));
            } else {
              setFeedStatuses((s) => ({ ...s, tiktok: '🟡 Sẵn sàng — nhập ID kênh' }));
            }
            return;
          }
          if (msg?.text && msg?.author) {
            ingestComments([
              {
                id: msg.id || `tt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                author: String(msg.author),
                text: String(msg.text),
                platform: 'tiktok',
                timestamp: Date.now(),
              },
            ]);
          }
        } catch {}
      };
      ws.onerror = () => setFeedStatuses((s) => ({ ...s, tiktok: 'Chưa mở file .bat' }));
      ws.onclose = () => setFeedStatuses((s) => ({ ...s, tiktok: 'Ngắt cầu nối' }));
    } catch {
      setFeedStatuses((s) => ({ ...s, tiktok: 'Sai URL' }));
    }
    return () => {
      window.removeEventListener('tiktok-bridge-connect', onManualConnect);
      try { ws?.close(); } catch {}
    };
  }, [config.tiktokEnabled, config.tiktokBridgeUrl, ingestComments]);

  // ─── TỰ ĐỘNG GỬI KHUNG HÌNH CAMERA CHO MC AI NHÌN THỜI GIAN THỰC (1 giây/ảnh nhẹ khi đang lên sóng) ───
  useEffect(() => {
    const vid = visionVideoRef.current;
    if (vid) {
      vid.srcObject = hostStream;
      if (hostStream) void vid.play().catch(() => {});
    }
    if (!isLive || !hostStream) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    const sendOneFrame = () => {
      const v = visionVideoRef.current;
      if (!geminiRef.current?.connected || !ctx || !v || v.readyState < 2 || !v.videoWidth) return;
      const maxW = 640;
      const scale = Math.min(1, maxW / v.videoWidth);
      const w = Math.max(160, Math.round(v.videoWidth * scale));
      const h = Math.max(90, Math.round(v.videoHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.drawImage(v, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      const base64 = dataUrl.split(',')[1];
      if (base64) {
        geminiRef.current.sendVideoFrame(base64);
      }
    };

    const startTimer = window.setTimeout(sendOneFrame, 350);
    const id = window.setInterval(sendOneFrame, 1000);
    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(id);
    };
  }, [isLive, hostStream]);

  // ─── TỰ ĐỘNG ĐỌC BÌNH LUẬN KHÁN GIẢ (KHÔNG tự dẫn chen ngang khi 2 người đang đối thoại!) ───
  useEffect(() => {
    if (!isLive || !config.autoPilotEnabled) return;
    const timer = window.setInterval(() => {
      if (!geminiRef.current?.connected || isSpeakingRef.current) return;
      // Không bao giờ chen ngang khi Host đang nói hoặc vừa dừng lấy hơi (< 6 giây)!
      if (Date.now() - lastHostSpeechTsRef.current < 6000) return;
      const idleMs = Date.now() - lastSpokenEndRef.current;
      if (idleMs < 1800) return;

      const nextComment = commentsRef.current.find((c) => !c.answered && !c.skipped);
      if (nextComment) {
        lastSpokenEndRef.current = Date.now();
        cueComment(nextComment);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLive, config.autoPilotEnabled, cueComment]);

  useEffect(() => {
    return () => {
      void stopBroadcast();
      if (hostStream) hostStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`studio-shell ${cleanMode ? 'clean-mode' : ''}`}>
      <video
        ref={visionVideoRef}
        autoPlay
        muted
        playsInline
        style={{ position: 'fixed', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
      />
      <div className="stage-wrap">
        {/* Thanh công cụ phía trên sân khấu */}
        {!cleanMode && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              background: '#0d1323',
              border: '1px solid rgba(148,163,184,0.16)',
              borderRadius: '14px',
              padding: '9px 12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`studio-btn ${isLive ? 'danger' : 'emerald'}`}
                onClick={() => (isLive || isConnecting ? void stopBroadcast() : void startBroadcast())}
                style={{ padding: '8px 16px', fontSize: '0.84rem' }}
              >
                <Power size={15} />
                {isConnecting ? 'Hủy kết nối...' : isLive ? 'Dừng phát sóng' : 'Bắt đầu lên sóng'}
              </button>

              <button
                type="button"
                className="studio-btn"
                onClick={() => {
                  const next = !micMuted;
                  setMicMuted(next);
                  geminiRef.current?.setMicMuted(next);
                }}
              >
                {micMuted ? <MicOff size={14} color="#f87171" /> : <Mic size={14} color="#34d399" />}
                {micMuted ? 'Micro TẮT' : 'Micro Host'}
              </button>

              <button type="button" className="studio-btn" onClick={() => void toggleHostCamera()}>
                {hostStream ? <Camera size={14} color="#38bdf8" /> : <CameraOff size={14} />}
                {hostStream ? 'Camera BẬT' : 'Camera Host'}
              </button>

              <button
                type="button"
                className="studio-btn"
                onClick={() => updateConfig({ showMcPanel: config.showMcPanel === false ? true : false })}
                title="Ẩn/hiện khung hình MC AI trên sân khấu (khi ẩn, bạn tự ra giữa trường quay; tắt trước khi lên sóng sẽ không tốn phút Simli)"
              >
                {config.showMcPanel === false ? <EyeOff size={14} color="#f59e0b" /> : <Tv size={14} color="#38bdf8" />}
                {config.showMcPanel === false ? 'MC AI: ẨN' : 'MC AI: BẬT'}
              </button>

              <button
                type="button"
                className="studio-btn"
                onClick={() => {
                  const next = (config.voiceReplyMode || 'instant') === 'instant' ? 'speaker_safe' : 'instant';
                  updateConfig({ voiceReplyMode: next });
                }}
                title="Đổi chế độ nhạy Micro (áp dụng từ lần Lên sóng tiếp theo): Siêu nhạy phản hồi tức thì như ChatGPT (khuyên đeo tai nghe) / Chống vọng loa ngoài"
              >
                {(config.voiceReplyMode || 'instant') === 'instant' ? '🎧 Siêu nhạy' : '🔊 Chống vọng'}
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                className="studio-btn"
                onClick={() => updateConfig({ aspectRatio: config.aspectRatio === '16:9' ? '9:16' : '16:9' })}
                title="Đổi khung ngang (YouTube/Facebook) hoặc dọc (TikTok)"
              >
                {config.aspectRatio === '16:9' ? <Monitor size={14} /> : <Smartphone size={14} />}
                {config.aspectRatio}
              </button>
              <button
                type="button"
                className="studio-btn primary"
                onClick={() => setCleanMode(true)}
                title="Ẩn toàn bộ bảng điều khiển để phát thẳng lên OBS / TikTok / YouTube"
              >
                <Maximize2 size={14} /> Lên sóng sạch
              </button>
            </div>
          </div>
        )}

        {!cleanMode && errorBanner && (
          <div style={{ background: 'rgba(220,38,38,0.16)', border: '1px solid rgba(248,113,113,0.45)', color: '#fecaca', padding: '8px 12px', borderRadius: '10px', fontSize: '0.79rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span>⚠️ {errorBanner}</span>
            <button type="button" className="studio-btn" style={{ padding: '2px 8px', fontSize: '0.7rem' }} onClick={() => setErrorBanner('')}>Đóng</button>
          </div>
        )}

        <StudioStage
          config={config}
          isLive={isLive}
          isSpeaking={isSpeaking}
          liveSubtitle={liveSubtitle}
          hostSubtitle={hostSubtitle}
          activeComment={activeComment}
          activeProduct={activeProduct}
          activeSegment={activeSegment}
          mcVisionEnabled={Boolean(hostStream)}
          simliConnected={simliConnected}
          simliStatus={simliStatus}
          hostStream={hostStream}
          webrtcVideoRef={webrtcVideoRef}
          webrtcAudioRef={webrtcAudioRef}
          cleanMode={cleanMode}
          onExitCleanMode={() => setCleanMode(false)}
        />
      </div>

      {!cleanMode && (
        <ControlDock
          config={config}
          serverStatus={serverStatus}
          onChange={updateConfig}
          comments={comments}
          onCueComment={cueComment}
          onSkipComment={handleSkipComment}
          onClearComments={handleClearComments}
          onAddManualComment={handleAddManualComment}
          onPlaySegment={playSegment}
          onSpotlightProduct={spotlightProduct}
          feedStatuses={feedStatuses}
        />
      )}
    </div>
  );
}

export default App;
