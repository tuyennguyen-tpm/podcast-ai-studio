import React, { useState } from 'react';
import {
  BookOpen,
  MessageSquare,
  Play,
  Plus,
  Radio,
  Settings,
  ShoppingBag,
  Trash2,
  Tv,
} from 'lucide-react';
import type {
  AudienceComment,
  MediaSegment,
  ProductItem,
  ServerConfigStatus,
  ShowMode,
  StudioConfig,
} from '../types';
import { MODE_LABELS } from '../services/studioStorage';
import { STUDIO_BACKDROPS, STUDIO_LAYOUTS } from '../services/studioThemes';

interface ControlDockProps {
  config: StudioConfig;
  serverStatus: ServerConfigStatus;
  onChange: (patch: Partial<StudioConfig>) => void;
  comments: AudienceComment[];
  onCueComment: (c: AudienceComment) => void;
  onSkipComment: (id: string) => void;
  onClearComments: () => void;
  onAddManualComment: (author: string, text: string) => void;
  onPlaySegment: (seg: MediaSegment) => void;
  onSpotlightProduct: (prod: ProductItem) => void;
  feedStatuses: { youtube: string; tiktok: string; facebook: string };
}

type DockTab = 'queue' | 'program' | 'news' | 'sales' | 'settings';

const MODE_DEFAULT_BACKDROP: Record<ShowMode, StudioConfig['backdropId']> = {
  podcast: 'tv_talkshow_go_hd',
  news: 'tv_thoi_su_hd',
  reportage: 'tv_tai_chinh_hd',
  sales: 'tv_showroom_vip_hd',
};

