require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

async function run(label, model, config) {
  const t = Date.now();
  try {
    const r = await ai.models.generateContent({
      model,
      contents: 'Trả lời đúng 1 câu ngắn: TechShop bán những gì?',
      config,
    });
    const u = r.usageMetadata || {};
    console.log(`${label}: ${Date.now() - t}ms | thoughts=${u.thoughtsTokenCount ?? '-'} | out=${u.candidatesTokenCount ?? '-'} | "${(r.text || '').slice(0, 60)}"`);
  } catch (e) {
    console.log(`${label}: LỖI sau ${Date.now() - t}ms -> ${String(e.message).slice(0, 250)}`);
  }
}

(async () => {
  console.log('Model:', MODEL);
  await run('mặc định        ', MODEL, {});
  await run('MINIMAL         ', MODEL, { thinkingConfig: { thinkingLevel: 'MINIMAL' } });
  await run('LOW             ', MODEL, { thinkingConfig: { thinkingLevel: 'LOW' } });
  await run('mặc định (lần 2)', MODEL, {});

  console.log('--- Các model flash khả dụng ---');
  try {
    const pager = await ai.models.list();
    for await (const m of pager) {
      if (/flash/i.test(m.name)) console.log(m.name.replace('models/', ''));
    }
  } catch (e) {
    console.log('Không liệt kê được model:', String(e.message).slice(0, 200));
  }
})();