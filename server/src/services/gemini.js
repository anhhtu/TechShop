const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODELS = [
  process.env.GEMINI_MODEL || 'gemini-3.6-flash',
  ...(process.env.GEMINI_FALLBACK_MODELS || '').split(',').map((s) => s.trim()).filter(Boolean),
];
const THINKING = process.env.GEMINI_THINKING ?? 'low'; // để trống nếu model báo lỗi về thinking

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const isTransient = (e) =>
  /\b(429|500|503|504)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|DEADLINE|timeout/i.test(`${e.status ?? ''} ${e.message ?? ''}`);

// Thử lần lượt từng model, mỗi model tối đa 2 lần, tổng thời gian tối đa budgetMs
async function generate(prompt, system, budgetMs = 12000) {
  const deadline = Date.now() + budgetMs;
  let lastErr;
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = deadline - Date.now();
      if (left < 1500) throw lastErr || new Error('timeout');
      try {
        const r = await withTimeout(
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction: system,
              ...(THINKING && { thinkingConfig: { thinkingLevel: THINKING } }),
            },
          }),
          Math.min(12000, left),
        );
        if (r.text) return r.text;
        lastErr = new Error('Phản hồi rỗng');
      } catch (e) {
        lastErr = e;
        console.warn(`[gemini] ${model} lần ${attempt + 1}: ${String(e.message).slice(0, 150)}`);
        if (!isTransient(e)) break;          // lỗi cố định (sai model/key...) -> sang model kế
        await sleep(600 * (attempt + 1));    // lỗi tạm thời -> chờ rồi thử lại
      }
    }
  }
  throw lastErr || new Error('Gemini không phản hồi');
}

module.exports = { generate };