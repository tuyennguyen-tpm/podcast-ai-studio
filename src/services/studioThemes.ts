export type StudioBackdropId =
  | 'news_tv'
  | 'podcast_warm'
  | 'cyber_ai'
  | 'cinema_doc'
  | 'sales_vip'
  | 'morning_fresh'
  | 'royal_conference'
  | 'custom';

export type StudioLayoutPreset =
  | 'rounded_studio'
  | 'split_equal'
  | 'mc_focus_pip'
  | 'host_focus_pip';

export interface StudioBackdropTemplate {
  id: StudioBackdropId;
  name: string;
  tag: string;
  backgroundCss: string;
  accentColor: string;
  frameBorderColor: string;
  glowCss: string;
}

export const STUDIO_BACKDROPS: StudioBackdropTemplate[] = [
  {
    id: 'news_tv',
    name: 'Thời sự Truyền hình',
    tag: 'TV NEWS',
    backgroundCss:
      'radial-gradient(circle at 18% 22%, rgba(220,38,38,0.34), transparent 46%), radial-gradient(circle at 82% 75%, rgba(37,99,235,0.38), transparent 50%), repeating-linear-gradient(90deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 44px), linear-gradient(145deg, #0b1630 0%, #070d1f 55%, #190913 100%)',
    accentColor: '#ef4444',
    frameBorderColor: 'rgba(96, 165, 250, 0.55)',
    glowCss: '0 0 28px rgba(37, 99, 235, 0.35)',
  },
  {
    id: 'podcast_warm',
    name: 'Podcast Ấm áp',
    tag: 'PODCAST',
    backgroundCss:
      'radial-gradient(circle at 25% 18%, rgba(245,158,11,0.32), transparent 48%), radial-gradient(circle at 78% 80%, rgba(180,83,9,0.28), transparent 52%), repeating-linear-gradient(0deg, rgba(255,235,205,0.028) 0 2px, transparent 2px 26px), linear-gradient(155deg, #1c130d 0%, #120d0a 58%, #26170c 100%)',
    accentColor: '#f59e0b',
    frameBorderColor: 'rgba(251, 191, 36, 0.5)',
    glowCss: '0 0 28px rgba(245, 158, 11, 0.32)',
  },
  {
    id: 'cyber_ai',
    name: 'Công nghệ AI Tương lai',
    tag: 'AI TECH',
    backgroundCss:
      'radial-gradient(circle at 16% 20%, rgba(168,85,247,0.38), transparent 45%), radial-gradient(circle at 84% 25%, rgba(6,182,212,0.32), transparent 48%), repeating-linear-gradient(90deg, rgba(56,189,248,0.05) 0 1px, transparent 1px 40px), repeating-linear-gradient(0deg, rgba(168,85,247,0.04) 0 1px, transparent 1px 40px), linear-gradient(155deg, #09061a 0%, #0d102b 55%, #071929 100%)',
    accentColor: '#06b6d4',
    frameBorderColor: 'rgba(34, 211, 238, 0.55)',
    glowCss: '0 0 30px rgba(168, 85, 247, 0.38)',
  },
  {
    id: 'cinema_doc',
    name: 'Phóng sự Điện ảnh',
    tag: 'REPORTAGE',
    backgroundCss:
      'radial-gradient(circle at 50% 8%, rgba(148,163,184,0.28), transparent 44%), radial-gradient(circle at 12% 88%, rgba(124,58,237,0.24), transparent 45%), linear-gradient(180deg, #1b2232 0%, #0c101a 58%, #04060c 100%)',
    accentColor: '#8b5cf6',
    frameBorderColor: 'rgba(196, 181, 253, 0.45)',
    glowCss: '0 0 26px rgba(139, 92, 246, 0.3)',
  },
  {
    id: 'sales_vip',
    name: 'Livestream Bán hàng VIP',
    tag: 'MEGA SALE',
    backgroundCss:
      'radial-gradient(circle at 20% 25%, rgba(251,146,60,0.36), transparent 48%), radial-gradient(circle at 82% 72%, rgba(225,29,72,0.34), transparent 50%), linear-gradient(145deg, #2b0b16 0%, #170812 55%, #2b1407 100%)',
    accentColor: '#fb923c',
    frameBorderColor: 'rgba(253, 186, 116, 0.6)',
    glowCss: '0 0 30px rgba(251, 146, 60, 0.36)',
  },
  {
    id: 'morning_fresh',
    name: 'Chào Buổi Sáng',
    tag: 'TALKSHOW',
    backgroundCss:
      'radial-gradient(circle at 22% 18%, rgba(16,185,129,0.34), transparent 48%), radial-gradient(circle at 78% 82%, rgba(56,189,248,0.3), transparent 52%), linear-gradient(155deg, #062825 0%, #0a1c28 55%, #0b2638 100%)',
    accentColor: '#10b981',
    frameBorderColor: 'rgba(110, 231, 183, 0.5)',
    glowCss: '0 0 26px rgba(16, 185, 129, 0.32)',
  },
  {
    id: 'royal_conference',
    name: 'Hội nghị & Tọa đàm',
    tag: 'CHÍNH LUẬN',
    backgroundCss:
      'radial-gradient(circle at 50% 0%, rgba(59,130,246,0.34), transparent 52%), repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0 12px, transparent 12px 24px), linear-gradient(160deg, #0b1b3a 0%, #071226 60%, #040914 100%)',
    accentColor: '#3b82f6',
    frameBorderColor: 'rgba(147, 197, 253, 0.55)',
    glowCss: '0 0 28px rgba(59, 130, 246, 0.34)',
  },
  {
    id: 'custom',
    name: 'Ảnh nền riêng của bạn',
    tag: 'TÙY CHỈNH',
    backgroundCss: 'linear-gradient(155deg, #0f172a 0%, #020617 100%)',
    accentColor: '#38bdf8',
    frameBorderColor: 'rgba(125, 211, 252, 0.55)',
    glowCss: '0 0 26px rgba(56, 189, 248, 0.3)',
  },
];

export const STUDIO_LAYOUTS: Array<{ id: StudioLayoutPreset; label: string; desc: string }> = [
  { id: 'rounded_studio', label: '2 khung nổi', desc: 'Lộ rõ phông nền trường quay phía sau' },
  { id: 'split_equal', label: 'Chia đôi 50/50', desc: 'Sát nhau gọn đẹp kiểu TV đôi' },
  { id: 'mc_focus_pip', label: 'MC lớn + Host nhỏ', desc: 'Chuẩn Bản tin Thời sự / Phóng sự' },
  { id: 'host_focus_pip', label: 'Host lớn + MC nhỏ', desc: 'Chuẩn Livestream Bán hàng' },
];

export function getBackdropTemplate(id?: StudioBackdropId): StudioBackdropTemplate {
  return STUDIO_BACKDROPS.find((b) => b.id === id) || STUDIO_BACKDROPS[0];
}
