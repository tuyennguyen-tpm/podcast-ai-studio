import type { StudioBackdropId, StudioLayoutPreset } from './services/studioThemes';
import type { PersonBgMode } from './services/personSegmenter';

export type ShowMode = 'podcast' | 'news' | 'reportage' | 'sales';
export type AspectRatio = '16:9' | '9:16';
export type McEngineMode = 'simli_hd' | 'dual_video' | 'voice_orb';
export type CommentPlatform = 'youtube' | 'tiktok' | 'facebook' | 'web';

export interface AudienceComment {
  id: string;
  author: string;
  text: string;
  platform: CommentPlatform;
  timestamp: number;
  answered?: boolean;
  skipped?: boolean;
}

export interface ProductItem {
  id: string;
  /** Mã chốt đơn ngắn gọn (VD: SP1, SP2, SP3) để khách chỉ cần gõ mã */
  code?: string;
  name: string;
  price: string;
  originalPrice?: string;
  promo?: string;
  stockNote?: string;
  description: string;
  imageUrl?: string;
  /** Clip video ngắn (.mp4/.webm hoặc link) quay cảnh cầm sản phẩm trên tay để chiếu trực tiếp khi MC chào bán */
  videoUrl?: string;
}

export interface MediaSegment {
  id: string;
  title: string;
  category: 'news' | 'reportage';
  script: string;
  /** Link ảnh hoặc video B-roll phóng sự (.mp4/.jpg/.png) */
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
}

export interface ServerConfigStatus {
  hasSimli: boolean;
  hasDefaultFaceId: boolean;
  hasYoutube: boolean;
  hasFacebook: boolean;
  requiresPin: boolean;
  hasGeminiEnv: boolean;
}

export interface StudioConfig {
  showTitle: string;
  episodeTitle: string;
  /** Tên/cách xưng hô với người dẫn chương trình (Host) để MC luôn nhớ & chào đúng */
  hostName?: string;
  ownerContact: string;
  tickerText: string;
  mode: ShowMode;
  aspectRatio: AspectRatio;
  backdropId: StudioBackdropId;
  customBackdropUrl: string;
  /** Danh sách tối đa 3 ảnh phông nền riêng đã tải lên */
  customBackdrops?: string[];
  layoutPreset: StudioLayoutPreset;
  hostBgMode: PersonBgMode;
  mcBgMode: PersonBgMode;
  showHostCamera: boolean;
  /** Bật/tắt khung hình MC AI trên sân khấu (ẩn vẫn giữ tiếng MC hậu trường; tắt trước khi live sẽ không mở Simli) */
  showMcPanel?: boolean;
  autoPilotEnabled: boolean;
  autoFillerSeconds: number;
  maxReplySentences: number;
  /** Chế độ phản hồi thoại: 'instant' = Siêu nhạy như ChatGPT Voice (tai nghe); 'speaker_safe' = Chống vọng loa ngoài */
  voiceReplyMode?: 'instant' | 'speaker_safe';
  audienceRoom: string;

  // MC Profile & Engine
  mcName: string;
  mcPersona: string;
  mcVoice: 'Aoede' | 'Puck' | 'Charon' | 'Kore';
  mcEngine: McEngineMode;
  idleVideoUrl: string;
  speakingVideoUrl: string;
  avatarImageUrl: string;

  // Keys (chỉ dùng khi chưa cấu hình ẩn trên Vercel Environment Variables)
  geminiApiKey: string;
  simliApiKey: string;
  simliFaceId: string;
  hostPin: string;

  // Social Live comment feeds
  youtubeEnabled: boolean;
  youtubeUrl: string;
  youtubeApiKey: string;
  tiktokEnabled: boolean;
  tiktokUsername?: string;
  tiktokBridgeUrl: string;
  facebookEnabled: boolean;
  facebookLiveVideoId: string;
  facebookAccessToken: string;

  // Content
  knowledgeText: string;
  products: ProductItem[];
  segments: MediaSegment[];
}
