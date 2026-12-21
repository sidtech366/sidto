#!/usr/bin/env node
/* Sidto — Gemini से "सुपर लुक" बैनर-पृष्ठभूमि बनाता है (बिना अक्षर वाली इमेज; हिंदी नाम/शुभकामना ऐप ऊपर से लिखता है)।
   चाबी: GitHub Secret GEMINI_API_KEY (कोड/config.js में कभी नहीं)।
   बनता है: assets/ai/*.jpg|png और data/ai_banners.json
   उपयोग: node scripts/banner_ai.js [--days=3] [--force]   env: GEMINI_IMAGE_MODEL (वैकल्पिक) */
const fs = require('fs'), path = require('path');
global.window = global;
global.document = { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, documentElement: {}, createElement() { return { style: {} }; }, readyState: 'complete' };
global.localStorage = { getItem() { return null; }, setItem() {} };
global.location = { search: '', hash: '' };
const root = path.join(__dirname, '..');
['astro', 'calendar'].forEach(f => (0, eval)(fs.readFileSync(path.join(root, 'js/lib', f + '.js'), 'utf8')));
const MODE = process.env.BANNER_MODE || 'auto';   // auto = पहले असली इमेज, कोटा न हो तो SVG; svg = मुफ़्त टेक्स्ट-मॉडल से SVG कला; image = Gemini इमेज-मॉडल (billing चाहिए)
const KEY = process.env.GEMINI_API_KEY, FORCE = process.argv.includes('--force');
const DAYS = +((process.argv.find(a => a.startsWith('--days=')) || '--days=3').split('=')[1]);
const API = 'https://generativelanguage.googleapis.com/v1beta';
const KASHI = { name: 'वाराणसी', lat: 25.31, lon: 83.01, tz: 5.5 };
const IDX = path.join(root, 'data/ai_banners.json');
const idx = fs.existsSync(IDX) ? JSON.parse(fs.readFileSync(IDX, 'utf8')) : {};
idx.events = idx.events || {}; idx.daily = idx.daily || {};

const ist = off => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
const slug = s => 'b' + [...s].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7).toString(36);

/* नाम → दृश्य का वर्णन (अंग्रेज़ी; मॉडल के लिए) */
const SCENES = [
  [/शिव|प्रदोष/, 'Lord Shiva in deep meditation on Mount Kailash, crescent moon, flowing Ganga, glowing trishul, blue-silver night sky'],
  [/एकादशी|विष्णु|गीता/, 'Lord Vishnu resting on Sheshnag in the cosmic ocean, lotus blooms, soft golden-blue divine light'],
  [/गणेश|चतुर्थी/, 'Lord Ganesha seated on a lotus throne, modak, marigold garlands, warm saffron glow'],
  [/पूर्णिमा|शरद/, 'huge luminous full moon over a calm river with temple silhouettes, diyas floating on water'],
  [/अमावस्या/, 'a single row of glowing diyas in a dark night, subtle stars, peaceful ancestral tribute mood'],
  [/दीपावली|धनतेरस|लक्ष्मी|दिवाली/, 'Goddess Lakshmi on a golden lotus with showering gold coins, rows of diyas, rangoli, fireworks'],
  [/वसंत|सरस्वती/, 'Goddess Saraswati in white with veena, swans, yellow mustard fields and flowers'],
  [/नवरात्रि|दुर्गा|नवमी|दशहरा|विजयादशमी/, 'Goddess Durga on her lion, radiant aura, red and gold, marigolds, temple bells'],
  [/संक्रांति|छठ|सूर्य/, 'golden sunrise over a river, devotees offering arghya, kites in the sky, warm orange light'],
  [/जन्माष्टमी|कृष्ण|गोवर्धन/, 'Lord Krishna playing flute under a moonlit kadamba tree, peacock feather, cows, dahi-handi'],
  [/होली|होलिका/, 'joyful clouds of gulal colours, pichkari, abstract festive colour burst, Radha Krishna silhouette'],
  [/हनुमान|राम/, 'Lord Hanuman with mace and Ram Darbar glow, saffron sky, temple spires, divine aura'],
  [/करवा/, 'a decorated karwa chauth thali with diya and sieve under a bright moon, mehndi hands, red and gold']
];
const WEEK = ['Surya Dev at sunrise, golden chariot, radiant orange sky', 'Lord Shiva meditating, crescent moon, Ganga, calm blue night', 'Lord Hanuman, saffron sky, mountain, mace, strong devotional aura', 'Lord Ganesha on lotus, marigolds, auspicious green-gold glow', 'Lord Vishnu with lotus and conch, yellow-gold divine light', 'Goddess Lakshmi on lotus, golden coins, diyas, rose-gold glow', 'Shani Dev in deep indigo sky, peaceful powerful aura, mustard-oil diya'];
const WNAME = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];

