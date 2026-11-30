/* Sidto — असली पंचांग से त्योहार/व्रत (ऋषिकेश पंचांग, Astro Vikass का ही गणना-इंजन)।
 * data/festivals.json के नमूना (SAMPLE) तारीख़ वाले रिकॉर्ड की जगह हर दिन अपने-आप
 * आज, पिछले 5 दिन और अगले 60 दिन के व्रत-त्योहार बनते हैं — कभी "ख़त्म" नहीं होते।
 * रोज़ाना (सुप्रभात/शुभ रात्रि), वार वाले देवता और "कभी भी" वाले (जन्मदिन आदि) जैसे थे वैसे रहते हैं।
 */
(function () {
  /* स्थान: Astro Vikass टूल्स वाला ही (av_loc) — डिफ़ॉल्ट काशी/वाराणसी (ऋषिकेश पंचांग का स्थान) */
  const KASHI = { name: "वाराणसी", lat: 25.31, lon: 83.01, tz: 5.5 };
  const loc = () => { try { const p = window.AVPlaces && window.AVPlaces.load(); return p && isFinite(p.lat) ? p : KASHI; } catch (e) { return KASHI; } };
  const RULES = [   // [खोज, टेम्पलेट, वीडियो, देवता(hi), देवता(en), श्रेणी, टैग, संगीत, Pixabay खोज]
    [/शिवरात्रि|प्रदोष|शिव/, "dv-shiva", "vid-moon", "महादेव", "Mahadev", "vrat", "shiva", "aud-shiv", "shiva"],
    [/एकादशी|गीता|विवाह पंचमी/, "dv-vishnu", "vid-glow", "श्री हरि विष्णु", "Vishnu", "vrat", "ekadashi", "aud-vishnu", "lotus temple"],
    [/चतुर्थी|गणेश/, "dv-ganesha", "vid-glow", "श्री गणेश", "Ganesha", "vrat", "ganesha", "aud-ganesh", "ganesh"],
    [/पूर्णिमा|शरद/, "dv-vishnu", "vid-moon", "श्री सत्यनारायण", "Vishnu", "vrat", "purnima", "aud-vishnu", "full moon"],
    [/करवा/, "tpl-moon", "vid-moon", "चंद्र देव", "Chandra Dev", "vrat", "karwa-chauth", "aud-shiv", "full moon"],
    [/अमावस्या/, "tpl-diya", "vid-moon", "पितृ देव", "Ancestors", "vrat", "", "aud-vishnu", "diya"],
    [/दीपावली|धनतेरस|लक्ष्मी|छोटी दिवाली/, "dv-lakshmi", "vid-glow", "माँ लक्ष्मी", "Lakshmi", "festival", "diwali", "aud-lakshmi", "diwali diya"],
    [/वसंत|सरस्वती/, "dv-saraswati", "vid-glow", "माँ सरस्वती", "Saraswati", "festival", "", "aud-krishna", "flowers"],
    [/नवरात्रि|दुर्गा|नवमी|विजयादशमी|दशहरा|अहोई/, "dv-durga", "vid-glow", "माँ दुर्गा", "Durga", "festival", "navratri", "aud-durga", "durga"],
    [/संक्रांति|छठ|सूर्य/, "tpl-sunrise", "vid-glow", "सूर्य देव", "Surya Dev", "festival", "", "aud-surya", "sunrise river"],
    [/जन्माष्टमी|गोवर्धन|कृष्ण/, "dv-krishna", "vid-glow", "श्री कृष्ण", "Krishna", "festival", "krishna", "aud-krishna", "krishna"],
    [/होली|होलिका/, "dv-radhakrishna", "vid-glow", "राधा-कृष्ण", "Radha Krishna", "festival", "holi", "aud-krishna", "holi colors"],
    [/हनुमान|राम/, "dv-ram", "vid-glow", "श्री राम / हनुमान", "Ram / Hanuman", "jayanti", "hanuman", "aud-ram", "temple aarti"],
    [/जयंती/, "tpl-kalash", "vid-glow", "", "", "jayanti", "", "aud-aarti", "temple"]
  ];
  const WISH = {
    vrat: ["आपको {n} की हार्दिक शुभकामनाएँ — प्रभु की कृपा सदा बनी रहे", "Warm wishes on {n} — may the divine bless you always"],
    fest: ["{n} की आपको और आपके परिवार को हार्दिक शुभकामनाएँ", "Happy {n} to you and your family"],
    sank: ["{n} के पावन पर्व की मंगलकामनाएँ — सूर्य देव आपको तेज दें", "Blessings on {n} — may Surya Dev bless you"]
  };
  const iso = d => d.toISOString().slice(0, 10);

  function rule(n) { return RULES.find(r => r[0].test(n)) || [null, "tpl-kalash", "vid-glow", "", "", "festival", "", "aud-aarti", "diya"]; }

  function build(fromIso, toIso) {
    const A = window.AVCal; if (!A) return [];
    const out = [], seen = new Set();
    const [fy, fm] = fromIso.split("-").map(Number), [ty, tm] = toIso.split("-").map(Number);
    for (let y = fy, m = fm; y < ty || (y === ty && m <= tm); m === 12 ? (y++, m = 1) : m++) {
      const days = A.month(y, m, loc());
      days.forEach((I, i) => {
        const date = `${y}-${String(m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
        if (date < fromIso || date > toIso) return;
        (I.events || []).forEach(([em, n, typ], k) => {
          const key = date + n; if (seen.has(key)) return; seen.add(key);
          const r = rule(n), w = WISH[typ] || WISH.fest, cat = typ === "fest" ? (r[5] === "vrat" ? "festival" : r[5]) : typ === "sank" ? "festival" : r[5] === "jayanti" ? "jayanti" : "vrat";
          out.push({
            id: `auto-${date}-${k}`, recurrence: "once", date, auto: true,
            name: { hi: n, en: n }, wish: { hi: w[0].replace("{n}", n), en: w[1].replace("{n}", n) },
            deity: { hi: r[3], en: r[4] }, category: cat, tags: r[6] ? [r[6]] : [], languages: ["hi", "en"],
            templateId: r[1], videoTemplateId: r[2], musicId: r[7], stockQuery: r[8], imageUrl: "", imageStatus: "template",
            aiPrompt: `${n} — Hindu festival devotional greeting, ${r[4] || "temple"}, diyas, marigold, warm golden light`,
            status: "published", verified: true, icon: em, createdAt: date, _cal: { y, m, d: i + 1, n }
          });
        });
      });
    }
    return out;
  }

  /* 🕉️ मुहूर्त — Astro Vikass व्रत-इंजन (AVVrat.times) से: तिथि, मुख्य पूजा-मुहूर्त, पारण */
  const MCACHE = new Map();
  const WD = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"], MN = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
  function muhurat(f) {
    const c = f && f._cal; if (!c || !window.AVVrat || !window.AVAstro) return null;
    const L = loc(), key = f.id + "|" + L.lat + "," + L.lon;
    if (MCACHE.has(key)) return MCACHE.get(key);
    let out = null;
    try {
      // जिन पर्वों का अलग विवरण व्रत-इंजन में नहीं (विवाह पंचमी, गीता जयंती, संक्रांति आदि) — उनके लिए भी तिथि + शुभ मुहूर्त
      const VD = window.AVVrat.D;
      if (!VD._gen) { VD._gen = { t: ["AB"], par: "SAME" }; VD._sank = { t: ["SK", "PV"], par: "SAME" }; }
      const id = window.AVVrat.idOf(c.n) || (/संक्रांति/.test(c.n) ? "_sank" : "_gen");
      if (id) {
        const I = window.AVAstro.dayInfo(c.y, c.m, c.d, L), rows = window.AVVrat.times(id, I, L) || [];
        const clean = r => [String(r[0]).trim(), String(r[1]).trim()];
        let tithi = rows[0] && /आरंभ/.test(rows[0][2] || "") ? clean(rows[0]) : null;
        // त्योहार जिस तिथि का है वही दिखे (कर्मकाल पर तिथि बदल गई हो तो भी)
        const want = /प्रदोष/.test(c.n) ? "त्रयोदशी" : /शिवरात्रि/.test(c.n) ? "चतुर्दशी" : (c.n.match(/प्रतिपदा|द्वितीया|तृतीया|चतुर्थी|पंचमी|षष्ठी|सप्तमी|अष्टमी|नवमी|दशमी|एकादशी|द्वादशी|त्रयोदशी|चतुर्दशी|पूर्णिमा|अमावस्या/) || [])[0];
        if (want && tithi && tithi[0].indexOf(want) < 0) {
          const A = window.AVAstro, f0 = A.tithiNo; let hit = null;
          for (let j = I.jdRise - 1.2; j <= I.jdRise + 1.2 && !hit; j += .04) if (A.tithiName(f0(j)).indexOf(want) >= 0) hit = j;
          if (hit) {
            const v0 = f0(hit); let lo = hit - 1.5, hi = hit;
            for (let q = 0; q < 40; q++) { const md = (lo + hi) / 2; if (f0(md) === v0) hi = md; else lo = md; }
            const en = A.nextChange(hit, f0, .02), T = jd => { const l = A.localOf(jd, L.tz), dd = Math.round((Date.UTC(l.y, l.m - 1, l.d) - Date.UTC(c.y, c.m - 1, c.d)) / 864e5); return A.fmtH(l.h) + (dd === 1 ? " (+1)" : dd === -1 ? " (−1)" : dd ? ", " + l.d + "/" + l.m : ""); };
            tithi = ["📜 " + A.tithiName(v0).replace(/^(कृष्ण|शुक्ल) (अमावस्या|पूर्णिमा)/, "$2"), T(hi) + " – " + (en ? T(en) : "")];
          } else tithi = null;
        }
        if (/संक्रांति/.test(c.n)) tithi = null;            // सौर पर्व — तिथि नहीं, संक्रांति क्षण मुख्य
        const par = rows.find(r => /पारण/.test(r[0]) && !/पूजा-कथा के बाद/.test(r[1]));
        const main = rows.filter(r => r !== rows[0] && !/पारण|व्रत खोलना/.test(r[0]) && !(/भद्रा/.test(r[0]) && /रहित/.test(r[1])) && r[1] && r[1] !== "—");
        const pick = [];
        if (tithi) pick.push(tithi);
        main.slice(0, par ? 2 : 3).forEach(r => pick.push(clean(r)));
        if (par) pick.push(clean(par));
        const wd = new Date(Date.UTC(c.y, c.m - 1, c.d)).getUTCDay();
        const MS = ["जन", "फ़र", "मार्च", "अप्रै", "मई", "जून", "जुला", "अग", "सित", "अक्टू", "नव", "दिस"];
        const rel = k => { const dt = new Date(Date.UTC(c.y, c.m - 1, c.d + k)); return dt.getUTCDate() + " " + MS[dt.getUTCMonth()]; };
        const fixRel = v => String(v).replace(/\s*\(([+−-])1\)/g, (_, sg) => " (" + rel(sg === "+" ? 1 : -1) + ")");
        pick.forEach(r => r[1] = fixRel(r[1]));
        if (pick.length) out = { rows: pick.slice(0, 4), date: `${c.d} ${MN[c.m - 1]} ${c.y}, ${WD[wd]}`, place: (L.name || "वाराणसी").replace(/\s*\(.*$/, ""), mode: window.AVAstro.mode && window.AVAstro.mode() === "drik" ? "दृक् पंचांग" : "ऋषिकेश पंचांग" };
      }
    } catch (e) { console.warn("muhurat", e); }
    MCACHE.set(key, out); return out;
  }

  window.SidtoAutoCal = {
    muhurat, loc,
    /* dataset में असली तारीख़ों वाले रिकॉर्ड जोड़ता है; नमूना तारीख़ वाले हटाता है */
    augment(ds, todayIso) {
      if (!ds || !Array.isArray(ds.festivals) || !window.AVCal) return false;
      const D = window.SidtoDates, t = todayIso || D.today();
      const list = build(D.addDays(t, -7), D.addDays(t, 62));
      if (!list.length) return false;
      const sample = ds.meta && ds.meta.dataset === "SAMPLE";
      ds.festivals = ds.festivals.filter(f => !f.auto && !(sample && f.recurrence === "once" && !f.manual)).concat(list);
      ds.meta = Object.assign({}, ds.meta, { dataset: "AUTO", source: "ऋषिकेश पंचांग (Astro Vikass गणना)" });
      return true;
    }
  };
})();
