import React, { useEffect, useRef, useState } from 'react';
import { Mic, Radio, ShoppingBag, Tv, Video } from 'lucide-react';
import type { AudienceComment, MediaSegment, ProductItem, StudioConfig } from '../types';
import { MODE_LABELS } from '../services/studioStorage';
import { getBackdropTemplate } from '../services/studioThemes';
import { getVietnamTimeInfo } from '../services/geminiLive';
import { SegmentedCanvasOverlay } from './SegmentedCanvasOverlay';

/** Đồng hồ giờ Việt Nam (GMT+7) tách riêng để nhảy mỗi giây mà không làm render lại video/sân khấu */
const VietnamLiveClock: React.FC<{ compact?: boolean }> = React.memo(({ compact }) => {
  const [info, setInfo] = useState(() => getVietnamTimeInfo());
  useEffect(() => {
    const id = window.setInterval(() => setInfo(getVietnamTimeInfo()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div
      style={{
        background: 'rgba(2,6,23,0.84)',
        border: '1px solid rgba(56,189,248,0.42)',
        color: '#e0f2fe',
        padding: compact ? '3px 7px' : '4px 9px',
        borderRadius: '7px',
        fontSize: compact ? '0.62rem' : '0.7rem',
        fontWeight: 800,
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        flexShrink: 0,
      }}
      title="Giờ Việt Nam (GMT+7) thời gian thực"
    >
      🕒 {info.time}{compact ? '' : ` • ${info.date}`}
    </div>
  );
});

interface StudioStageProps {
  config: StudioConfig;
  isLive: boolean;
  isSpeaking: boolean;
  liveSubtitle: string;
  hostSubtitle?: string;
  activeComment: AudienceComment | null;
  activeProduct: ProductItem | null;
  activeSegment: MediaSegment | null;
  mcVisionEnabled?: boolean;
  simliConnected: boolean;
  simliStatus: string;
  hostStream: MediaStream | null;
  webrtcVideoRef: React.RefObject<HTMLVideoElement | null>;
  webrtcAudioRef: React.RefObject<HTMLAudioElement | null>;
  cleanMode: boolean;
  onExitCleanMode: () => void;
}

export const StudioStage: React.FC<StudioStageProps> = React.memo(({
  config,
  isLive,
  isSpeaking,
  liveSubtitle,
  hostSubtitle,
  activeComment,
  activeProduct,
  activeSegment,
  mcVisionEnabled,
  simliConnected,
  simliStatus,
  hostStream,
  webrtcVideoRef,
  webrtcAudioRef,
  cleanMode,
  onExitCleanMode,
}) => {
  const hostVideoRef = useRef<HTMLVideoElement | null>(null);
  const idleVideoRef = useRef<HTMLVideoElement | null>(null);
  const speakVideoRef = useRef<HTMLVideoElement | null>(null);
  const [hostCutoutState, setHostCutoutState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [mcCutoutState, setMcCutoutState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  useEffect(() => {
    const el = hostVideoRef.current;
    if (!el) return;
    el.srcObject = hostStream;
    if (hostStream) el.play().catch(() => {});
  }, [hostStream]);

  useEffect(() => {
    const idleEl = idleVideoRef.current;
    const speakEl = speakVideoRef.current;
    if (isSpeaking) {
      speakEl?.play().catch(() => {});
      if (idleEl && config.speakingVideoUrl) { try { idleEl.pause(); } catch {} }
    } else {
      if (speakEl) { try { speakEl.pause(); } catch {} }
      idleEl?.play().catch(() => {});
    }
  }, [isSpeaking, config.idleVideoUrl, config.speakingVideoUrl]);

  const modeMeta = MODE_LABELS[config.mode];
  const backdrop = getBackdropTemplate(config.backdropId);
  const accent = backdrop.accentColor || modeMeta.color;
  const isVertical = config.aspectRatio === '9:16';
  const showDualHost = config.showHostCamera && Boolean(hostStream);
  const showMcPanel = config.showMcPanel !== false;
  const hasBroll = Boolean(activeSegment?.mediaUrl?.trim());
  const hasIdleVideo = Boolean(config.idleVideoUrl.trim());
  const hasSpeakVideo = Boolean(config.speakingVideoUrl.trim());
  const hasDualVideos = hasIdleVideo || hasSpeakVideo;
  const layout = config.layoutPreset || 'rounded_studio';
  const isMcPipLayout = showMcPanel && !isVertical && showDualHost && layout === 'mc_focus_pip';
  const isHostPipLayout = showMcPanel && !isVertical && showDualHost && layout === 'host_focus_pip';
  const isSplitTight = showMcPanel && layout === 'split_equal';
  const isCustomBg = config.backdropId === 'custom' && Boolean(config.customBackdropUrl?.trim());
  const hostBgMode = config.hostBgMode || 'remove';
  const mcBgMode = config.mcBgMode || 'remove';
  const hostCutoutReady = hostBgMode !== 'off' && hostCutoutState === 'ready';
  const mcCutoutReady = mcBgMode !== 'off' && mcCutoutState === 'ready';
  const hostTransparentFrame = hostBgMode === 'remove' && hostCutoutReady;
  const mcTransparentFrame = mcBgMode === 'remove' && mcCutoutReady;

  const isNewsOrReportage = config.mode === 'news' || config.mode === 'reportage';

  return (
    <div
      className={`stage-frame ${isVertical ? 'ratio-9-16' : 'ratio-16-9'}`}
      onDoubleClick={() => { if (cleanMode) onExitCleanMode(); }}
      title={cleanMode ? 'Nháy đúp để thoát chế độ Lên sóng sạch' : undefined}
    >
      <audio ref={webrtcAudioRef} autoPlay playsInline style={{ display: 'none' }} />

      {/* Phông nền trường quay 3D chuyên nghiệp (6 mẫu trường quay 3D + Talkshow + ảnh nền riêng) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: isCustomBg
            ? `linear-gradient(rgba(2,6,23,0.32), rgba(2,6,23,0.44)), url("${config.customBackdropUrl}")`
            : backdrop.imageUrl
              ? `url("${backdrop.imageUrl}")`
              : backdrop.backgroundCss,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundColor: '#050811',
        }}
      />

      {/* Lưới sân khấu linh hoạt 4 bố cục (2 khung nổi, Chia đôi 50/50, MC lớn + Host nhỏ, Host lớn + MC nhỏ) */}
      <div
        style={{
          position: 'absolute',
          inset: isVertical
            ? '68px 12px 118px 12px'
            : isSplitTight
              ? '52px 12px 98px 12px'
              : '62px 26px 110px 26px',
          display: isMcPipLayout || isHostPipLayout ? 'block' : 'grid',
          gridTemplateColumns:
            isVertical
              ? '1fr'
              : showDualHost && showMcPanel
                ? '1fr 1fr'
                : showDualHost && hasBroll
                  ? '1.25fr 1fr'
                  : !showDualHost && showMcPanel && hasBroll
                    ? '1.35fr 1fr'
                    : '1fr',
          gridTemplateRows:
            isVertical && ((showDualHost && showMcPanel) || hasBroll) ? '1fr 1fr' : '1fr',
          gap: isSplitTight ? '8px' : '18px',
          zIndex: 2,
        }}
      >
        {/* Khung trái (nếu có): Camera Host hoặc Video/Ảnh Phóng sự B-Roll */}
        {showDualHost && (
          <div
            style={
              isMcPipLayout
                ? {
                    position: 'absolute',
                    left: '14px',
                    bottom: '14px',
                    width: '26%',
                    aspectRatio: '16/9',
                    borderRadius: '14px',
                    overflow: 'hidden',
                    background: hostTransparentFrame ? 'transparent' : '#020617',
                    border: hostTransparentFrame ? 'none' : `2px solid ${backdrop.frameBorderColor}`,
                    boxShadow: hostTransparentFrame ? 'none' : '0 10px 28px rgba(0,0,0,0.65)',
                    zIndex: 8,
                  }
                : isHostPipLayout
                  ? {
                      position: 'absolute',
                      inset: 0,
                      borderRadius: '16px',
                      overflow: 'hidden',
                      background: hostTransparentFrame ? 'transparent' : '#020617',
                      border: hostTransparentFrame ? 'none' : `2px solid ${backdrop.frameBorderColor}`,
                      boxShadow: hostTransparentFrame ? 'none' : backdrop.glowCss,
                      zIndex: 2,
                    }
                  : {
                      position: 'relative',
                      borderRadius: isSplitTight ? '10px' : '18px',
                      overflow: 'hidden',
                      background: hostTransparentFrame ? 'transparent' : '#020617',
                      border: hostTransparentFrame ? 'none' : `2px solid ${backdrop.frameBorderColor}`,
                      boxShadow: isSplitTight || hostTransparentFrame ? 'none' : backdrop.glowCss,
                    }
            }
          >
            <video
              ref={hostVideoRef}
              autoPlay
              muted
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: 'scaleX(-1)',
                opacity: hostCutoutReady ? 0 : 1,
                transition: 'opacity 180ms ease',
              }}
            />
            <SegmentedCanvasOverlay
              videoRef={hostVideoRef}
              mode={hostBgMode}
              mirror
              active={showDualHost}
              objectFit={hostTransparentFrame ? 'contain' : 'cover'}
              zIndex={4}
              onStatus={setHostCutoutState}
            />
            <div
              style={{
                position: 'absolute',
                left: '10px',
                bottom: '10px',
                zIndex: 6,
                background: 'rgba(2,6,23,0.82)',
                border: '1px solid rgba(255,255,255,0.2)',
                padding: '4px 10px',
                borderRadius: '999px',
                fontSize: '0.72rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Video size={13} color="#38bdf8" /> Host: {config.hostName || 'Kim Tuyến'}
              {mcVisionEnabled && isLive && (
                <span style={{ color: '#34d399', fontSize: '0.64rem' }}>• 👁️ MC đang nhìn</span>
              )}
              {hostBgMode !== 'off' && hostCutoutState === 'loading' && (
                <span style={{ color: '#fbbf24', fontSize: '0.64rem' }}>• Đang tách nền...</span>
              )}
            </div>
          </div>
        )}

        {hasBroll && activeSegment && (!showDualHost || !showMcPanel) && (
          <div
            style={{
              position: 'relative',
              borderRadius: '14px',
              overflow: 'hidden',
              background: '#020617',
              border: '1px solid rgba(167,139,250,0.45)',
            }}
          >
            {activeSegment.mediaType === 'video' ? (
              <video
                src={activeSegment.mediaUrl}
                autoPlay
                loop
                muted
                playsInline
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <img
                src={activeSegment.mediaUrl}
                alt={activeSegment.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                left: '12px',
                top: '12px',
                background: 'rgba(124,58,237,0.9)',
                padding: '4px 10px',
                borderRadius: '8px',
                fontSize: '0.72rem',
                fontWeight: 800,
              }}
            >
              🎬 {activeSegment.title}
            </div>
          </div>
        )}

        {/* Khung MC AI (ẩn hoàn toàn khi người dùng tắt công tắc MC AI — nhưng giữ thẻ <video> để bật lại tức thì & tắt MediaPipe khi ẩn!) */}
        <div
          style={
            !showMcPanel
              ? { display: 'none' }
              : isMcPipLayout
              ? {
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '16px',
                  overflow: 'hidden',
                  background: mcTransparentFrame ? 'transparent' : 'radial-gradient(circle at 50% 30%, #1e293b 0%, #020617 100%)',
                  border: mcTransparentFrame ? 'none' : isSpeaking ? `2.5px solid ${accent}` : `1.5px solid ${backdrop.frameBorderColor}`,
                  boxShadow: mcTransparentFrame ? 'none' : backdrop.glowCss,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 2,
                }
              : isHostPipLayout
                ? {
                    position: 'absolute',
                    right: '14px',
                    bottom: '14px',
                    width: '26%',
                    aspectRatio: '16/9',
                    borderRadius: '14px',
                    overflow: 'hidden',
                    background: mcTransparentFrame ? 'transparent' : 'radial-gradient(circle at 50% 30%, #1e293b 0%, #020617 100%)',
                    border: mcTransparentFrame ? 'none' : isSpeaking ? `2.5px solid ${accent}` : `2px solid ${backdrop.frameBorderColor}`,
                    boxShadow: mcTransparentFrame ? 'none' : '0 10px 28px rgba(0,0,0,0.65)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 8,
                  }
                : {
                    position: 'relative',
                    borderRadius: isSplitTight ? '10px' : '18px',
                    overflow: 'hidden',
                    background: mcTransparentFrame ? 'transparent' : 'radial-gradient(circle at 50% 30%, #1e293b 0%, #020617 100%)',
                    border: mcTransparentFrame ? 'none' : isSpeaking ? `2.5px solid ${accent}` : `2px solid ${backdrop.frameBorderColor}`,
                    boxShadow: isSplitTight || mcTransparentFrame ? 'none' : backdrop.glowCss,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }
          }
        >
          {/* Lớp 1: Simli HD WebRTC (+ AI tự tách nền ghép thẳng vào phông trường quay!) */}
          <video
            ref={webrtcVideoRef}
            autoPlay
            playsInline
            muted
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: simliConnected && !mcCutoutReady ? 1 : 0,
              transition: 'opacity 220ms ease',
              transform: 'translateZ(0)',
              zIndex: 4,
            }}
          />
          <SegmentedCanvasOverlay
            videoRef={webrtcVideoRef}
            mode={mcBgMode}
            active={simliConnected && showMcPanel}
            objectFit={mcTransparentFrame ? 'contain' : 'cover'}
            zIndex={5}
            onStatus={setMcCutoutState}
          />

          {/* Lớp 2: 2 Video Nghe & Nói (tự động chạy khi không dùng Simli hoặc khi Simli rớt mạng/hết phút!) */}
          {!simliConnected && hasDualVideos && (
            <>
              {hasIdleVideo && (
                <video
                  ref={idleVideoRef}
                  src={config.idleVideoUrl}
                  autoPlay={!isSpeaking}
                  loop
                  muted
                  playsInline
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: isSpeaking && hasSpeakVideo ? 0 : 1,
                    transition: 'opacity 200ms ease',
                    zIndex: 2,
                  }}
                />
              )}
              {hasSpeakVideo && (
                <video
                  ref={speakVideoRef}
                  src={config.speakingVideoUrl}
                  autoPlay={isSpeaking}
                  loop
                  muted
                  playsInline
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: isSpeaking || (!hasIdleVideo && !config.avatarImageUrl) ? 1 : 0,
                    transition: 'opacity 200ms ease',
                    zIndex: 2,
                  }}
                />
              )}
              {!hasIdleVideo && config.avatarImageUrl && (
                <img
                  src={config.avatarImageUrl}
                  alt={config.mcName}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: isSpeaking && hasSpeakVideo ? 0 : 1,
                    transition: 'opacity 200ms ease',
                    zIndex: 2,
                  }}
                />
              )}
            </>
          )}

          {/* Lớp 3: Ảnh chân dung tĩnh hoặc Quả cầu Studio */}
          {!simliConnected && !hasDualVideos && (
            config.avatarImageUrl ? (
              <img
                src={config.avatarImageUrl}
                alt={config.mcName}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'center top',
                  zIndex: 1,
                }}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', zIndex: 2 }}>
                <div
                  style={{
                    width: '132px',
                    height: '132px',
                    borderRadius: '50%',
                    background: `radial-gradient(circle at 30% 30%, #7dd3fc, ${modeMeta.color} 55%, #0f172a 100%)`,
                    boxShadow: isSpeaking ? `0 0 42px ${modeMeta.color}` : '0 0 18px rgba(56,189,248,0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    animation: isSpeaking ? 'orbPulse 1.1s ease-in-out infinite' : undefined,
                  }}
                >
                  <Mic size={46} color="#ffffff" />
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#cbd5e1' }}>
                  {isLive ? (isSpeaking ? 'Đang phát sóng trực tiếp...' : 'Đang lắng nghe / chờ câu hỏi...') : 'Chế độ chờ lên sóng'}
                </div>
              </div>
            )
          )}

          {/* B-roll thu nhỏ góc phải khi đang hiện cả Host + Phóng sự */}
          {showDualHost && hasBroll && activeSegment && (
            <div
              style={{
                position: 'absolute',
                top: '10px',
                right: '10px',
                width: '34%',
                aspectRatio: '16/9',
                borderRadius: '10px',
                overflow: 'hidden',
                border: '2px solid rgba(167,139,250,0.75)',
                zIndex: 6,
                background: '#000',
              }}
            >
              {activeSegment.mediaType === 'video' ? (
                <video src={activeSegment.mediaUrl} autoPlay loop muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <img src={activeSegment.mediaUrl} alt={activeSegment.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              )}
            </div>
          )}

          {/* Thẻ Sản phẩm nổi trực tiếp + Kệ 2-3 sản phẩm ở chế độ Livestream Bán hàng */}
          {config.mode === 'sales' && activeProduct && (
            <div
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                width: isVertical ? '176px' : '230px',
                background: 'rgba(15, 23, 42, 0.94)',
                border: '2px solid #fb923c',
                borderRadius: '14px',
                overflow: 'hidden',
                boxShadow: '0 14px 32px rgba(0,0,0,0.6)',
                zIndex: 9,
              }}
            >
              {(activeProduct.videoUrl || activeProduct.imageUrl) && (
                <div style={{ position: 'relative', width: '100%', height: isVertical ? '120px' : '152px', background: '#020617' }}>
                  {activeProduct.videoUrl ? (
                    <video
                      src={activeProduct.videoUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <img
                      src={activeProduct.imageUrl}
                      alt={activeProduct.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      top: '6px',
                      left: '6px',
                      background: '#dc2626',
                      color: '#fff',
                      fontSize: '0.64rem',
                      fontWeight: 900,
                      padding: '2px 7px',
                      borderRadius: '6px',
                    }}
                  >
                    MÃ {activeProduct.code || 'SP1'}
                  </span>
                </div>
              )}
              <div style={{ padding: '9px 11px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.64rem', fontWeight: 800, color: '#fdba74' }}>
                  <ShoppingBag size={12} /> {!(activeProduct.videoUrl || activeProduct.imageUrl) ? `MÃ ${activeProduct.code || 'SP1'} • ` : ''}ĐANG CHÀO BÁN
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.84rem', marginTop: '2px', lineHeight: 1.25 }}>{activeProduct.name}</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '3px' }}>
                  <span style={{ fontWeight: 900, fontSize: '1.08rem', color: '#fb923c' }}>{activeProduct.price}</span>
                  {activeProduct.originalPrice && (
                    <span style={{ fontSize: '0.72rem', color: '#94a3b8', textDecoration: 'line-through' }}>
                      {activeProduct.originalPrice}
                    </span>
                  )}
                </div>
                {activeProduct.promo && (
                  <div style={{ fontSize: '0.69rem', color: '#6ee7b7', marginTop: '2px', fontWeight: 700 }}>🎁 {activeProduct.promo}</div>
                )}
                {activeProduct.stockNote && (
                  <div style={{ fontSize: '0.67rem', color: '#fde68a', marginTop: '2px' }}>🔥 {activeProduct.stockNote}</div>
                )}
              </div>
            </div>
          )}

          {/* Kệ mini hiển thị đồng thời tối đa 3 sản phẩm ở góc phải (Sales mode) */}
          {config.mode === 'sales' && config.products.length > 1 && !isVertical && (
            <div
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                zIndex: 9,
                maxWidth: '150px',
              }}
            >
              {config.products.slice(0, 3).map((p, idx) => {
                const isAct = activeProduct?.id === p.id;
                return (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: isAct ? 'rgba(234,88,12,0.92)' : 'rgba(2,6,23,0.82)',
                      border: isAct ? '1.5px solid #fed7aa' : '1px solid rgba(148,163,184,0.3)',
                      borderRadius: '9px',
                      padding: '4px 6px',
                    }}
                  >
                    {p.imageUrl && (
                      <img src={p.imageUrl} alt={p.name} style={{ width: '30px', height: '30px', borderRadius: '5px', objectFit: 'cover', flexShrink: 0, background: '#fff' }} />
                    )}
                    <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                      <div style={{ fontSize: '0.6rem', fontWeight: 900, color: '#fff' }}>{p.code || `SP${idx + 1}`}</div>
                      <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#fde68a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.price}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tên MC + trạng thái Simli */}
          <div
            style={{
              position: 'absolute',
              left: '10px',
              bottom: '10px',
              zIndex: 7,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(2, 6, 23, 0.84)',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '999px',
              padding: '4px 10px',
              fontSize: '0.72rem',
              fontWeight: 800,
            }}
          >
            <Tv size={13} color={isSpeaking ? '#34d399' : '#38bdf8'} />
            <span>{config.mcName}</span>
            {simliConnected && <span style={{ color: '#34d399', fontSize: '0.64rem' }}>• SIMLI HD</span>}
            {!simliConnected && simliStatus && isLive && (
              <span style={{ color: '#fbbf24', fontSize: '0.64rem' }}>• {simliStatus.slice(0, 26)}</span>
            )}
          </div>
        </div>
      </div>

      {/* Thanh Top Broadcast (Logo + Nhãn LIVE + tên chương trình) */}
      <div
        style={{
          position: 'absolute',
          top: '10px',
          left: '14px',
          right: '14px',
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: isVertical ? 'wrap' : 'nowrap',
          gap: isVertical ? '5px' : '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <div
            style={{
              background: isLive ? '#dc2626' : '#334155',
              color: '#fff',
              padding: '4px 10px',
              borderRadius: '7px',
              fontSize: '0.72rem',
              fontWeight: 900,
              letterSpacing: '0.6px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: '#fff',
                animation: isLive ? 'livePulse 1.1s infinite' : undefined,
              }}
            />
            {isLive ? 'TRỰC TIẾP' : 'CHỜ LÊN SÓNG'}
          </div>
          <div
            style={{
              background: 'rgba(2,6,23,0.78)',
              border: `1px solid ${modeMeta.color}`,
              color: '#f8fafc',
              padding: '4px 11px',
              borderRadius: '7px',
              fontSize: '0.74rem',
              fontWeight: 800,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {config.showTitle} • <span style={{ color: '#bae6fd' }}>{modeMeta.badge}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: isVertical ? 'wrap' : 'nowrap' }}>
          <VietnamLiveClock compact={isVertical} />
          {config.ownerContact && (
            <div
              style={{
                background: 'rgba(2,6,23,0.86)',
                border: '1px solid rgba(251,191,36,0.58)',
                color: '#fde68a',
                padding: '4px 10px',
                borderRadius: '7px',
                fontSize: isVertical ? '0.64rem' : '0.72rem',
                fontWeight: 800,
                letterSpacing: '0.2px',
                whiteSpace: 'nowrap',
              }}
            >
              📞 {config.ownerContact}
            </div>
          )}
          <div
            style={{
              background: 'rgba(2,6,23,0.78)',
              border: '1px solid rgba(148,163,184,0.28)',
              padding: '4px 10px',
              borderRadius: '7px',
              fontSize: '0.7rem',
              fontWeight: 700,
              color: '#cbd5e1',
              display: isVertical ? 'none' : 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              flexShrink: 0,
            }}
          >
            <Radio size={12} color={config.autoPilotEnabled ? '#10b981' : '#94a3b8'} />
            <span>{config.autoPilotEnabled ? 'TỰ ĐỘNG 100%' : 'BÁN TỰ ĐỘNG'}</span>
          </div>
        </div>
      </div>

      {/* Khung nổi câu hỏi khán giả đang được MC trả lời */}
      {activeComment && (
        <div
          style={{
            position: 'absolute',
            left: '16px',
            right: isVertical ? '16px' : 'auto',
            maxWidth: isVertical ? 'none' : '54%',
            bottom: isVertical ? '126px' : '108px',
            zIndex: 11,
            background: 'rgba(15, 23, 42, 0.94)',
            borderLeft: `4px solid ${modeMeta.color}`,
            borderRadius: '10px',
            padding: '8px 12px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
            <span className={`platform-chip ${activeComment.platform}`}>{activeComment.platform}</span>
            <strong style={{ fontSize: '0.76rem', color: '#7dd3fc' }}>{activeComment.author} hỏi:</strong>
          </div>
          <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#f8fafc', lineHeight: 1.35 }}>
            “{activeComment.text}”
          </div>
        </div>
      )}

      {/* Khung nổi câu nói trực tiếp của Host (để xác nhận MC nghe đúng từng từ) */}
      {hostSubtitle && !activeComment && (
        <div
          style={{
            position: 'absolute',
            left: '16px',
            right: isVertical ? '16px' : 'auto',
            maxWidth: isVertical ? 'none' : '58%',
            bottom: isVertical ? '126px' : '108px',
            zIndex: 11,
            background: 'rgba(15, 23, 42, 0.92)',
            borderLeft: '4px solid #10b981',
            borderRadius: '10px',
            padding: '7px 12px',
            boxShadow: '0 8px 22px rgba(0,0,0,0.42)',
          }}
        >
          <div style={{ fontSize: '0.67rem', fontWeight: 800, color: '#6ee7b7', marginBottom: '2px' }}>
            🎤 {config.hostName || 'Host'} đang nói:
          </div>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#f8fafc', lineHeight: 1.32 }}>
            “{hostSubtitle}”
          </div>
        </div>
      )}

      {/* Lower-Third (Phụ đề Thời sự / Podcast / Tên chuyên đề) */}
      <div
        style={{
          position: 'absolute',
          left: '14px',
          right: '14px',
          bottom: '34px',
          zIndex: 10,
          background: isNewsOrReportage
            ? 'linear-gradient(90deg, rgba(185,28,28,0.94) 0%, rgba(15,23,42,0.94) 38%)'
            : 'linear-gradient(90deg, rgba(2,6,23,0.92) 0%, rgba(15,23,42,0.88) 100%)',
          borderLeft: `5px solid ${modeMeta.color}`,
          borderRadius: '8px',
          padding: '8px 14px',
        }}
      >
        <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#bae6fd', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          {activeSegment && isNewsOrReportage ? activeSegment.title : config.episodeTitle}
        </div>
        <div
          style={{
            fontSize: isVertical ? '0.8rem' : '0.88rem',
            fontWeight: 600,
            color: '#f8fafc',
            marginTop: '2px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {liveSubtitle || `${config.mcName} đã sẵn sàng đồng hành cùng quý khán giả.`}
        </div>
      </div>

      {/* Dòng chữ chạy chân màn hình (TV Ticker) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '28px',
          zIndex: 10,
          background: accent,
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        <div className="ticker-track">
          <span className="ticker-item">{config.tickerText}</span>
          <span className="ticker-item">{config.tickerText}</span>
          <span className="ticker-item">{config.tickerText}</span>
        </div>
      </div>

      {cleanMode && (
        <button
          type="button"
          onClick={onExitCleanMode}
          style={{
            position: 'absolute',
            top: '10px',
            right: '12px',
            zIndex: 20,
            opacity: 0.25,
            background: '#000',
            color: '#fff',
            border: '1px solid #fff',
            borderRadius: '6px',
            padding: '3px 8px',
            fontSize: '0.66rem',
            cursor: 'pointer',
          }}
        >
          Hiện điều khiển
        </button>
      )}
    </div>
  );
});