const prompt = (name, scene) => `Create a premium, ultra-detailed, cinematic Hindu devotional festival greeting-card BACKGROUND for "${name}" (India).
Scene: ${scene}.
Style: rich colours, golden hour glow, soft bokeh, fine ornamental border-less composition, painterly-realistic, culturally accurate, respectful, serene, high-end poster look.
Composition: vertical 9:16 portrait. Keep the TOP 18% and BOTTOM 28% calm and uncluttered (soft gradient/sky/ground) because text and a name/photo will be overlaid there. Main subject in the middle.
STRICT: absolutely NO text, letters, numbers, logos, watermarks or captions anywhere. No distorted faces or hands. Nothing violent or scary.`;

const svgPrompt = (name, scene) => `तुम एक प्रीमियम SVG चित्रकार हो। "${name}" (भारतीय/हिंदू शुभकामना कार्ड) की सुंदर, गहरी, सिनेमैटिक पृष्ठभूमि SVG कोड में बनाओ।
दृश्य-भाव: ${scene}.
तकनीकी नियम (सख़्त):
- केवल एक पूरा <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920"> ... </svg> लौटाओ। कोई मार्कडाउन/व्याख्या नहीं।
- कोई <text>, अक्षर, अंक, लोगो, <image>, <script>, <foreignObject>, बाहरी लिंक/फ़ॉन्ट नहीं।
- देवता का चेहरा/हाथ मत बनाओ; प्रतीक व सिल्हूट बनाओ (दीया, कमल, त्रिशूल, डमरू, शंख, चंद्रमा, सूर्य-मंडल, पर्वत, मंदिर-शिखर, घंटियाँ, गेंदे की माला, मोर-पंख, गदा, आदि) जो त्योहार से मेल खाएँ।
- परतदार गहराई: linearGradient/radialGradient आसमान, चमकता आभा-मंडल (radialGradient + opacity), तारे/चिंगारियाँ/बोकेह के छोटे गोले, धुँध की परतें, नीचे ज़मीन/जल/पर्वत की परत। रंग समृद्ध: केसरिया, सुनहरा, गहरा नीला/बैंगनी/लाल (विषय के अनुसार)।
- ऊपर के 18% और नीचे के 28% हिस्से में हल्का-शांत ग्रेडिएंट रखो (वहाँ ऐप शीर्षक व नाम/फोटो लिखेगा); मुख्य प्रतीक बीच में।
- कोड 14000 अक्षरों से छोटा रखो, सभी टैग ठीक से बंद करो।`;
function cleanSvg(t) {
  const m = String(t || '').match(/<svg[\s\S]*<\/svg>/i); if (!m) return null;
  let s = m[0];
  if (/<(text|script|image|foreignObject|iframe)\b/i.test(s) || /(href|src)\s*=\s*["'](?!#)/i.test(s) || /on\w+\s*=/i.test(s)) return null;
  if (!/viewBox/i.test(s)) return null;
  if (!/\swidth=/.test(s.slice(0, 300))) s = s.replace(/<svg/i, '<svg width="1080" height="1920"');
  return s.length > 3000 && s.length < 60000 ? s : null;
}
const TEXT_MODELS = [process.env.GEMINI_TEXT_MODEL, 'gemini-3.5-flash', 'gemini-3.5-flash-lite'].filter(Boolean);
async function genSvg(name, scene) {
  let last = '';
  for (const m of TEXT_MODELS) for (let a = 0; a < 2; a++) {
    const r = await fetch(`${API}/models/${m}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: svgPrompt(name, scene) }] }], generationConfig: { temperature: 0.9, maxOutputTokens: 16000 } })
    });
    if (!r.ok) { last = m + ' ' + r.status + ' ' + (await r.text()).slice(0, 160); console.log('✗', last); if (r.status === 404) break; if (r.status === 429) await new Promise(z => setTimeout(z, 20000)); continue; }
    const j = await r.json(), t = (((j.candidates || [])[0] || {}).content?.parts || []).map(x => x.text || '').join('');
    const svg = cleanSvg(t); if (svg) return { buf: Buffer.from(svg, 'utf8'), ext: 'svg', model: m };
    last = m + ' SVG मान्य नहीं'; console.log('✗', last);
  }
  throw new Error(last || 'SVG नहीं बना');
}
async function models() {
  const r = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': KEY } });
  if (!r.ok) throw new Error('models ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json();
  return (j.models || []).filter(m => /image/i.test(m.name) && (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''));
}
let MODELS = null;
async function gen(p) {
  if (!MODELS) { MODELS = process.env.GEMINI_IMAGE_MODEL ? [process.env.GEMINI_IMAGE_MODEL] : await models(); console.log('image models:', MODELS.join(', ')); }
  let last = '';
  for (const m of MODELS) {
    const r = await fetch(`${API}/models/${m}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: p }] }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'], imageConfig: { aspectRatio: '9:16' } } })
    });
    if (!r.ok) { last = m + ' ' + r.status + ' ' + (await r.text()).slice(0, 160); console.log('✗', last); continue; }
    const j = await r.json();
    const part = ((j.candidates || [])[0] || {}).content?.parts?.find(x => (x.inlineData || x.inline_data));
    const d = part && (part.inlineData || part.inline_data);
    if (d && d.data) { const mime = d.mimeType || d.mime_type || 'image/png'; return { buf: Buffer.from(d.data, 'base64'), ext: /jpe?g/.test(mime) ? 'jpg' : 'png', model: m }; }
    last = m + ' बिना इमेज'; console.log('✗', last);
  }
  throw new Error(last || 'कोई इमेज-मॉडल नहीं मिला');
}
function save(file, buf) { fs.mkdirSync(path.join(root, 'assets/ai'), { recursive: true }); fs.writeFileSync(path.join(root, file), buf); }