export const ControlDock: React.FC<ControlDockProps> = React.memo(({
  config,
  serverStatus,
  onChange,
  comments,
  onCueComment,
  onSkipComment,
  onClearComments,
  onAddManualComment,
  onPlaySegment,
  onSpotlightProduct,
  feedStatuses,
}) => {
  const [tab, setTab] = useState<DockTab>('queue');
  const [testAuthor, setTestAuthor] = useState('');
  const [testText, setTestText] = useState('');

  const [newProdName, setNewProdName] = useState('');
  const [newProdCode, setNewProdCode] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdOldPrice, setNewProdOldPrice] = useState('');
  const [newProdPromo, setNewProdPromo] = useState('');
  const [newProdStock, setNewProdStock] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [newProdVideoUrl, setNewProdVideoUrl] = useState('');

  const MAX_CUSTOM_BACKDROPS = 3;
  const customBackdrops = (
    Array.isArray(config.customBackdrops) && config.customBackdrops.length > 0
      ? config.customBackdrops
      : config.customBackdropUrl
        ? [config.customBackdropUrl]
        : []
  ).slice(0, MAX_CUSTOM_BACKDROPS);

  const handleCompressBackdropFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    const remaining = MAX_CUSTOM_BACKDROPS - customBackdrops.length;
    if (remaining <= 0) {
      window.alert(`Bạn đã tải đủ ${MAX_CUSTOM_BACKDROPS} ảnh nền mẫu. Hãy bấm nút × để xóa bớt 1 ảnh trước khi tải thêm.`);
      return;
    }
    const picked = files.slice(0, remaining);
    const readOne = (file: File): Promise<string | null> =>
      new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const maxW = 1280;
            const scale = Math.min(1, maxW / (img.width || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              resolve(canvas.toDataURL('image/jpeg', 0.78));
            } else {
              resolve(null);
            }
          };
          img.onerror = () => resolve(null);
          img.src = String(reader.result || '');
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });

    void Promise.all(picked.map(readOne)).then((urls) => {
      const valid = urls.filter((u): u is string => Boolean(u));
      if (!valid.length) return;
      const merged = [...customBackdrops, ...valid].slice(0, MAX_CUSTOM_BACKDROPS);
      onChange({
        customBackdrops: merged,
        customBackdropUrl: valid[valid.length - 1],
        backdropId: 'custom',
      });
    });
  };

  const handleRemoveCustomBackdrop = (idx: number) => {
    const removed = customBackdrops[idx];
    const nextList = customBackdrops.filter((_, i) => i !== idx);
    const nextActive =
      config.customBackdropUrl === removed ? nextList[0] || '' : config.customBackdropUrl;
    onChange({
      customBackdrops: nextList,
      customBackdropUrl: nextActive,
      backdropId: nextList.length === 0 && config.backdropId === 'custom' ? 'tv_thoi_su_hd' : config.backdropId,
    });
  };

  const handleCompressProductImage = (file: File, onDone: (dataUrl: string) => void) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 560;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onDone(canvas.toDataURL('image/jpeg', 0.84));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const [newSegTitle, setNewSegTitle] = useState('');
  const [newSegCat, setNewSegCat] = useState<'news' | 'reportage'>('news');
  const [newSegScript, setNewSegScript] = useState('');
  const [newSegMediaUrl, setNewSegMediaUrl] = useState('');
  const [newSegMediaType, setNewSegMediaType] = useState<'image' | 'video'>('image');

  const pendingCount = comments.filter((c) => !c.answered && !c.skipped).length;
  const audienceLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?view=audience&room=${encodeURIComponent(config.audienceRoom || 'main')}`
      : '';

  const tabs: Array<{ id: DockTab; label: string; icon: React.ReactNode }> = [
    { id: 'queue', label: `Hàng đợi (${pendingCount})`, icon: <MessageSquare size={14} /> },
    { id: 'program', label: 'Chế độ', icon: <Tv size={14} /> },
    { id: 'news', label: 'Thời sự', icon: <BookOpen size={14} /> },
    { id: 'sales', label: 'Bán hàng', icon: <ShoppingBag size={14} /> },
    { id: 'settings', label: 'MC & Key', icon: <Settings size={14} /> },
  ];

  return (
    <aside className="dock-panel">
      {/* Thanh Tab */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', borderBottom: '1px solid rgba(148,163,184,0.16)', background: '#090e1c' }}>
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              style={{
                border: 'none',
                borderBottom: active ? '2px solid #38bdf8' : '2px solid transparent',
                background: active ? 'rgba(56,189,248,0.12)' : 'transparent',
                color: active ? '#7dd3fc' : '#94a3b8',
                padding: '10px 4px',
                fontSize: '0.7rem',
                fontWeight: 700,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '3px',
                cursor: 'pointer',
              }}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Nội dung từng tab */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* ─── TAB 1: HÀNG ĐỢI BÌNH LUẬN TỰ ĐỘNG ─── */}
        {tab === 'queue' && (
          <>
            <div style={{ background: '#131b30', borderRadius: '11px', padding: '10px', border: '1px solid rgba(148,163,184,0.16)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Radio size={14} color={config.autoPilotEnabled ? '#10b981' : '#94a3b8'} />
                  Tự động đọc &amp; trả lời 100%
                </span>
                <input
                  type="checkbox"
                  checked={config.autoPilotEnabled}
                  onChange={(e) => onChange({ autoPilotEnabled: e.target.checked })}
                />
              </label>
              <div style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <span>YT: <strong style={{ color: '#e2e8f0' }}>{feedStatuses.youtube}</strong></span>
                <span>TT: <strong style={{ color: '#e2e8f0' }}>{feedStatuses.tiktok}</strong></span>
                <span>FB: <strong style={{ color: '#e2e8f0' }}>{feedStatuses.facebook}</strong></span>
              </div>
              {audienceLink && (
                <div style={{ fontSize: '0.69rem', color: '#7dd3fc', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', background: '#090e1b', padding: '5px 8px', borderRadius: '7px' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Link dự phòng (FB cá nhân): {audienceLink}
                  </span>
                  <button
                    type="button"
                    className="studio-btn"
                    style={{ padding: '3px 7px', fontSize: '0.66rem', flexShrink: 0 }}
                    onClick={() => window.open(audienceLink, '_blank')}
                  >
                    Mở
                  </button>
                </div>
              )}
            </div>

            {/* Ô thử nghiệm nhanh câu hỏi khán giả */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div className="field-label">Gửi thử câu hỏi khán giả (kiểm tra nhanh):</div>
              <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: '6px' }}>
                <input
                  className="studio-input"
                  placeholder="Tên khách"
                  value={testAuthor}
                  onChange={(e) => setTestAuthor(e.target.value)}
                />
                <input
                  className="studio-input"
                  placeholder="Nội dung câu hỏi..."
                  value={testText}
                  onChange={(e) => setTestText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && testText.trim()) {
                      onAddManualComment(testAuthor || 'Chị Lan', testText.trim());
                      setTestText('');
                    }
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  className="studio-btn primary"
                  style={{ flex: 1 }}
                  disabled={!testText.trim()}
                  onClick={() => {
                    onAddManualComment(testAuthor || 'Chị Lan', testText.trim());
                    setTestText('');
                  }}
                >
                  <Plus size={14} /> Thêm vào hàng đợi
                </button>
                {comments.length > 0 && (
                  <button type="button" className="studio-btn" onClick={onClearComments}>
                    Xóa hết
                  </button>
                )}
              </div>
            </div>

            {/* Danh sách bình luận */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {comments.length === 0 && (
                <div style={{ textAlign: 'center', color: '#64748b', fontSize: '0.78rem', padding: '18px 8px', border: '1px dashed rgba(148,163,184,0.2)', borderRadius: '10px' }}>
                  Chưa có bình luận. Khi bật YouTube / TikTok / Fanpage hoặc gửi thử ở trên, câu hỏi sẽ tự chảy vào đây và MC tự đọc trả lời!
                </div>
              )}
              {comments.map((c) => (
                <div
                  key={c.id}
                  style={{
                    background: c.answered ? 'rgba(16,185,129,0.08)' : '#131b30',
                    border: c.answered ? '1px solid rgba(16,185,129,0.3)' : '1px solid rgba(148,163,184,0.18)',
                    borderRadius: '10px',
                    padding: '8px 10px',
                    opacity: c.skipped ? 0.45 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
                      <span className={`platform-chip ${c.platform}`}>{c.platform}</span>
                      <strong style={{ fontSize: '0.76rem', color: '#e2e8f0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {c.author}
                      </strong>
                    </div>
                    {c.answered && <span style={{ fontSize: '0.66rem', color: '#34d399', fontWeight: 700 }}>Đã trả lời</span>}
                  </div>
                  <div style={{ fontSize: '0.79rem', color: '#cbd5e1', lineHeight: 1.35 }}>{c.text}</div>
                  {!c.answered && !c.skipped && (
                    <div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
                      <button type="button" className="studio-btn emerald" style={{ flex: 1, padding: '4px 8px', fontSize: '0.72rem' }} onClick={() => onCueComment(c)}>
                        <Play size={12} /> Trả lời ngay
                      </button>
                      <button type="button" className="studio-btn" style={{ padding: '4px 8px', fontSize: '0.72rem' }} onClick={() => onSkipComment(c.id)}>
                        Bỏ qua
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {/* ─── TAB 2: CHẾ ĐỘ CHƯƠNG TRÌNH ─── */}
        {tab === 'program' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px' }}>
              {(Object.keys(MODE_LABELS) as ShowMode[]).map((m) => {
                const meta = MODE_LABELS[m];
                const active = config.mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      onChange({
                        mode: m,
                        backdropId: MODE_DEFAULT_BACKDROP[m],
                      })
                    }
                    style={{
                      textAlign: 'left',
                      padding: '9px 10px',
                      borderRadius: '10px',
                      border: active ? `2px solid ${meta.color}` : '1px solid rgba(148,163,184,0.2)',
                      background: active ? 'rgba(255,255,255,0.06)' : '#131b30',
                      color: '#f8fafc',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontSize: '0.77rem', fontWeight: 800 }}>{active ? '✓ ' : ''}{meta.label}</div>
                    <div style={{ fontSize: '0.67rem', color: '#94a3b8', marginTop: '3px', lineHeight: 1.3 }}>{meta.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Khu vực tải lên tối đa 3 ảnh phông nền riêng của bạn */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', background: '#131b30', padding: '9px', borderRadius: '10px', border: '1px solid rgba(56,189,248,0.28)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                <span className="field-label" style={{ marginBottom: 0, color: '#bae6fd' }}>
                  📤 Ảnh phông nền mẫu của bạn ({customBackdrops.length}/{MAX_CUSTOM_BACKDROPS})
                </span>
                {customBackdrops.length < MAX_CUSTOM_BACKDROPS && (
                  <label
                    className="studio-btn primary"
                    style={{ padding: '4px 9px', fontSize: '0.7rem', cursor: 'pointer' }}
                  >
                    + Tải ảnh (tối đa {MAX_CUSTOM_BACKDROPS})
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        handleCompressBackdropFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                {[0, 1, 2].map((slotIdx) => {
                  const url = customBackdrops[slotIdx];
                  const isActive = Boolean(url) && config.backdropId === 'custom' && config.customBackdropUrl === url;
                  if (!url) {
                    return (
                      <label
                        key={slotIdx}
                        style={{
                          height: '52px',
                          borderRadius: '8px',
                          border: '1px dashed rgba(148,163,184,0.35)',
                          background: '#090e1b',
                          color: '#64748b',
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          textAlign: 'center',
                        }}
                      >
                        + Ảnh mẫu {slotIdx + 1}
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            handleCompressBackdropFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    );
                  }
                  return (
                    <div key={slotIdx} style={{ position: 'relative', height: '52px' }}>
                      <button
                        type="button"
                        onClick={() => onChange({ customBackdropUrl: url, backdropId: 'custom' })}
                        title={`Dùng ảnh mẫu ${slotIdx + 1}`}
                        style={{
                          width: '100%',
                          height: '100%',
                          borderRadius: '8px',
                          border: isActive ? '2.5px solid #38bdf8' : '1px solid rgba(148,163,184,0.3)',
                          backgroundImage: `url("${url}")`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                          padding: 0,
                          cursor: 'pointer',
                          position: 'relative',
                          overflow: 'hidden',
                        }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            left: '3px',
                            bottom: '3px',
                            background: isActive ? '#0284c7' : 'rgba(2,6,23,0.78)',
                            color: '#fff',
                            fontSize: '0.58rem',
                            fontWeight: 800,
                            padding: '1px 5px',
                            borderRadius: '4px',
                          }}
                        >
                          {isActive ? '✓ Đang dùng' : `Mẫu ${slotIdx + 1}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveCustomBackdrop(slotIdx);
                        }}
                        title="Xóa ảnh mẫu này"
                        style={{
                          position: 'absolute',
                          top: '-4px',
                          right: '-4px',
                          width: '17px',
                          height: '17px',
                          borderRadius: '50%',
                          border: '1px solid rgba(255,255,255,0.45)',
                          background: '#dc2626',
                          color: '#fff',
                          fontSize: '0.68rem',
                          fontWeight: 900,
                          lineHeight: 1,
                          padding: 0,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                Chọn được 2–3 ảnh cùng lúc. Bấm vào từng ô để đổi phông nền ngay trên sóng!
              </div>
            </div>

            {/* Bộ chọn Phông nền trường quay đa mẫu */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              <div className="field-label" style={{ marginBottom: 0 }}>🎨 Chọn mẫu phông nền trường quay ({STUDIO_BACKDROPS.length - 1} mẫu • 6 ảnh Đài TH HD):</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px' }}>
                {STUDIO_BACKDROPS.map((bg) => {
                  const active = (config.backdropId || 'news_tv') === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => onChange({ backdropId: bg.id })}
                      style={{
                        position: 'relative',
                        height: '58px',
                        borderRadius: '10px',
                        border: active ? `2.5px solid ${bg.accentColor}` : '1px solid rgba(148,163,184,0.24)',
                        backgroundImage:
                          bg.id === 'custom' && config.customBackdropUrl
                            ? `linear-gradient(rgba(2,6,23,0.35), rgba(2,6,23,0.55)), url("${config.customBackdropUrl}")`
                            : bg.imageUrl
                              ? `linear-gradient(rgba(2,6,23,0.18), rgba(2,6,23,0.52)), url("${bg.imageUrl}")`
                              : bg.backgroundCss,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        color: '#ffffff',
                        padding: '6px 8px',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        overflow: 'hidden',
                      }}
                    >
                      <span style={{ fontSize: '0.6rem', fontWeight: 900, opacity: 0.9, letterSpacing: '0.4px' }}>
                        {active ? '✓ ' : ''}{bg.tag}
                      </span>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
                        {bg.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {config.backdropId === 'custom' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', background: '#131b30', padding: '8px', borderRadius: '9px', border: '1px solid rgba(56,189,248,0.3)' }}>
                  <input
                    className="studio-input"
                    placeholder="Hoặc dán link ảnh nền (.jpg/.png/.webp)..."
                    value={config.customBackdropUrl.startsWith('data:') ? '' : config.customBackdropUrl}
                    onChange={(e) => onChange({ customBackdropUrl: e.target.value })}
                  />
                  {customBackdrops.length < MAX_CUSTOM_BACKDROPS && (
                    <label className="studio-btn primary" style={{ fontSize: '0.74rem', padding: '5px 10px', cursor: 'pointer' }}>
                      📤 Tải thêm ảnh nền từ máy (còn {MAX_CUSTOM_BACKDROPS - customBackdrops.length} ô)
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          handleCompressBackdropFiles(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>
              )}
            </div>

            {/* Tách nền AI thời gian thực cho Người dẫn (Host) và MC AI */}
            <div style={{ background: '#131b30', borderRadius: '10px', padding: '9px 10px', border: '1px solid rgba(56,189,248,0.28)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="field-label" style={{ marginBottom: 0, color: '#7dd3fc' }}>
                ✂️ AI Tự tách nền ghép vào phông trường quay (miễn phí 0đ):
              </div>
              {([
                { label: 'Người dẫn (Host)', key: 'hostBgMode' as const, val: config.hostBgMode || 'remove' },
                { label: 'MC AI (Simli HD)', key: 'mcBgMode' as const, val: config.mcBgMode || 'off' },
              ]).map((row) => (
                <div key={row.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#e2e8f0' }}>{row.label}</span>
                  <div style={{ display: 'inline-flex', gap: '4px' }}>
                    {([
                      { id: 'off' as const, text: 'Gốc' },
                      { id: 'blur' as const, text: 'Làm mờ' },
                      { id: 'remove' as const, text: 'Tách nền' },
                    ]).map((opt) => {
                      const active = row.val === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChange({ [row.key]: opt.id })}
                          style={{
                            border: active ? '1px solid #38bdf8' : '1px solid rgba(148,163,184,0.24)',
                            background: active ? '#0284c7' : '#090e1b',
                            color: active ? '#fff' : '#94a3b8',
                            borderRadius: '6px',
                            padding: '3px 7px',
                            fontSize: '0.67rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {opt.text}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Bộ chọn Bố cục khung Host & MC */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div className="field-label" style={{ marginBottom: 0 }}>📐 Bố cục khung Người dẫn &amp; MC:</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                {STUDIO_LAYOUTS.map((l) => {
                  const active = (config.layoutPreset || 'rounded_studio') === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onChange({ layoutPreset: l.id })}
                      style={{
                        textAlign: 'left',
                        padding: '7px 9px',
                        borderRadius: '9px',
                        border: active ? '2px solid #38bdf8' : '1px solid rgba(148,163,184,0.2)',
                        background: active ? 'rgba(56,189,248,0.16)' : '#131b30',
                        color: '#f8fafc',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '0.73rem', fontWeight: 800 }}>{active ? '✓ ' : ''}{l.label}</div>
                      <div style={{ fontSize: '0.65rem', color: '#94a3b8', marginTop: '2px' }}>{l.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="field-label">Tên chương trình / Kênh phát sóng</label>
              <input className="studio-input" value={config.showTitle} onChange={(e) => onChange({ showTitle: e.target.value })} />
            </div>
            <div>
              <label className="field-label">Chủ đề tập / Tiêu đề Lower-Third</label>
              <input className="studio-input" value={config.episodeTitle} onChange={(e) => onChange({ episodeTitle: e.target.value })} />
            </div>
            <div>
              <label className="field-label">Tên của bạn (để MC luôn nhớ &amp; xưng hô đúng)</label>
              <input
                className="studio-input"
                placeholder="VD: anh Kim Tuyến"
                value={config.hostName ?? 'anh Kim Tuyến'}
                onChange={(e) => onChange({ hostName: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Tên &amp; Hotline hiển thị trên sóng</label>
              <input
                className="studio-input"
                placeholder="VD: Kim Tuyến - 0899661982 - 0912083018"
                value={config.ownerContact}
                onChange={(e) => onChange({ ownerContact: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Dòng chữ chạy chân màn hình (Ticker)</label>
              <textarea className="studio-textarea" rows={2} value={config.tickerText} onChange={(e) => onChange({ tickerText: e.target.value })} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label className="field-label">Tự dẫn khi vắng khách (giây)</label>
                <input
                  type="number"
                  min={8}
                  max={180}
                  className="studio-input"
                  value={config.autoFillerSeconds}
                  onChange={(e) => onChange({ autoFillerSeconds: Number(e.target.value) || 22 })}
                />
              </div>
              <div>
                <label className="field-label">Số câu trả lời tối đa/lượt</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  className="studio-input"
                  value={config.maxReplySentences}
                  onChange={(e) => onChange({ maxReplySentences: Number(e.target.value) || 3 })}
                />
              </div>
            </div>
            <div>
              <label className="field-label">Kiến thức / Kịch bản chung nạp thêm cho MC</label>
              <textarea
                className="studio-textarea"
                rows={4}
                placeholder="Dán thông tin chương trình, quy tắc dẫn, số liệu, hotline, lưu ý riêng..."
                value={config.knowledgeText}
                onChange={(e) => onChange({ knowledgeText: e.target.value })}
              />
            </div>
          </>
        )}

        {/* ─── TAB 3: THỜI SỰ & PHÓNG SỰ (B-ROLL) ─── */}
        {tab === 'news' && (
          <>
            <div style={{ fontSize: '0.73rem', color: '#94a3b8', lineHeight: 1.4 }}>
              Tạo các mục <strong>Điểm tin Thời sự</strong> hoặc <strong>Phóng sự kèm ảnh/video B-roll</strong>. Bấm <strong>Phát mục này</strong> để MC tự dẫn &amp; chiếu hình ngay trên sân khấu (khi vắng khách MC cũng tự luân phiên dẫn!).
            </div>

            {config.segments.map((seg) => (
              <div key={seg.id} style={{ background: '#131b30', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '10px', padding: '9px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                  <strong style={{ fontSize: '0.78rem', color: seg.category === 'news' ? '#fca5a5' : '#d8b4fe' }}>
                    {seg.category === 'news' ? '📰 ' : '🎬 '}
                    {seg.title}
                  </strong>
                  <button
                    type="button"
                    className="studio-btn"
                    style={{ padding: '3px 6px' }}
                    onClick={() => onChange({ segments: config.segments.filter((x) => x.id !== seg.id) })}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <div style={{ fontSize: '0.73rem', color: '#cbd5e1', lineHeight: 1.35 }}>{seg.script}</div>
                <button type="button" className="studio-btn primary" style={{ padding: '5px 10px', fontSize: '0.73rem' }} onClick={() => onPlaySegment(seg)}>
                  <Play size={12} /> MC dẫn mục này ngay
                </button>
              </div>
            ))}

            <div style={{ borderTop: '1px solid rgba(148,163,184,0.16)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div className="field-label">Thêm bản tin / phóng sự mới:</div>
              <select className="studio-select" value={newSegCat} onChange={(e) => setNewSegCat(e.target.value as 'news' | 'reportage')}>
                <option value="news">📰 Bản tin Thời sự</option>
                <option value="reportage">🎬 Phóng sự / Chuyên đề</option>
              </select>
              <input className="studio-input" placeholder="Tiêu đề mục..." value={newSegTitle} onChange={(e) => setNewSegTitle(e.target.value)} />
              <textarea className="studio-textarea" rows={2} placeholder="Nội dung gợi ý hoặc lệnh (VD: Tra cứu tin nóng hôm nay về...)" value={newSegScript} onChange={(e) => setNewSegScript(e.target.value)} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: '6px' }}>
                <input
                  className="studio-input"
                  placeholder="Dán link hoặc tải ảnh/video minh họa..."
                  value={
                    newSegMediaUrl.startsWith('data:')
                      ? '✅ Đã chọn ảnh từ máy'
                      : newSegMediaUrl.startsWith('blob:')
                        ? '✅ Đã chọn video từ máy'
                        : newSegMediaUrl
                  }
                  onChange={(e) => setNewSegMediaUrl(e.target.value)}
                />
                <select className="studio-select" value={newSegMediaType} onChange={(e) => setNewSegMediaType(e.target.value as 'image' | 'video')}>
                  <option value="image">Ảnh</option>
                  <option value="video">Video</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <label className="studio-btn primary" style={{ flex: 1, padding: '6px 10px', fontSize: '0.73rem', cursor: 'pointer' }}>
                  📤 Tải ảnh / video minh họa từ máy tính
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      if (f.type.startsWith('image/')) {
                        setNewSegMediaType('image');
                        handleCompressProductImage(f, setNewSegMediaUrl);
                      } else if (f.type.startsWith('video/')) {
                        setNewSegMediaType('video');
                        setNewSegMediaUrl(URL.createObjectURL(f));
                      }
                    }}
                  />
                </label>
                {newSegMediaUrl && (
                  <button
                    type="button"
                    className="studio-btn"
                    style={{ padding: '6px 9px', fontSize: '0.72rem' }}
                    onClick={() => setNewSegMediaUrl('')}
                  >
                    Xóa
                  </button>
                )}
              </div>
              <button
                type="button"
                className="studio-btn emerald"
                disabled={!newSegTitle.trim() || !newSegScript.trim()}
                onClick={() => {
                  onChange({
                    segments: [
                      ...config.segments,
                      {
                        id: `seg_${Date.now()}`,
                        title: newSegTitle.trim(),
                        category: newSegCat,
                        script: newSegScript.trim(),
                        mediaUrl: newSegMediaUrl.trim() || undefined,
                        mediaType: newSegMediaUrl.trim() ? newSegMediaType : undefined,
                      },
                    ],
                  });
                  setNewSegTitle('');
                  setNewSegScript('');
                  setNewSegMediaUrl('');
                }}
              >
                <Plus size={14} /> Thêm mục
              </button>
            </div>
          </>
        )}

        {/* ─── TAB 4: SẢN PHẨM BÁN HÀNG (TẢI ẢNH + MÃ CHỐT ĐƠN) ─── */}
        {tab === 'sales' && (
          <>
            <div style={{ fontSize: '0.73rem', color: '#94a3b8', lineHeight: 1.4 }}>
              Tải ảnh &amp; thông tin <strong>2–5 sản phẩm</strong> (kèm mã chốt đơn <strong>SP1, SP2, SP3...</strong>). Khi lên sóng, MC sẽ tự xoay vòng giới thiệu, kêu gọi chốt đơn và <strong>tự ghim đúng ảnh sản phẩm</strong> khi khách hỏi!
            </div>

            {config.products.map((p, idx) => {
              const prodCode = p.code || `SP${idx + 1}`;
              return (
                <div key={p.id} style={{ background: '#131b30', border: '1px solid rgba(251,146,60,0.35)', borderRadius: '11px', padding: '9px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', gap: '9px', alignItems: 'flex-start' }}>
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        style={{ width: '58px', height: '58px', objectFit: 'cover', borderRadius: '8px', border: '1px solid rgba(251,146,60,0.45)', flexShrink: 0, background: '#fff' }}
                      />
                    ) : (
                      <label
                        title="Bấm để tải ảnh sản phẩm"
                        style={{ width: '58px', height: '58px', borderRadius: '8px', border: '1px dashed rgba(251,146,60,0.6)', background: 'rgba(234,88,12,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.62rem', color: '#fdba74', textAlign: 'center', cursor: 'pointer', flexShrink: 0, padding: '4px' }}
                      >
                        + Ảnh
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            handleCompressProductImage(f, (dataUrl) => {
                              onChange({
                                products: config.products.map((x) => (x.id === p.id ? { ...x, imageUrl: dataUrl } : x)),
                              });
                            });
                          }}
                        />
                      </label>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '5px' }}>
                        <span style={{ fontSize: '0.64rem', fontWeight: 900, background: '#ea580c', color: '#fff', padding: '1px 6px', borderRadius: '5px' }}>
                          MÃ {prodCode}
                        </span>
                        <button
                          type="button"
                          className="studio-btn"
                          style={{ padding: '2px 6px' }}
                          onClick={() => onChange({ products: config.products.filter((x) => x.id !== p.id) })}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.8rem', marginTop: '2px' }}>{p.name}</div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '1px' }}>
                        <strong style={{ color: '#fb923c', fontSize: '0.84rem' }}>{p.price}</strong>
                        {p.originalPrice && (
                          <span style={{ color: '#64748b', fontSize: '0.7rem', textDecoration: 'line-through' }}>{p.originalPrice}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {p.promo && <div style={{ fontSize: '0.7rem', color: '#6ee7b7' }}>🎁 {p.promo}</div>}
                  {p.stockNote && <div style={{ fontSize: '0.69rem', color: '#fde68a' }}>🔥 {p.stockNote}</div>}
                  {p.videoUrl && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', background: 'rgba(124,58,237,0.16)', border: '1px solid rgba(167,139,250,0.4)', borderRadius: '7px', padding: '3px 7px', fontSize: '0.67rem', color: '#ddd6fe' }}>
                      <span>🎬 Đã gắn clip cầm SP</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            products: config.products.map((x) => (x.id === p.id ? { ...x, videoUrl: undefined } : x)),
                          })
                        }
                        style={{ background: 'transparent', border: 'none', color: '#fca5a5', cursor: 'pointer', fontWeight: 800, fontSize: '0.7rem', padding: 0 }}
                      >
                        × Bỏ clip
                      </button>
                    </div>
                  )}
                  <div style={{ fontSize: '0.72rem', color: '#cbd5e1', lineHeight: 1.35 }}>{p.description}</div>
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                    <button type="button" className="studio-btn primary" style={{ flex: 1, padding: '5px 9px', fontSize: '0.72rem' }} onClick={() => onSpotlightProduct({ ...p, code: prodCode })}>
                      <Play size={12} /> Ghim &amp; chào bán
                    </button>
                    <label className="studio-btn" style={{ padding: '5px 8px', fontSize: '0.69rem', cursor: 'pointer' }} title="Gắn video ngắn quay cảnh cầm sản phẩm (.mp4/.webm)">
                      🎬 {p.videoUrl ? 'Đổi clip' : 'Clip SP'}
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          const url = URL.createObjectURL(f);
                          onChange({
                            products: config.products.map((x) => (x.id === p.id ? { ...x, videoUrl: url } : x)),
                          });
                        }}
                      />
                    </label>
                    {p.imageUrl && (
                      <label className="studio-btn" style={{ padding: '5px 8px', fontSize: '0.7rem', cursor: 'pointer' }}>
                        Đổi ảnh
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            handleCompressProductImage(f, (dataUrl) => {
                              onChange({
                                products: config.products.map((x) => (x.id === p.id ? { ...x, imageUrl: dataUrl } : x)),
                              });
                            });
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              );
            })}

            <div style={{ borderTop: '1px solid rgba(148,163,184,0.16)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div className="field-label">Thêm sản phẩm mới (có tải ảnh thật):</div>
              <div style={{ display: 'flex', gap: '7px', alignItems: 'center' }}>
                <label className="studio-btn" style={{ fontSize: '0.73rem', padding: '6px 10px', cursor: 'pointer', flexShrink: 0 }}>
                  📤 {newProdImageUrl ? 'Đổi ảnh SP' : 'Tải ảnh sản phẩm'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      handleCompressProductImage(f, setNewProdImageUrl);
                    }}
                  />
                </label>
                {newProdImageUrl && (
                  <img src={newProdImageUrl} alt="Xem trước" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #fb923c', background: '#fff' }} />
                )}
                <input
                  className="studio-input"
                  placeholder={`Mã (VD: SP${config.products.length + 1})`}
                  value={newProdCode}
                  onChange={(e) => setNewProdCode(e.target.value.toUpperCase())}
                />
              </div>
              <input className="studio-input" placeholder="Tên sản phẩm..." value={newProdName} onChange={(e) => setNewProdName(e.target.value)} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <input className="studio-input" placeholder="Giá bán live (VD: 299k)" value={newProdPrice} onChange={(e) => setNewProdPrice(e.target.value)} />
                <input className="studio-input" placeholder="Giá gốc (VD: 450k)" value={newProdOldPrice} onChange={(e) => setNewProdOldPrice(e.target.value)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <input className="studio-input" placeholder="Khuyến mãi / Freeship" value={newProdPromo} onChange={(e) => setNewProdPromo(e.target.value)} />
                <input className="studio-input" placeholder="VD: Còn 15 suất cuối" value={newProdStock} onChange={(e) => setNewProdStock(e.target.value)} />
              </div>
              <textarea className="studio-textarea" rows={2} placeholder="Mô tả chất liệu, công dụng, size/màu, cách chốt đơn..." value={newProdDesc} onChange={(e) => setNewProdDesc(e.target.value)} />
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <label className="studio-btn" style={{ flex: 1, fontSize: '0.71rem', padding: '5px 9px', cursor: 'pointer' }}>
                  🎬 {newProdVideoUrl ? 'Đã chọn clip cầm SP (bấm để đổi)' : 'Tải clip ngắn cầm SP (.mp4) — tùy chọn'}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setNewProdVideoUrl(URL.createObjectURL(f));
                    }}
                  />
                </label>
                {newProdVideoUrl && (
                  <button type="button" className="studio-btn" style={{ padding: '5px 8px', fontSize: '0.69rem' }} onClick={() => setNewProdVideoUrl('')}>
                    Xóa
                  </button>
                )}
              </div>
              <button
                type="button"
                className="studio-btn emerald"
                disabled={!newProdName.trim() || !newProdPrice.trim()}
                onClick={() => {
                  const nextCode = (newProdCode || `SP${config.products.length + 1}`).trim();
                  onChange({
                    products: [
                      ...config.products,
                      {
                        id: `prod_${Date.now()}`,
                        code: nextCode,
                        name: newProdName.trim(),
                        price: newProdPrice.trim(),
                        originalPrice: newProdOldPrice.trim() || undefined,
                        promo: newProdPromo.trim() || undefined,
                        stockNote: newProdStock.trim() || undefined,
                        description: newProdDesc.trim(),
                        imageUrl: newProdImageUrl || undefined,
                        videoUrl: newProdVideoUrl || undefined,
                      },
                    ],
                  });
                  setNewProdName('');
                  setNewProdCode('');
                  setNewProdPrice('');
                  setNewProdOldPrice('');
                  setNewProdPromo('');
                  setNewProdStock('');
                  setNewProdDesc('');
                  setNewProdImageUrl('');
                  setNewProdVideoUrl('');
                }}
              >
                <Plus size={14} /> Thêm sản phẩm lên kệ live
              </button>
            </div>
          </>
        )}

        {/* ─── TAB 5: CÀI ĐẶT MC, KHÓA & KẾT NỐI MXH ─── */}
        {tab === 'settings' && (
          <>
            <div style={{ background: '#131b30', borderRadius: '10px', padding: '9px', border: '1px solid rgba(148,163,184,0.18)', fontSize: '0.72rem', lineHeight: 1.55 }}>
              <strong>Trạng thái khóa ẩn máy chủ Vercel:</strong>{' '}
              Simli: {serverStatus.hasSimli ? '✅' : '⚪'} •
              YouTube: {serverStatus.hasYoutube ? '✅' : '⚪'} •
              Facebook: {serverStatus.hasFacebook ? '✅' : '⚪'} •
              Mã Host PIN: {serverStatus.requiresPin ? '🔒 Bật' : '⚪'}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px' }}>
              <div>
                <label className="field-label">Tên MC AI</label>
                <input className="studio-input" value={config.mcName} onChange={(e) => onChange({ mcName: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Giọng đọc Gemini Live</label>
                <select className="studio-select" value={config.mcVoice} onChange={(e) => onChange({ mcVoice: e.target.value as StudioConfig['mcVoice'] })}>
                  <option value="Aoede">Nữ — Aoede (ấm áp)</option>
                  <option value="Kore">Nữ — Kore (trẻ trung)</option>
                  <option value="Puck">Nam — Puck (sôi nổi)</option>
                  <option value="Charon">Nam — Charon (trầm)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="field-label">Tính cách &amp; phong cách dẫn</label>
              <textarea className="studio-textarea" rows={2} value={config.mcPersona} onChange={(e) => onChange({ mcPersona: e.target.value })} />
            </div>

            <div>
              <label className="field-label">Hình ảnh MC (Tự động dự phòng nếu Simli rớt)</label>
              <select className="studio-select" value={config.mcEngine} onChange={(e) => onChange({ mcEngine: e.target.value as StudioConfig['mcEngine'] })}>
                <option value="simli_hd">Simli HD WebRTC (khớp môi 1:1 — tự fallback về 2 Video)</option>
                <option value="dual_video">2 Video Nghe &amp; Nói (0đ vĩnh viễn, siêu mượt)</option>
                <option value="voice_orb">Sân khấu sóng âm Studio (siêu nhẹ)</option>
              </select>
            </div>

            <div>
              <label className="field-label">Link Video Đang Nghe (.mp4) — Dự phòng miễn phí</label>
              <input className="studio-input" placeholder="https://.../nghe.mp4" value={config.idleVideoUrl} onChange={(e) => onChange({ idleVideoUrl: e.target.value })} />
            </div>
            <div>
              <label className="field-label">Link Video Đang Nói (.mp4) — Dự phòng miễn phí</label>
              <input className="studio-input" placeholder="https://.../noi.mp4" value={config.speakingVideoUrl} onChange={(e) => onChange({ speakingVideoUrl: e.target.value })} />
            </div>
            <div>
              <label className="field-label">Link Ảnh chân dung dự phòng (.jpg/.png)</label>
              <input className="studio-input" placeholder="https://.../mc.jpg" value={config.avatarImageUrl} onChange={(e) => onChange({ avatarImageUrl: e.target.value })} />
            </div>

            <div style={{ borderTop: '1px solid rgba(148,163,184,0.16)', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#7dd3fc' }}>🔑 Khóa API (lưu riêng trong trình duyệt máy Host)</div>
              <div>
                <label className="field-label">1. Google Gemini API Key (bắt buộc để AI nói chuyện)</label>
                <input type="password" className="studio-input" placeholder="Dán mã AIza..." value={config.geminiApiKey} onChange={(e) => onChange({ geminiApiKey: e.target.value })} />
              </div>
              <div>
                <label className="field-label">2. Simli API Key (để MC lên hình video HD)</label>
                <input type="password" className="studio-input" placeholder={serverStatus.hasSimli ? 'Đã ẩn an toàn trên Vercel (có thể để trống)' : 'Dán Simli API Key...'} value={config.simliApiKey} onChange={(e) => onChange({ simliApiKey: e.target.value })} />
              </div>
              <div>
                <label className="field-label">3. Simli Face ID (mã khuôn mặt UUID)</label>
                <input className="studio-input" placeholder="Ví dụ: 084479bf-de7c-4df0-8d9c-..." value={config.simliFaceId} onChange={(e) => onChange({ simliFaceId: e.target.value })} />
              </div>
              {serverStatus.requiresPin && (
                <div>
                  <label className="field-label">Mã khóa Host PIN</label>
                  <input type="password" className="studio-input" placeholder="Nhập Host PIN..." value={config.hostPin} onChange={(e) => onChange({ hostPin: e.target.value })} />
                </div>
              )}
            </div>

            <div style={{ borderTop: '1px solid rgba(148,163,184,0.16)', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#fbbf24' }}>📡 Đọc bình luận trực tiếp từ MXH</div>

              {/* YouTube */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
                <input type="checkbox" checked={config.youtubeEnabled} onChange={(e) => onChange({ youtubeEnabled: e.target.checked })} />
                YouTube Live (API chính thức)
              </label>
              {config.youtubeEnabled && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <input className="studio-input" placeholder="Dán link buổi YouTube Live..." value={config.youtubeUrl} onChange={(e) => onChange({ youtubeUrl: e.target.value })} />
                  {!serverStatus.hasYoutube && (
                    <input type="password" className="studio-input" placeholder="YouTube Data API v3 Key..." value={config.youtubeApiKey} onChange={(e) => onChange({ youtubeApiKey: e.target.value })} />
                  )}
                </div>
              )}

              {/* TikTok */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
                <input type="checkbox" checked={config.tiktokEnabled} onChange={(e) => onChange({ tiktokEnabled: e.target.checked })} />
                TikTok Live (qua file cầu nối .bat trên máy)
              </label>
              {config.tiktokEnabled && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ display: 'flex', gap: '5px' }}>
                    <input
                      className="studio-input"
                      placeholder="Nhập ID / @tên kênh TikTok đang Live..."
                      value={config.tiktokUsername || ''}
                      onChange={(e) => onChange({ tiktokUsername: e.target.value.replace(/^@/, '') })}
                    />
                    <button
                      type="button"
                      className="studio-btn primary"
                      style={{ flexShrink: 0, padding: '6px 10px', fontSize: '0.72rem' }}
                      onClick={() =>
                        window.dispatchEvent(
                          new CustomEvent('tiktok-bridge-connect', {
                            detail: (config.tiktokUsername || '').replace(/^@/, '').trim(),
                          })
                        )
                      }
                    >
                      Kết nối
                    </button>
                  </div>
                  <div style={{ fontSize: '0.67rem', color: '#94a3b8', lineHeight: 1.35 }}>
                    Trạng thái: <strong style={{ color: '#e2e8f0' }}>{feedStatuses.tiktok}</strong> • Chỉ cần mở file <code>CHAY_CAU_NOI_TIKTOK.bat</code> 1 lần, đổi ID kênh ngay tại đây!
                  </div>
                  <input className="studio-input" placeholder="ws://localhost:8765" value={config.tiktokBridgeUrl} onChange={(e) => onChange({ tiktokBridgeUrl: e.target.value })} />
                </div>
              )}

              {/* Facebook Fanpage */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
                <input type="checkbox" checked={config.facebookEnabled} onChange={(e) => onChange({ facebookEnabled: e.target.checked })} />
                Facebook Fanpage Live
              </label>
              {config.facebookEnabled && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <input className="studio-input" placeholder="Live Video ID trên Fanpage..." value={config.facebookLiveVideoId} onChange={(e) => onChange({ facebookLiveVideoId: e.target.value })} />
                  {!serverStatus.hasFacebook && (
                    <input type="password" className="studio-input" placeholder="Facebook Page Access Token..." value={config.facebookAccessToken} onChange={(e) => onChange({ facebookAccessToken: e.target.value })} />
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
});
