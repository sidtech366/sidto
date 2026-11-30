/* Sidto — असली पंचांग से त्योहार/व्रत (ऋषिकेश पंचांग, Astro Vikass का ही गणना-इंजन)।
 * data/festivals.json के नमूना (SAMPLE) तारीख़ वाले रिकॉर्ड की जगह हर दिन अपने-आप
 * आज, पिछले 5 दिन और अगले 60 दिन के व्रत-त्योहार बनते हैं — कभी "ख़त्म" नहीं होते।
 * रोज़ाना (सुप्रभात/शुभ रात्रि), वार वाले देवता और "कभी भी" वाले (जन्मदिन आदि) जैसे थे वैसे रहते हैं।
 */
(function () {
  const LOC = { lat: 30.0869, lon: 78.2676, tz: 5.5 };   // ऋषिकेश
  const RULES = [   // [खोज, टेम्पलेट, वीडियो, देवता(hi), देवता(en), श्रेणी, टैग]
    [/शिवरात्रि|प्रदोष|शिव/, "tpl-trishul", "vid-moon", "महादेव", "Mahadev", "vrat", "shiva"],
    [/एकादशी|गीता|विवाह पंचमी/, "tpl-lotus", "vid-glow", "श्री हरि विष्णु", "Vishnu", "vrat", "ekadashi"],
    [/चतुर्थी|गणेश/, "tpl-kalash", "vid-glow", "श्री गणेश", "Ganesha", "vrat", "ganesha"],
    [/पूर्णिमा|करवा|शरद/, "tpl-moon", "vid-moon", "चंद्र देव", "Chandra Dev", "vrat", "purnima"],
    [/अमावस्या/, "tpl-diya", "vid-moon", "पितृ देव", "Ancestors", "vrat", ""],
    [/दीपावली|धनतेरस|लक्ष्मी|छोटी दिवाली/, "tpl-diya", "vid-glow", "माँ लक्ष्मी", "Lakshmi", "festival", "diwali"],
    [/नवरात्रि|दुर्गा|नवमी|विजयादशमी|दशहरा|अहोई/, "tpl-mandala", "vid-glow", "माँ दुर्गा", "Durga", "festival", "navratri"],
    [/संक्रांति|छठ|सूर्य/, "tpl-sunrise", "vid-glow", "सूर्य देव", "Surya Dev", "festival", ""],
    [/जन्माष्टमी|गोवर्धन|कृष्ण/, "tpl-feather", "vid-glow", "श्री कृष्ण", "Krishna", "festival", "krishna"],
    [/हनुमान|राम/, "tpl-mandala", "vid-glow", "श्री राम / हनुमान", "Ram / Hanuman", "jayanti", "hanuman"],
    [/जयंती/, "tpl-kalash", "vid-glow", "", "", "jayanti", ""],
    [/होली|होलिका/, "tpl-mandala", "vid-glow", "श्री कृष्ण", "Krishna", "festival", "holi"]
  ];
  const WISH = {
    vrat: ["आपको {n} की हार्दिक शुभकामनाएँ — प्रभु की कृपा सदा बनी रहे", "Warm wishes on {n} — may the divine bless you always"],
    fest: ["{n} की आपको और आपके परिवार को हार्दिक शुभकामनाएँ", "Happy {n} to you and your family"],
    sank: ["{n} के पावन पर्व की मंगलकामनाएँ — सूर्य देव आपको तेज दें", "Blessings on {n} — may Surya Dev bless you"]
  };
  const iso = d => d.toISOString().slice(0, 10);

  function rule(n) { return RULES.find(r => r[0].test(n)) || [null, "tpl-kalash", "vid-glow", "", "", "festival", ""]; }

  function build(fromIso, toIso) {
    const A = window.AVCal; if (!A) return [];
    const out = [], seen = new Set();
    const [fy, fm] = fromIso.split("-").map(Number), [ty, tm] = toIso.split("-").map(Number);
    for (let y = fy, m = fm; y < ty || (y === ty && m <= tm); m === 12 ? (y++, m = 1) : m++) {
      const days = A.month(y, m, LOC);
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
            templateId: r[1], videoTemplateId: r[2], imageUrl: "", imageStatus: "template",
            aiPrompt: `${n} — Hindu festival devotional greeting, ${r[4] || "temple"}, diyas, marigold, warm golden light`,
            status: "published", verified: true, icon: em, createdAt: date
          });
        });
      });
    }
    return out;
  }

  window.SidtoAutoCal = {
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
