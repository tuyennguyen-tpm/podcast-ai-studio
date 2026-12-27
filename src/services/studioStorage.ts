import type { ShowMode, StudioConfig } from '../types';

const STORAGE_KEY = 'ai_live_studio_config_v1';

export const MODE_LABELS: Record<ShowMode, { label: string; badge: string; desc: string; color: string }> = {
  podcast: {
    label: 'Podcast & Talkshow',
    badge: 'PODCAST LIVE',
    desc: 'Trò chuyện 2 chiều ấm áp, tự nhiên cùng Host và khán giả',
    color: '#0284c7',
  },
  news: {
    label: 'Bản tin Thời sự',
    badge: 'THỜI SỰ TRỰC TIẾP',
    desc: 'Dẫn bản tin trang trọng, tự tra cứu tin mới qua Google Search',
    color: '#dc2626',
  },
  reportage: {
    label: 'Phóng sự & Chuyên đề',
    badge: 'PHÓNG SỰ ĐẶC BIỆT',
    desc: 'Dẫn chuyện sâu sắc kèm khung chiếu ảnh/video phóng sự (B-roll)',
    color: '#7c3aed',
  },
  sales: {
    label: 'Livestream Bán hàng',
    badge: 'MEGA LIVE BÁN HÀNG',
    desc: 'Tự đọc bình luận, gọi tên khách, tư vấn giá & khuyến mãi chuẩn xác',
    color: '#ea580c',
  },
};

export const DEFAULT_STUDIO_CONFIG: StudioConfig = {
  showTitle: 'AI LIVE STUDIO',
  episodeTitle: 'Trò chuyện & Cập nhật trực tiếp cùng MC AI',
  hostName: 'anh Kim Tuyến',
  ownerContact: 'Kim Tuyến - 0899661982 - 0912083018',
  tickerText: 'Kim Tuyến - 0899661982 - 0912083018 • Chào mừng quý khán giả đến với chương trình phát sóng trực tiếp — Hãy gửi bình luận để MC AI tương tác ngay trên sóng!',
  mode: 'podcast',
  aspectRatio: '16:9',
  backdropId: 'tv_thoi_su_hd',
  customBackdropUrl: '',
  customBackdrops: [],
  layoutPreset: 'rounded_studio',
  hostBgMode: 'remove',
  mcBgMode: 'off',
  showHostCamera: true,
  showMcPanel: true,
  autoPilotEnabled: true,
  autoFillerSeconds: 22,
  maxReplySentences: 3,
  voiceReplyMode: 'speaker_safe',
  audienceRoom: 'main',

  mcName: 'MC Minh Anh AI',
  mcPersona: 'Duyên dáng, tự nhiên, giọng truyền cảm, phản xạ thông minh như biên tập viên truyền hình chuyên nghiệp.',
  mcVoice: 'Aoede',
  mcEngine: 'simli_hd',
  idleVideoUrl: '',
  speakingVideoUrl: '',
  avatarImageUrl: '',

  geminiApiKey: '',
  simliApiKey: '',
  simliFaceId: '',
  hostPin: '',

  youtubeEnabled: false,
  youtubeUrl: '',
  youtubeApiKey: '',
  tiktokEnabled: false,
  tiktokUsername: '',
  tiktokBridgeUrl: 'ws://localhost:8765',
  facebookEnabled: false,
  facebookLiveVideoId: '',
  facebookAccessToken: '',

  knowledgeText: '',
  products: [
    {
      id: 'prod-1',
      name: 'Sản phẩm mẫu số 1',
      price: '299.000đ',
      promo: 'Miễn ship đơn từ 500k',
      description: 'Thay thế bằng thông tin sản phẩm thật của bạn để MC tư vấn chính xác 100%, không bịa giá.',
    },
  ],
  segments: [
    {
      id: 'seg-1',
      title: 'Điểm tin nổi bật trong ngày',
      category: 'news',
      script: 'MC hãy tra cứu nhanh 2-3 tin tức thời sự Việt Nam nổi bật hôm nay và điểm tin ngắn gọn, trang trọng cho khán giả.',
    },
    {
      id: 'seg-2',
      title: 'Phóng sự chuyên đề: Công nghệ AI trong đời sống',
      category: 'reportage',
      script: 'MC dẫn mở đầu chuyên đề phóng sự về ứng dụng trí tuệ nhân tạo tại cộng đồng địa phương, giọng truyền cảm, sâu sắc.',
    },
  ],
};

export function loadStudioConfig(): StudioConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STUDIO_CONFIG };
    const parsed = JSON.parse(raw) as Partial<StudioConfig>;
    const legacyCustom = (parsed.customBackdropUrl || '').trim();
    const loadedCustomList = Array.isArray(parsed.customBackdrops)
      ? parsed.customBackdrops.filter((u): u is string => typeof u === 'string' && u.trim().length > 0).slice(0, 3)
      : legacyCustom
        ? [legacyCustom]
        : [];
    return {
      ...DEFAULT_STUDIO_CONFIG,
      ...parsed,
      hostName: (parsed.hostName || DEFAULT_STUDIO_CONFIG.hostName || 'anh Kim Tuyến').trim(),
      ownerContact: (parsed.ownerContact || DEFAULT_STUDIO_CONFIG.ownerContact).trim(),
      customBackdrops: loadedCustomList,
      customBackdropUrl: legacyCustom || loadedCustomList[0] || '',
      showMcPanel: parsed.showMcPanel !== false,
      voiceReplyMode: parsed.voiceReplyMode === 'speaker_safe' ? 'speaker_safe' : 'instant',
      products: Array.isArray(parsed.products) ? parsed.products : DEFAULT_STUDIO_CONFIG.products,
      segments: Array.isArray(parsed.segments) ? parsed.segments : DEFAULT_STUDIO_CONFIG.segments,
    };
  } catch {
    return { ...DEFAULT_STUDIO_CONFIG };
  }
}

export function saveStudioConfig(cfg: StudioConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota error
  }
}
