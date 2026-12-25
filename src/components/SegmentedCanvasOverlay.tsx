import React, { useEffect, useRef, useState } from 'react';
import {
  createPersonSegmenter,
  createSegmentRenderState,
  renderSegmentedFrame,
  type PersonBgMode,
} from '../services/personSegmenter';

interface SegmentedCanvasOverlayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  mode: PersonBgMode;
  mirror?: boolean;
  active?: boolean;
  objectFit?: 'cover' | 'contain';
  zIndex?: number;
  onStatus?: (status: 'idle' | 'loading' | 'ready' | 'error') => void;
}

/**
 * Lớp canvas tách nền / làm mờ nền thời gian thực bằng MediaPipe GPU
 * Tự động điều nhịp thích ứng (~15-20fps) và bỏ qua khung hình trùng để
 * không bao giờ làm khựng âm thanh đàm thoại 2 chiều hay video WebRTC.
 */
export const SegmentedCanvasOverlay: React.FC<SegmentedCanvasOverlayProps> = ({
  videoRef,
  mode,
  mirror = false,
  active = true,
  objectFit = 'cover',
  zIndex = 5,
  onStatus,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;
  const readyRef = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (mode === 'off' || !active) {
      readyRef.current = false;
      setReady(false);
      onStatusRef.current?.('idle');
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let segmenter: Awaited<ReturnType<typeof createPersonSegmenter>> | null = null;
    let lastProcessedMs = 0;
    let minIntervalMs = 55; // ~18fps khởi điểm, tự nới nếu máy đang tải nặng
    let lastVideoTs = -1;
    let lastVideoTime = -1;
    const renderState = createSegmentRenderState();

    readyRef.current = false;
    setReady(false);
    onStatusRef.current?.('loading');

    void (async () => {
      try {
        segmenter = await createPersonSegmenter();
        if (cancelled) {
          segmenter.close();
          return;
        }
        onStatusRef.current?.('ready');

        const loop = (nowMs: number) => {
          if (cancelled) return;
          rafId = window.requestAnimationFrame(loop);

          if (nowMs - lastProcessedMs < minIntervalMs) return;
          const video = videoRef.current;
          const outCanvas = canvasRef.current;
          if (!video || !outCanvas || !segmenter) return;
          if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;

          // Bỏ qua nếu khung hình video chưa đổi (tránh tốn GPU vô ích khi Simli giữ frame tĩnh)
          if (video.currentTime === lastVideoTime && readyRef.current) return;
          lastVideoTime = video.currentTime;

          lastProcessedMs = nowMs;
          const t0 = performance.now();
          // MediaPipe yêu cầu timestamp tăng dần nghiêm ngặt
          const ts = nowMs > lastVideoTs ? nowMs : lastVideoTs + 1;
          lastVideoTs = ts;

          try {
            const result = segmenter.segmentForVideo(video, ts);
            const masks = result.confidenceMasks;
            if (masks && masks.length > 0) {
              const personMask = masks.length > 1 ? masks[1] : masks[0];
              const floatArr = personMask.getAsFloat32Array();
              renderSegmentedFrame({
                video,
                outCanvas,
                state: renderState,
                maskData: floatArr,
                maskWidth: personMask.width,
                maskHeight: personMask.height,
                mode,
                mirror,
              });
              masks.forEach((m) => {
                try { m.close(); } catch {}
              });
              if (!readyRef.current) {
                readyRef.current = true;
                setReady(true);
              }
            }
          } catch {
            // Bỏ qua nếu video dính CORS hoặc frame chưa sẵn sàng
          }

          // Điều nhịp thích ứng để luôn chừa tài nguyên cho WebAudio & WebRTC
          const elapsed = performance.now() - t0;
          minIntervalMs = Math.min(125, Math.max(55, elapsed * 2.4));
        };

        rafId = window.requestAnimationFrame(loop);
      } catch (err) {
        console.warn('[SegmentedCanvasOverlay] Không tải được MediaPipe:', err);
        if (!cancelled) {
          readyRef.current = false;
          setReady(false);
          onStatusRef.current?.('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      renderState.maskImageData = null;
      if (segmenter) {
        try { segmenter.close(); } catch {}
      }
    };
  }, [mode, active, mirror, videoRef]);

  if (mode === 'off' || !active) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit,
        opacity: ready ? 1 : 0,
        transition: 'opacity 180ms ease',
        pointerEvents: 'none',
        zIndex,
      }}
    />
  );
};
