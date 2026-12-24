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

/**
 * Vẽ khung hình tách nền mềm viền tóc & vai lên canvas (mode: 'remove' hoặc 'blur').
 * Sử dụng mask confidence [0..1] với ngưỡng làm mượt (smoothstep) để không bị răng cưa!
 */
export function renderSegmentedFrame(params: {
  video: HTMLVideoElement;
  outCanvas: HTMLCanvasElement;
  maskCanvas: HTMLCanvasElement;
  bgCanvas: HTMLCanvasElement;
  maskData: Float32Array;
  maskWidth: number;
  maskHeight: number;
  mode: PersonBgMode;
  mirror?: boolean;
}): void {
  const { video, outCanvas, maskCanvas, bgCanvas, maskData, maskWidth, maskHeight, mode, mirror } = params;
  const outCtx = outCanvas.getContext('2d');
  const maskCtx = maskCanvas.getContext('2d');
  if (!outCtx || !maskCtx) return;

  const w = video.videoWidth || 640;
  const h = video.videoHeight || 360;
  if (outCanvas.width !== w || outCanvas.height !== h) {
    outCanvas.width = w;
    outCanvas.height = h;
  }
  if (maskCanvas.width !== maskWidth || maskCanvas.height !== maskHeight) {
    maskCanvas.width = maskWidth;
    maskCanvas.height = maskHeight;
  }

  // Tạo mặt nạ alpha mượt từ confidence mask (ngưỡng 0.32 -> 0.72 để viền tóc tự nhiên)
  const imgData = maskCtx.createImageData(maskWidth, maskHeight);
  const px = imgData.data;
  const total = maskWidth * maskHeight;
  for (let i = 0; i < total; i++) {
    const c = maskData[i] || 0;
    const t = Math.max(0, Math.min(1, (c - 0.32) / 0.4));
    const smooth = t * t * (3 - 2 * t);
    const a = Math.round(smooth * 255);
    const p = i * 4;
    px[p] = 255;
    px[p + 1] = 255;
    px[p + 2] = 255;
    px[p + 3] = a;
  }
  maskCtx.putImageData(imgData, 0, 0);

  outCtx.save();
  outCtx.clearRect(0, 0, w, h);

  if (mirror) {
    outCtx.translate(w, 0);
    outCtx.scale(-1, 1);
  }

  if (mode === 'blur') {
    if (bgCanvas.width !== w || bgCanvas.height !== h) {
      bgCanvas.width = w;
      bgCanvas.height = h;
    }
    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      bgCtx.clearRect(0, 0, w, h);
      bgCtx.filter = 'none';
      bgCtx.drawImage(video, 0, 0, w, h);
      bgCtx.globalCompositeOperation = 'destination-in';
      bgCtx.drawImage(maskCanvas, 0, 0, w, h);
      bgCtx.globalCompositeOperation = 'source-over';
    }
    // Vẽ nền mờ trước
    outCtx.filter = 'blur(12px)';
    outCtx.drawImage(video, -16, -16, w + 32, h + 32);
    outCtx.filter = 'none';
    // Đặt người sắc nét lên trên nền mờ
    outCtx.drawImage(bgCanvas, 0, 0, w, h);
  } else {
    // Tách nền trong suốt hoàn toàn để ghép thẳng vào phông nền trường quay chung!
    outCtx.drawImage(video, 0, 0, w, h);
    outCtx.globalCompositeOperation = 'destination-in';
    outCtx.filter = 'blur(1.4px)';
    outCtx.drawImage(maskCanvas, 0, 0, w, h);
    outCtx.filter = 'none';
    outCtx.globalCompositeOperation = 'source-over';
  }

  outCtx.restore();
}
