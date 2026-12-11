const { generate: geminiGenerate } = require('./gemini');

const BASE = (process.env.FALLBACK_BASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.FALLBACK_API_KEY;
const MODEL = process.env.FALLBACK_MODEL;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Nhà cung cấp dự phòng: mọi API tương thích OpenAI (Groq, OpenRouter, OpenAI...)
async function backupGenerate(prompt, system, budgetMs = 10000) {
  const deadline = Date.now() + budgetMs;
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    const left = deadline - Date.now();
    if (left < 1500) break;
    try {
      const res = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
        }),
        signal: AbortSignal.timeout(left),
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 150)}`);
        err.status = res.status;
        throw err;
      }
      const json = await res.json();
      const text = (json.choices?.[0]?.message?.content || '')
        .replace(/<think>[\s\S]*?<\/think>/g, '')
        .trim();
      if (!text) throw new Error('Phản hồi rỗng');
      return text;
    } catch (e) {
      lastErr = e;
      console.warn(`[backup-llm] lần ${attempt + 1}: ${String(e.message).slice(0, 150)}`);
      const retryable = !e.status || e.status === 429 || e.status >= 500;
      if (!retryable) break;
      await sleep(500);
    }
  }
  throw lastErr || new Error('Backup LLM không phản hồi');
}

const PROVIDERS = {
  gemini: { ready: Boolean(process.env.GEMINI_API_KEY), run: (p, s) => geminiGenerate(p, s, 12000) },
  backup: {
    ready: Boolean(BASE && KEY && MODEL),
    // opts.lite() tạo prompt rút gọn (ít sản phẩm hơn) cho nhà cung cấp có giới hạn token thấp
    run: async (p, s, opts) => backupGenerate(opts.lite ? await opts.lite() : p, s, 10000),
  },
};

const ORDER = (process.env.LLM_ORDER || 'gemini,backup')
  .split(',').map((s) => s.trim()).filter((n) => PROVIDERS[n]?.ready);

const downUntil = {}; // nhà cung cấp vừa lỗi sẽ được bỏ qua trong 60 giây

async function generate(prompt, system, opts = {}) {
  let queue = ORDER.filter((n) => (downUntil[n] || 0) < Date.now());
  if (!queue.length) queue = ORDER;
  let lastErr;
  for (const name of queue) {
    try {
      const text = await PROVIDERS[name].run(prompt, system, opts);
      downUntil[name] = 0;
      return { text, provider: name };
    } catch (e) {
      lastErr = e;
      downUntil[name] = Date.now() + 60000;
      console.warn(`[llm] ${name} thất bại, chuyển nhà cung cấp kế tiếp`);
    }
  }
  throw lastErr || new Error('Không có nhà cung cấp AI nào khả dụng');
}

module.exports = { generate };