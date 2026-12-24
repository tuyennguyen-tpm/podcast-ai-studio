// GET /api/config-status — Báo trạng thái đã cấu hình khóa ẩn trên Vercel (KHÔNG BAO GIỜ trả giá trị khóa!)
export default function handler(_req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    hasSimli: Boolean(process.env.SIMLI_API_KEY),
    hasDefaultFaceId: Boolean(process.env.SIMLI_FACE_ID),
    hasYoutube: Boolean(process.env.YOUTUBE_API_KEY),
    hasFacebook: Boolean(process.env.FB_PAGE_ACCESS_TOKEN),
    requiresPin: Boolean(process.env.HOST_PIN),
    hasGeminiEnv: Boolean(process.env.GEMINI_API_KEY),
  });
}
