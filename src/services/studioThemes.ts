export type StudioBackdropId =
  | 'tv_thoi_su_hd'
  | 'tv_chinh_luan_vn_hd'
  | 'tv_ban_tin_sang_hd'
  | 'tv_tai_chinh_hd'
  | 'tv_talkshow_go_hd'
  | 'tv_showroom_vip_hd'
  | 'tdp_wood_globe'
  | 'civic_admin'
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
  imageUrl?: string;
  backgroundCss: string;
  accentColor: string;
  frameBorderColor: string;
  glowCss: string;
}

export const STUDIO_BACKDROPS: StudioBackdropTemplate[] = [
  {
    id: 'tv_thoi_su_hd',
    name: 'Thời sự Địa cầu HD',
    tag: 'ĐÀI TH • MỚI',
    imageUrl: '/backdrops/tv_thoi_su_hd.jpg',
    backgroundCss: 'linear-gradient(145deg, #0b1630 0%, #1c130d 100%)',
    accentColor: '#3b82f6',
    frameBorderColor: 'rgba(96, 165, 250, 0.58)',
    glowCss: '0 0 28px rgba(59, 130, 246, 0.35)',
  },
  {
    id: 'tv_chinh_luan_vn_hd',
    name: 'Chính luận Đô thị VN',
    tag: 'ĐÀI TH • MỚI',
    imageUrl: '/backdrops/tv_chinh_luan_vn_hd.jpg',
    backgroundCss: 'linear-gradient(145deg, #0284c7 0%, #e2e8f0 100%)',
    accentColor: '#dc2626',
    frameBorderColor: 'rgba(248, 113, 113, 0.6)',
    glowCss: '0 0 28px rgba(220, 38, 38, 0.32)',
  },
  {
    id: 'tv_ban_tin_sang_hd',
    name: 'Bản tin Buổi sáng HD',
    tag: 'ĐÀI TH • MỚI',
    imageUrl: '/backdrops/tv_ban_tin_sang_hd.jpg',
    backgroundCss: 'linear-gradient(145deg, #bae6fd 0%, #f8fafc 100%)',
    accentColor: '#0284c7',
    frameBorderColor: 'rgba(56, 189, 248, 0.65)',
    glowCss: '0 0 26px rgba(2, 132, 199, 0.32)',
  },
  {
    id: 'tv_tai_chinh_hd',
    name: 'Tài chính Quốc tế HD',
    tag: 'ĐÀI TH • MỚI',
    imageUrl: '/backdrops/tv_tai_chinh_hd.jpg',
    backgroundCss: 'linear-gradient(145deg, #091326 0%, #1e293b 100%)',
    accentColor: '#06b6d4',
    frameBorderColor: 'rgba(34, 211, 238, 0.58)',
    glowCss: '0 0 28px rgba(6, 182, 212, 0.34)',
  },
  {
    id: 'tv_talkshow_go_hd',
    name: 'Talkshow Gỗ ấm HD',
    tag: 'ĐÀI TH • MỚI',
    imageUrl: '/backdrops/tv_talkshow_go_hd.jpg',
    backgroundCss: 'linear-gradient(155deg, #1c130d 0%, #120d0a 58%, #26170c 100%)',
    accentColor: '#f59e0b',
    frameBorderColor: 'rgba(251, 191, 36, 0.55)',
    glowCss: '0 0 28px rgba(245, 158, 11, 0.34)',
  },
  {
    id: 'tv_showroom_vip_hd',
    name: 'Showroom Bán hàng HD',
    tag: 'ĐÀI TH • MỚI',
    imageUrl: '/backdrops/tv_showroom_vip_hd.jpg',
    backgroundCss: 'linear-gradient(145deg, #2b0b16 0%, #170812 55%, #2b1407 100%)',
    accentColor: '#fb923c',
    frameBorderColor: 'rgba(253, 186, 116, 0.62)',
    glowCss: '0 0 30px rgba(251, 146, 60, 0.36)',
  },
  {
    id: 'tdp_wood_globe',
    name: 'Trường quay Gỗ & Địa cầu',
    tag: 'MẪU ĐẸP 1',
    imageUrl: '/backdrops/tdp_wood_globe_3d.svg',
    backgroundCss: 'linear-gradient(145deg, #0b1630 0%, #1c130d 100%)',
    accentColor: '#3b82f6',
    frameBorderColor: 'rgba(96, 165, 250, 0.55)',
    glowCss: '0 0 28px rgba(59, 130, 246, 0.35)',
  },
  {
    id: 'civic_admin',
    name: 'Thông tin & Hành chính',
    tag: 'MẪU ĐẸP 2',
    imageUrl: '/backdrops/civic_admin_3d.svg',
    backgroundCss: 'linear-gradient(145deg, #0284c7 0%, #e0f2fe 100%)',
    accentColor: '#dc2626',
    frameBorderColor: 'rgba(56, 189, 248, 0.65)',
    glowCss: '0 0 28px rgba(2, 132, 199, 0.35)',
  },
  {
    id: 'news_tv',
    name: 'Thời sự 3D Truyền hình',
    tag: 'TV NEWS 3D',
    imageUrl: '/backdrops/news_tv_3d.svg',
    backgroundCss: 'linear-gradient(145deg, #0b1630 0%, #070d1f 55%, #190913 100%)',
    accentColor: '#ef4444',
    frameBorderColor: 'rgba(96, 165, 250, 0.55)',
    glowCss: '0 0 28px rgba(37, 99, 235, 0.35)',
  },
  {
    id: 'podcast_warm',
    name: 'Podcast 3D Phòng gỗ ấm',
    tag: 'PODCAST 3D',
    imageUrl: '/backdrops/podcast_3d.svg',
    backgroundCss: 'linear-gradient(155deg, #1c130d 0%, #120d0a 58%, #26170c 100%)',
    accentColor: '#f59e0b',
    frameBorderColor: 'rgba(251, 191, 36, 0.5)',
    glowCss: '0 0 28px rgba(245, 158, 11, 0.32)',
  },
  {
    id: 'cyber_ai',
    name: 'Công nghệ AI 3D Tương lai',
    tag: 'AI TECH 3D',
    imageUrl: '/backdrops/cyber_ai_3d.svg',
    backgroundCss: 'linear-gradient(155deg, #09061a 0%, #0d102b 55%, #071929 100%)',
    accentColor: '#06b6d4',
    frameBorderColor: 'rgba(34, 211, 238, 0.55)',
    glowCss: '0 0 30px rgba(168, 85, 247, 0.38)',
  },
  {
    id: 'cinema_doc',
    name: 'Phóng sự 3D Điện ảnh',
    tag: 'REPORTAGE 3D',
    imageUrl: '/backdrops/reportage_3d.svg',
    backgroundCss: 'linear-gradient(180deg, #1b2232 0%, #0c101a 58%, #04060c 100%)',
    accentColor: '#8b5cf6',
    frameBorderColor: 'rgba(196, 181, 253, 0.45)',
    glowCss: '0 0 26px rgba(139, 92, 246, 0.3)',
  },
  {
    id: 'sales_vip',
    name: 'Bán hàng VIP 3D',
    tag: 'MEGA SALE 3D',
    imageUrl: '/backdrops/sales_3d.svg',
    backgroundCss: 'linear-gradient(145deg, #2b0b16 0%, #170812 55%, #2b1407 100%)',
    accentColor: '#fb923c',
    frameBorderColor: 'rgba(253, 186, 116, 0.6)',
    glowCss: '0 0 30px rgba(251, 146, 60, 0.36)',
  },
  {
    id: 'royal_conference',
    name: 'Hội nghị & Tọa đàm 3D',
    tag: 'CHÍNH LUẬN 3D',
    imageUrl: '/backdrops/conference_3d.svg',
    backgroundCss: 'linear-gradient(160deg, #0b1b3a 0%, #071226 60%, #040914 100%)',
    accentColor: '#3b82f6',
    frameBorderColor: 'rgba(147, 197, 253, 0.55)',
    glowCss: '0 0 28px rgba(59, 130, 246, 0.34)',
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
