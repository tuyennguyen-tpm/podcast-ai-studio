import React, { useEffect, useRef, useState } from 'react';
import {
  createPersonSegmenter,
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
 * Tự động bám sát thẻ <video> nguồn (Camera Host hoặc Video MC Simli HD),
 * giữ độ mượt ~24fps để không làm nặng âm thanh đàm thoại 2 chiều.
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
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (mode === 'off' || !active) {
      setReady(false);
      onStatus?.('idle');
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let segmenter: Awaited<ReturnType<typeof createPersonSegmenter>> | null = null;
    let lastProcessedMs = 0;
    let lastVideoTs = -1;
    let maskCanvas = document.createElement('canvas');
    let bgCanvas = document.createElement('canvas');

    setReady(false);
    onStatus?.('loading');

    void (async () => {
      try {
        segmenter = await createPersonSegmenter();
        if (cancelled) {
          segmenter.close();
          return;
        }
        onStatus?.('ready');

        const loop = (nowMs: number) => {
          if (cancelled) return;
          rafId = window.requestAnimationFrame(loop);

          // Giới hạn ~24fps (42ms) để tách nền siêu mượt mà vẫn nhẹ CPU/GPU cho âm thanh Live
          if (nowMs - lastProcessedMs < 42) return;
          const video = videoRef.current;
          const outCanvas = canvasRef.current;
          if (!video || !outCanvas || !segmenter) return;
          if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;

          lastProcessedMs = nowMs;
          // MediaPipe yêu cầu timestamp tăng dần nghiêm ngặt
          const ts = nowMs > lastVideoTs ? nowMs : lastVideoTs + 1;
          lastVideoTs = ts;

          try {
            const result = segmenter.segmentForVideo(video, ts);
            const masks = result.confidenceMasks;
            if (masks && masks.length > 0) {
              // Mô hình selfie_segmenter trả 1 mask (confidence người 0..1) hoặc 2 mask (0=nền, 1=người)
              const personMask = masks.length > 1 ? masks[1] : masks[0];
              const floatArr = personMask.getAsFloat32Array();
              renderSegmentedFrame({
                video,
                outCanvas,
                maskCanvas,
                bgCanvas,
                maskData: floatArr,
                maskWidth: personMask.width,
                maskHeight: personMask.height,
                mode,
                mirror,
              });
              masks.forEach((m) => {
                try { m.close(); } catch {}
              });
              if (!ready) setReady(true);
            }
          } catch {
            // Bỏ qua nếu video dính CORS hoặc frame chưa sẵn sàng
          }
        };

        rafId = window.requestAnimationFrame(loop);
      } catch (err) {
        console.warn('[SegmentedCanvasOverlay] Không tải được MediaPipe:', err);
        if (!cancelled) {
          setReady(false);
          onStatus?.('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (segmenter) {
        try { segmenter.close(); } catch {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
