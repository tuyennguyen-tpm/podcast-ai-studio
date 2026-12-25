import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

export type PersonBgMode = 'off' | 'blur' | 'remove';

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

let visionFilesetPromise: Promise<any> | null = null;
const getVisionFileset = () => {
  if (!visionFilesetPromise) {
    visionFilesetPromise = FilesetResolver.forVisionTasks(WASM_CDN);
  }
  return visionFilesetPromise;
};

/**
 * Tạo 1 bộ tách nền người AI riêng cho mỗi nguồn video (Host hoặc MC)
 * chạy hoàn toàn miễn phí trên trình duyệt bằng GPU WebGL (tự rơi về CPU nếu máy không hỗ trợ).
 */
export async function createPersonSegmenter(): Promise<ImageSegmenter> {
  const vision = await getVisionFileset();
  try {
    return await ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  } catch {
    return await ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  }
}

export interface SegmentRenderState {
  maskCanvas: HTMLCanvasElement;
  bgCanvas: HTMLCanvasElement;
  blurCanvas: HTMLCanvasElement;
  maskImageData: ImageData | null;
}

export function createSegmentRenderState(): SegmentRenderState {
  return {
    maskCanvas: document.createElement('canvas'),
    bgCanvas: document.createElement('canvas'),
    blurCanvas: document.createElement('canvas'),
    maskImageData: null,
  };
}

/**
 * Vẽ khung hình tách nền mềm viền tóc & vai lên canvas (mode: 'remove' hoặc 'blur').
 * Đã tối ưu hiệu năng:
 * - Tái sử dụng ImageData (không gây giật do GC dọn rác bộ nhớ)
 * - Bỏ CSS filter blur() cực nặng, thay bằng nội suy mượt (bilinear) trên GPU
 * - Giới hạn cạnh lớn nhất 640px để mượt đều trên máy phổ thông khi chạy song song WebRTC
 */
export function renderSegmentedFrame(params: {
  video: HTMLVideoElement;
  outCanvas: HTMLCanvasElement;
  state: SegmentRenderState;
  maskData: Float32Array;
  maskWidth: number;
  maskHeight: number;
  mode: PersonBgMode;
  mirror?: boolean;
}): void {
  const { video, outCanvas, state, maskData, maskWidth, maskHeight, mode, mirror } = params;
  const { maskCanvas, bgCanvas, blurCanvas } = state;
  const outCtx = outCanvas.getContext('2d');
  const maskCtx = maskCanvas.getContext('2d');
  if (!outCtx || !maskCtx) return;

  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 360;
  const maxDim = 640;
  const scale = vw > maxDim ? maxDim / vw : 1;
  const w = Math.max(1, Math.round(vw * scale));
  const h = Math.max(1, Math.round(vh * scale));

  if (outCanvas.width !== w || outCanvas.height !== h) {
    outCanvas.width = w;
    outCanvas.height = h;
  }
  if (maskCanvas.width !== maskWidth || maskCanvas.height !== maskHeight) {
    maskCanvas.width = maskWidth;
    maskCanvas.height = maskHeight;
    state.maskImageData = null;
  }

  // Tái sử dụng ImageData để tránh cấp phát rác mỗi frame
  if (!state.maskImageData || state.maskImageData.width !== maskWidth || state.maskImageData.height !== maskHeight) {
    state.maskImageData = maskCtx.createImageData(maskWidth, maskHeight);
  }
  const px = state.maskImageData.data;
  const total = maskWidth * maskHeight;
  for (let i = 0; i < total; i++) {
    const c = maskData[i] || 0;
    const t = c <= 0.3 ? 0 : c >= 0.72 ? 1 : (c - 0.3) / 0.42;
    const smooth = t * t * (3 - 2 * t);
    const p = i * 4;
    px[p] = 255;
    px[p + 1] = 255;
    px[p + 2] = 255;
    px[p + 3] = (smooth * 255) | 0;
  }
  maskCtx.putImageData(state.maskImageData, 0, 0);

  outCtx.save();
  outCtx.clearRect(0, 0, w, h);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'medium';

  if (mirror) {
    outCtx.translate(w, 0);
    outCtx.scale(-1, 1);
  }

  if (mode === 'blur') {
    if (bgCanvas.width !== w || bgCanvas.height !== h) {
      bgCanvas.width = w;
      bgCanvas.height = h;
    }
    const bw = Math.max(24, Math.round(w / 10));
    const bh = Math.max(14, Math.round(h / 10));
    if (blurCanvas.width !== bw || blurCanvas.height !== bh) {
      blurCanvas.width = bw;
      blurCanvas.height = bh;
    }
    // Làm mờ nền siêu nhanh bằng downscale -> upscale (nhanh hơn CSS blur 10-20x)
    const blurCtx = blurCanvas.getContext('2d');
    if (blurCtx) {
      blurCtx.imageSmoothingEnabled = true;
      blurCtx.drawImage(video, 0, 0, bw, bh);
      outCtx.drawImage(blurCanvas, 0, 0, w, h);
    } else {
      outCtx.drawImage(video, 0, 0, w, h);
    }

    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      bgCtx.clearRect(0, 0, w, h);
      bgCtx.imageSmoothingEnabled = true;
      bgCtx.drawImage(video, 0, 0, w, h);
      bgCtx.globalCompositeOperation = 'destination-in';
      bgCtx.drawImage(maskCanvas, 0, 0, w, h);
      bgCtx.globalCompositeOperation = 'source-over';
      outCtx.drawImage(bgCanvas, 0, 0, w, h);
    }
  } else {
    // Tách nền trong suốt mượt nhờ smoothstep mask + bilinear upscale (không dùng CSS blur nặng CPU/GPU)
    outCtx.drawImage(video, 0, 0, w, h);
    outCtx.globalCompositeOperation = 'destination-in';
    outCtx.drawImage(maskCanvas, 0, 0, w, h);
    outCtx.globalCompositeOperation = 'source-over';
  }

  outCtx.restore();
}