(async () => {
  if (!KEY) { console.error('GEMINI_API_KEY नहीं मिली'); process.exit(1); }
  const jobs = [];
  for (let k = 0; k < DAYS; k++) {
    const ds = ist(k), [y, m, d] = ds.split('-').map(Number);
    const ev = (AVCal.month(y, m, KASHI)[d - 1] || {}).events || [];
    ev.forEach(([, n]) => { const sc = SCENES.find(s => s[0].test(n)); jobs.push({ kind: 'events', key: ds + '|' + n, name: n, scene: sc ? sc[1] : 'a grand decorated Indian temple at dusk with glowing diyas, marigold garlands and a golden divine aura', file: `assets/ai/${ds}-${slug(n)}` }); });
  }
  const td = ist(0), wd = new Date(td + 'T00:00:00Z').getUTCDay();
  jobs.push({ kind: 'daily', key: td, name: WNAME[wd] + ' — सुप्रभात', scene: WEEK[wd] + ', fresh morning light, flowers, auspicious start of the day', file: `assets/ai/${td}-daily` });
  let ok = 0, fail = 0, imgOK = MODE !== 'svg';
  for (const j of jobs) {
    if (!FORCE && idx[j.kind][j.key] && fs.existsSync(path.join(root, idx[j.kind][j.key]))) continue;
    try {
      let g;
      if (imgOK) { try { g = await gen(prompt(j.name, j.scene)); } catch (e) { if (MODE === 'image') throw e; imgOK = false; console.log('⚠ इमेज-मॉडल नहीं चला (कोटा/billing?) — बाकी SVG से'); } }
      if (!g) g = await genSvg(j.name, j.scene); const f = j.file + '.' + g.ext; save(f, g.buf);
      idx[j.kind][j.key] = f; ok++; console.log('✓', j.key, g.model, (g.buf.length / 1024 | 0) + 'KB');
    } catch (e) { fail++; console.log('✗', j.key, e.message); }
  }
  /* पुराना साफ़: 12 दिन से पुरानी तारीख़ें और उनकी फ़ाइलें हटाओ */
  const cut = ist(-12);
  ['events', 'daily'].forEach(kd => Object.keys(idx[kd]).forEach(k => { if (k.slice(0, 10) < cut) { try { fs.unlinkSync(path.join(root, idx[kd][k])); } catch (e) { } delete idx[kd][k]; } }));
  idx.updated = new Date().toISOString();
  fs.writeFileSync(IDX, JSON.stringify(idx, null, 1));
  console.log('बन गईं:', ok, 'असफल:', fail);
  if (fail && !ok) process.exit(1);
})();
