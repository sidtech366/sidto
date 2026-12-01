/* Sidto — poster compositor (runs entirely on the phone with <canvas>).
 * Nothing is uploaded: the template, the user's photo and name are
 * combined locally and exported as a JPEG.
 */
(function () {
  const W = 1080, H = 1350;
  const imgCache = new Map();

  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (imgCache.has(src)) return imgCache.get(src);
    const p = new Promise(resolve => {
      const img = new Image();
      if (/^https?:/.test(src) && !src.startsWith(location.origin)) img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => { imgCache.delete(src); resolve(null); };
      img.src = src;
    });
    imgCache.set(src, p);
    return p;
  }

  let fontsReady = null;
  function ensureFonts() {
    if (fontsReady) return fontsReady;
    if (!document.fonts || !document.fonts.load) return (fontsReady = Promise.resolve());
    const loads = Promise.all([
      document.fonts.load('64px "Yatra One"', "शुभ Happy"),
      document.fonts.load('600 40px "Mukta"', "शुभकामनाएँ Wishes"),
      document.fonts.load('800 40px "Mukta"', "नाम Name"),
      document.fonts.load('700 40px "Amita"', "शुभ"), document.fonts.load('40px "Rozha One"', "शुभ"), document.fonts.load('40px "Tiro Devanagari Hindi"', "शुभ"),
      document.fonts.load('700 40px "Kalam"', "शुभ"), document.fonts.load('700 40px "Khand"', "शुभ")
    ]).catch(() => {});
    fontsReady = Promise.race([loads, new Promise(r => setTimeout(r, 3500))]);
    return fontsReady;
  }

  function drawCover(ctx, img, x, y, w, h) {
    const sw = img.videoWidth || img.naturalWidth || img.width;
    const sh = img.videoHeight || img.naturalHeight || img.height;
    if (!sw || !sh) return;
    const s = Math.max(w / sw, h / sh);
    const iw = sw * s, ih = sh * s;
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }

  function goldGradient(ctx, x0, y0, x1, y1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "#FFF6C8"); g.addColorStop(0.35, "#FFD95A"); g.addColorStop(0.6, "#E9A21F");
    g.addColorStop(0.8, "#FFE48A"); g.addColorStop(1, "#C98A1B");
    return g;
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* Photo inside a double gold ring with a soft glow. */
  function drawCirclePhoto(ctx, img, cx, cy, r, accent, scale) {
    scale = scale || 1;
    const ring = Math.max(5, 9 * scale);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 24 * scale; ctx.shadowOffsetY = 6 * scale;
    ctx.beginPath(); ctx.arc(cx, cy, r + ring + 4 * scale, 0, Math.PI * 2);
    ctx.fillStyle = "#3B0A12"; ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r + ring, 0, Math.PI * 2);
    ctx.fillStyle = goldGradient(ctx, cx - r, cy - r, cx + r, cy + r); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r + 2 * scale, 0, Math.PI * 2);
    ctx.fillStyle = "#5A1020"; ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    if (img) drawCover(ctx, img, cx - r, cy - r, r * 2, r * 2);
    else { ctx.fillStyle = "#ffffff33"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
    ctx.restore();
    // small decorative dots on the ring
    ctx.save(); ctx.fillStyle = "#FFF6D0";
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * (r + ring * 0.55), cy + Math.sin(a) * (r + ring * 0.55), Math.max(1.2, 1.8 * scale), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function fitFont(ctx, text, family, weight, size, maxWidth, minSize) {
    let s = size;
    do { ctx.font = `${weight} ${s}px ${family}`; if (ctx.measureText(text).width <= maxWidth) break; s -= 2; } while (s > (minSize || 18));
    return s;
  }

  function shadowText(ctx, text, x, y, color, blur) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = blur || 14; ctx.shadowOffsetY = 3;
    ctx.fillStyle = color; ctx.fillText(text, x, y);
    ctx.restore();
  }

  /* Gold lettering with a dark outline and a warm glow. */
  function goldText(ctx, text, x, y, fs) {
    const m = ctx.measureText(text);
    const w = m.width;
    const x0 = ctx.textAlign === "center" ? x - w / 2 : ctx.textAlign === "right" ? x - w : x;
    ctx.save();
    ctx.lineJoin = "round"; ctx.miterLimit = 2;
    ctx.shadowColor = "rgba(255,170,40,.55)"; ctx.shadowBlur = fs * 0.35;
    ctx.strokeStyle = "#3A0A06"; ctx.lineWidth = Math.max(4, fs * 0.13);
    ctx.strokeText(text, x, y);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = goldGradient(ctx, x0, y - fs * 0.55, x0 + w * 0.25, y + fs * 0.55);
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawDivider(ctx, cx, y, half, scale) {
    ctx.save();
    const g = ctx.createLinearGradient(cx - half, y, cx + half, y);
    g.addColorStop(0, "rgba(255,214,100,0)"); g.addColorStop(0.5, "#FFD95A"); g.addColorStop(1, "rgba(255,214,100,0)");
    ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.5, 3 * scale);
    ctx.beginPath(); ctx.moveTo(cx - half, y); ctx.lineTo(cx - 26 * scale, y); ctx.moveTo(cx + 26 * scale, y); ctx.lineTo(cx + half, y); ctx.stroke();
    ctx.fillStyle = "#FFD95A";
    const d = 13 * scale;
    ctx.beginPath(); ctx.moveTo(cx, y - d); ctx.lineTo(cx + d, y); ctx.lineTo(cx, y + d); ctx.lineTo(cx - d, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7A1E2C"; ctx.beginPath(); ctx.arc(cx, y, d * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFE9A8";
    [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(cx + s * 40 * scale, y, 4 * scale, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
  }

  /* Dark translucent plaque with a gold border behind the name. */
  function drawPlate(ctx, x, y, w, h, scale) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 18 * scale; ctx.shadowOffsetY = 4 * scale;
    roundRect(ctx, x, y, w, h, h / 2);
    const bg = ctx.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, "rgba(70,10,24,.86)"); bg.addColorStop(1, "rgba(28,4,12,.9)");
    ctx.fillStyle = bg; ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = Math.max(2, 4 * scale); ctx.strokeStyle = goldGradient(ctx, x, y, x + w, y + h); ctx.stroke();
    roundRect(ctx, x + 7 * scale, y + 7 * scale, w - 14 * scale, h - 14 * scale, (h - 14 * scale) / 2);
    ctx.lineWidth = Math.max(1, 1.5 * scale); ctx.strokeStyle = "rgba(255,225,140,.55)"; ctx.stroke();
    ctx.restore();
  }

  /* Draws the name + photo block. Shared by posters and video frames. */
  function drawIdentity(ctx, o, w, h) {
    const p = o.prefs, scale = w / W;
    const color = p.color || "#FFF8E7";
    const r = (p.photoSize / 2) * scale;
    const showPhoto = p.showPhoto && o.photoImg;
    const showName = p.showName && o.name;
    if (!showPhoto && !showName) return;
    const cy = (p.nameY / 100) * h;
    const pad = 76 * scale;
    let fs = p.fontSize * scale;
    const tagColor = "#FFD97A";
    ctx.textBaseline = "middle";

    const measureBlock = (maxW) => {
      fs = fitFont(ctx, o.name, '"Mukta", sans-serif', 800, p.fontSize * scale, maxW);
      const nameW = ctx.measureText(o.name).width;
      let ts = 0, tagW = 0;
      if (o.tagline) { ts = fitFont(ctx, o.tagline, '"Mukta", sans-serif', 600, Math.round(fs * 0.5), maxW, 12); tagW = ctx.measureText(o.tagline).width; }
      return { textW: Math.max(nameW, tagW), ts, blockH: fs * 1.05 + (o.tagline ? ts * 1.2 : 0) };
    };
    const drawLines = (x, midY, align, m) => {
      ctx.textAlign = align;
      const nameY = o.tagline ? midY - m.ts * 0.55 : midY;
      ctx.font = `800 ${fs}px "Mukta", sans-serif`;
      shadowText(ctx, o.name, x, nameY, color, 8 * scale);
      if (o.tagline) {
        ctx.font = `600 ${m.ts}px "Mukta", sans-serif`;
        shadowText(ctx, o.tagline, x, nameY + fs * 0.5 + m.ts * 0.65, tagColor, 6 * scale);
      }
    };

    if (p.photoPlace === "center") {
      const m = showName ? measureBlock(w - pad * 2 - 60 * scale) : null;
      const plateH = m ? m.blockH + 34 * scale : 0;
      const py = showName && showPhoto ? cy - plateH / 2 - r * 0.55 : cy;
      if (showName) {
        const pw = Math.min(w - pad * 2, m.textW + 90 * scale);
        const plateY = showPhoto ? py + r * 0.62 : cy - plateH / 2;
        drawPlate(ctx, w / 2 - pw / 2, plateY, pw, plateH + (showPhoto ? r * 0.38 : 0), scale);
        drawLines(w / 2, plateY + (showPhoto ? r * 0.38 : 0) + plateH / 2, "center", m);
      }
      if (showPhoto) drawCirclePhoto(ctx, o.photoImg, w / 2, py, r, o.theme.accent, scale);
      return;
    }
    const left = p.photoPlace !== "right";
    const px = left ? pad + r : w - pad - r;
    if (showName) {
      const gap = 30 * scale;
      const textX = showPhoto ? (left ? px + r + gap : px - r - gap) : (left ? pad + 40 * scale : w - pad - 40 * scale);
      const maxW = showPhoto ? w - pad * 2 - r * 2 - gap - 50 * scale : w - pad * 2 - 80 * scale;
      const m = measureBlock(maxW);
      const plateH = Math.max(m.blockH + 40 * scale, showPhoto ? r * 1.3 : 0);
      let x0, x1;
      if (showPhoto) { x0 = left ? px : textX - m.textW - 46 * scale; x1 = left ? textX + m.textW + 46 * scale : px; }
      else { x0 = left ? pad : textX - m.textW - 40 * scale; x1 = left ? textX + m.textW + 40 * scale : w - pad; }
      drawPlate(ctx, x0, cy - plateH / 2, x1 - x0, plateH, scale);
      drawLines(textX, cy, left ? "left" : "right", m);
    }
    if (showPhoto) drawCirclePhoto(ctx, o.photoImg, px, cy, r, o.theme.accent, scale);
  }


  /* 🎨 रोज़ बदलते रंग व डिज़ाइन — हर दिन अलग रंग-योजना व अलग कोट-डिज़ाइन (यूज़र उस दिन के लिए बदल भी सकता है) */
  const PALETTES = [
    { n: "केसरिया-गुलाबी", band: ["#FF7A00", "#E8175D", "#6A1FD1"], ray: "255,214,120", head: ["#FF7A00", "#E8175D", "#9B1B4B"], panel: ["92,10,30", "40,4,16"] },
    { n: "शाही नीला", band: ["#1E3A8A", "#2563EB", "#06B6D4"], ray: "160,215,255", head: ["#1E40AF", "#0284C7", "#0891B2"], panel: ["14,30,80", "6,14,40"] },
    { n: "पन्ना हरा", band: ["#065F46", "#059669", "#D4A017"], ray: "200,255,190", head: ["#047857", "#10B981", "#B8860B"], panel: ["6,60,44", "2,28,20"] },
    { n: "लाल-सुनहरा", band: ["#7F1D1D", "#DC2626", "#F59E0B"], ray: "255,195,95", head: ["#991B1B", "#DC2626", "#D97706"], panel: ["90,10,10", "40,4,4"] },
    { n: "राजसी बैंगनी", band: ["#4C1D95", "#7C3AED", "#DB2777"], ray: "232,185,255", head: ["#5B21B6", "#7C3AED", "#C026D3"], panel: ["50,16,90", "22,6,44"] },
    { n: "सूर्यास्त", band: ["#C2410C", "#F97316", "#EAB308"], ray: "255,222,125", head: ["#C2410C", "#EA580C", "#CA8A04"], panel: ["100,36,6", "46,16,2"] },
    { n: "कमल गुलाबी", band: ["#831843", "#DB2777", "#F472B6"], ray: "255,205,232", head: ["#9D174D", "#DB2777", "#EC4899"], panel: ["90,12,50", "40,4,24"] }
  ];
  const dayNo = () => Math.floor((Date.now() + 5.5 * 36e5) / 864e5);
  const QKEYS = ["scroll", "ribbon", "gold", "glass", "neon", "sticker", "temple"];
  function palIndex(p) { const d = dayNo(); return p && p.palDay === d && p.palette >= 0 && p.palette < PALETTES.length ? p.palette : (d * 3 + 1) % PALETTES.length; }
  function palOf(p) { return PALETTES[palIndex(p)]; }
  function styleOf(p) { const d = dayNo(); return p && p.qsDay === d && p.quoteStyle ? p.quoteStyle : QKEYS[d % QKEYS.length]; }

  /* 🙏 देवता-दृश्य: पीछे उसी चित्र की धुंधली-गहरी परत, घूमती सुनहरी किरणें, बीच में सुनहरे फ्रेम में चित्र,
     ऊपर उड़ते सुनहरे कण। t (सेकंड) से वीडियो में धीमा ज़ूम (Ken Burns) व कणों की गति। */
  function bandTopFor(o, w, h) {
    const p = (o && o.prefs) || {}, s = w / W;
    if (p.frame === "classic") return h * ((p.nameY || 85) / 100) - 100 * s;
    return h - Math.round(Math.max(170, Math.min(230, (p.fontSize || 64) * 2.6)) * s) - 24 * s;
  }
  /* साधे टेम्पलेट पर दिन के रंग की हल्की परत — ताकि बैकग्राउंड भी रोज़ अलग दिखे */
  function tint(ctx, w, h, p) {
    const PB = palOf(p).band; ctx.save(); ctx.globalCompositeOperation = "soft-light";
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, PB[0]); g.addColorStop(.5, PB[1]); g.addColorStop(1, PB[2]);
    ctx.globalAlpha = .55; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
  }
  function drawDeityScene(ctx, img, w, h, t, o) {
    const s = w / W, tall = h / w > 1.5;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const sx = iw * .035, sy = ih * .03, sw = iw * .93, sh = ih * .86;      // किनारे व नीचे की छपाई हटाएँ
    // 1) पृष्ठभूमि — धुंधला, गहरा, गर्म
    ctx.save();
    const canFilter = "filter" in ctx;
    if (canFilter) ctx.filter = `blur(${Math.round(26 * s)}px) brightness(.48) saturate(1.4)`;
    const k = Math.max((w + 120 * s) / sw, (h + 120 * s) / sh);
    ctx.drawImage(img, sx, sy, sw, sh, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k);
    ctx.restore();
    if (!canFilter) { ctx.fillStyle = "rgba(20,4,10,.55)"; ctx.fillRect(0, 0, w, h); }
    let g = ctx.createRadialGradient(w / 2, h * .45, w * .1, w / 2, h * .5, h * .75);
    const PL = palOf(o && o.prefs); g.addColorStop(0, `rgba(${PL.ray},.2)`); g.addColorStop(1, "rgba(20,0,8,.55)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // 2) फ्रेम का आकार
    o._dv = true;
    const res = bottomReserve(ctx, o, w, h);
    const top = tall ? h * .2 : h * .265, bottom = Math.max(top + h * .28, bandTopFor(o, w, h) - res);
    const maxH = bottom - top, maxW = w * .8, ar = sw / sh;
    let fh = maxH, fw = fh * ar; if (fw > maxW) { fw = maxW; fh = fw / ar; }
    const fx = (w - fw) / 2, fy = top + (maxH - fh) / 2, cx = w / 2, cy = fy + fh * .42;
    // 3) घूमती किरणें
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((t || 0) * .06);
    for (let i = 0; i < 24; i++) {
      ctx.rotate(Math.PI * 2 / 24);
      const rg = ctx.createLinearGradient(0, 0, 0, -w * .85);
      rg.addColorStop(0, `rgba(${PL.ray},.24)`); rg.addColorStop(1, `rgba(${PL.ray},0)`);
      ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-w * .045, -w * .85); ctx.lineTo(w * .045, -w * .85); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // 4) चमक + सुनहरा फ्रेम
    const r = 22 * s, bw = 10 * s;
    ctx.save();
    ctx.shadowColor = "rgba(255,190,70,.75)"; ctx.shadowBlur = 46 * s;
    roundRect(ctx, fx - bw, fy - bw, fw + bw * 2, fh + bw * 2, r + bw);
    ctx.fillStyle = goldGradient(ctx, fx, fy, fx + fw, fy + fh); ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, fx - bw * .35, fy - bw * .35, fw + bw * .7, fh + bw * .7, r + bw * .35);
    ctx.fillStyle = "#5A1020"; ctx.fill();
    roundRect(ctx, fx, fy, fw, fh, r); ctx.clip();
    const z = 1.02 + .07 * (((t || 0) % 16) / 16), px = Math.sin((t || 0) * .25) * fw * .012;
    ctx.drawImage(img, sx, sy, sw, sh, fx - (z - 1) * fw / 2 + px, fy - (z - 1) * fh * .35, fw * z, fh * z);
    // चित्र पर ऊपर से हल्की चमक
    const sh2 = ctx.createLinearGradient(0, fy, 0, fy + fh);
    sh2.addColorStop(0, "rgba(255,240,200,.10)"); sh2.addColorStop(.5, "rgba(255,240,200,0)"); sh2.addColorStop(1, "rgba(30,0,10,.18)");
    ctx.fillStyle = sh2; ctx.fillRect(fx, fy, fw, fh);
    ctx.restore();
    // कोनों पर सुनहरे फूल-बिंदु
    ctx.save(); ctx.fillStyle = "#FFE48A"; ctx.strokeStyle = "#7A1E2C"; ctx.lineWidth = 2 * s;
    [[fx, fy], [fx + fw, fy], [fx, fy + fh], [fx + fw, fy + fh]].forEach(([x, y]) => {
      const d = 15 * s; ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 4 * s, 0, Math.PI * 2); ctx.fillStyle = "#B3261E"; ctx.fill(); ctx.fillStyle = "#FFE48A";
    });
    ctx.restore();
    // 5) सुनहरे कण (ऊपर उठते, टिमटिमाते)
    ctx.save();
    for (let i = 0; i < 46; i++) {
      const a = (i * 97.13) % 1, b = (i * 53.71) % 1, sp = .35 + ((i * 31.7) % 1) * .65;
      const x = (a * w + Math.sin((t || 0) * .7 + i) * 14 * s) % w;
      const y = h - (((b * h) + (t || 0) * 40 * s * sp) % (h * 1.05));
      const al = .25 + .55 * Math.abs(Math.sin((t || 0) * 1.6 + i * 1.3));
      ctx.globalAlpha = al; ctx.fillStyle = i % 3 ? "#FFE9A8" : "#FFFFFF";
      ctx.beginPath(); ctx.arc(x, y, (1.4 + (i % 4) * .9) * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /* ✨ कोट / श्लोक — 7 सुंदर टेक्स्ट डिज़ाइन (पोस्टर व वीडियो दोनों में) */
  const QF = { amita: '"Amita", "Yatra One", serif', rozha: '"Rozha One", "Yatra One", serif', tiro: '"Tiro Devanagari Hindi", "Yatra One", serif', kalam: '"Kalam", "Mukta", sans-serif', khand: '"Khand", "Mukta", sans-serif', mukta: '"Mukta", sans-serif' };
  function wrapLines(ctx, text, maxW) {
    const out = [];
    String(text).split("\n").forEach(par => {
      const words = par.trim().split(/\s+/); let line = "";
      words.forEach(wd => { const test = line ? line + " " + wd : wd; if (line && ctx.measureText(test).width > maxW) { out.push(line); line = wd; } else line = test; });
      if (line) out.push(line);
    });
    return out;
  }
  const QSTYLES = {
    scroll: { n: "सुनहरा पट्टा", f: QF.amita, wt: 700, size: 50, px: 70, py: 34, src: "#8A3A00",
      bg(ctx, x, y, bw, bh, s) {
        ctx.save(); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 22 * s; ctx.shadowOffsetY = 6 * s;
        const g = ctx.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, "#FFF6DA"); g.addColorStop(.5, "#F8E2AE"); g.addColorStop(1, "#EDC982");
        roundRect(ctx, x, y, bw, bh, 10 * s); ctx.fillStyle = g; ctx.fill(); ctx.restore();
        [x - 6 * s, x + bw - 22 * s].forEach(rx => {   // लिपटे हुए सिरे
          const rg = ctx.createLinearGradient(rx, 0, rx + 28 * s, 0); rg.addColorStop(0, "#B8862E"); rg.addColorStop(.5, "#FFE7A3"); rg.addColorStop(1, "#A0701F");
          roundRect(ctx, rx, y - 12 * s, 28 * s, bh + 24 * s, 12 * s); ctx.fillStyle = rg; ctx.fill();
          ctx.fillStyle = "#7A1E2C"; [y - 12 * s, y + bh + 12 * s].forEach(yy => { ctx.beginPath(); ctx.ellipse(rx + 14 * s, yy, 15 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill(); });
        });
        ctx.strokeStyle = "rgba(122,30,44,.55)"; ctx.lineWidth = 2 * s; roundRect(ctx, x + 28 * s, y + 10 * s, bw - 56 * s, bh - 20 * s, 6 * s); ctx.stroke();
      },
      text(ctx, l, x, y, fs, s) { ctx.fillStyle = "#6B1418"; ctx.shadowColor = "rgba(255,255,255,.6)"; ctx.shadowBlur = 2 * s; ctx.fillText(l, x, y); ctx.shadowColor = "transparent"; } },
    ribbon: { n: "रंगीन रिबन", f: QF.rozha, wt: 400, size: 50, px: 60, py: 26, src: "#FFE9A8",
      bg(ctx, x, y, bw, bh, s) {
        const tail = 46 * s;
        ctx.save(); ctx.fillStyle = "#7A0F3A";
        [[x, -1], [x + bw, 1]].forEach(([ex, d]) => { ctx.beginPath(); ctx.moveTo(ex, y + 14 * s); ctx.lineTo(ex + d * tail, y + 14 * s); ctx.lineTo(ex + d * tail * .6, y + bh / 2 + 7 * s); ctx.lineTo(ex + d * tail, y + bh + 14 * s); ctx.lineTo(ex, y + bh + 14 * s); ctx.closePath(); ctx.fill(); });
        ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 20 * s; ctx.shadowOffsetY = 5 * s;
        const g = ctx.createLinearGradient(x, 0, x + bw, 0); g.addColorStop(0, "#FF7A00"); g.addColorStop(.5, "#E8175D"); g.addColorStop(1, "#9B1B4B");
        ctx.fillStyle = g; ctx.fillRect(x, y, bw, bh); ctx.restore();
        ctx.fillStyle = goldGradient(ctx, x, y, x + bw, y + 8 * s); ctx.fillRect(x, y + 5 * s, bw, 3 * s); ctx.fillRect(x, y + bh - 8 * s, bw, 3 * s);
      },
      text(ctx, l, x, y, fs, s) { ctx.fillStyle = "#FFFFFF"; ctx.shadowColor = "rgba(60,0,20,.7)"; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; ctx.fillText(l, x, y); ctx.shadowColor = "transparent"; ctx.shadowOffsetY = 0; } },
    gold: { n: "सुनहरी कैलीग्राफ़ी", f: QF.tiro, wt: 400, size: 58, px: 40, py: 44, src: "#FFE9A8",
      bg(ctx, x, y, bw, bh, s) {
        const cx = x + bw / 2, g = ctx.createRadialGradient(cx, y + bh / 2, 10 * s, cx, y + bh / 2, bw * .65);
        g.addColorStop(0, "rgba(20,0,8,.55)"); g.addColorStop(1, "rgba(20,0,8,0)"); ctx.fillStyle = g; ctx.fillRect(x - 80 * s, y - 40 * s, bw + 160 * s, bh + 80 * s);
        drawDivider(ctx, cx, y + 12 * s, Math.min(bw / 2, 300 * s), s); drawDivider(ctx, cx, y + bh - 12 * s, Math.min(bw / 2, 300 * s), s);
      },
      text(ctx, l, x, y, fs) { goldText(ctx, l, x, y, fs); } },
    glass: { n: "काँच", f: QF.kalam, wt: 700, size: 48, px: 64, py: 34, src: "#FFE48A",
      bg(ctx, x, y, bw, bh, s) {
        ctx.save(); roundRect(ctx, x, y, bw, bh, 26 * s);
        const g = ctx.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, "rgba(255,255,255,.30)"); g.addColorStop(1, "rgba(255,255,255,.10)");
        ctx.fillStyle = "rgba(20,10,30,.35)"; ctx.fill(); ctx.fillStyle = g; ctx.fill();
        ctx.lineWidth = 2 * s; ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.stroke(); ctx.restore();
        ctx.save(); ctx.font = `700 ${90 * s}px Georgia, serif`; ctx.fillStyle = "#FFD95A"; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText("\u201C", x + 14 * s, y - 18 * s); ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText("\u201D", x + bw - 14 * s, y + bh + 40 * s); ctx.restore();
      },
      text(ctx, l, x, y, fs, s) { ctx.fillStyle = "#FFFFFF"; ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 8 * s; ctx.fillText(l, x, y); ctx.shadowColor = "transparent"; } },
    neon: { n: "नियॉन", f: QF.khand, wt: 700, size: 62, px: 50, py: 26, src: "#9FF6FF",
      bg(ctx, x, y, bw, bh, s) { ctx.save(); roundRect(ctx, x, y, bw, bh, 20 * s); ctx.fillStyle = "rgba(8,0,24,.45)"; ctx.fill(); ctx.lineWidth = 3 * s; ctx.strokeStyle = "#FF3DCF"; ctx.shadowColor = "#FF3DCF"; ctx.shadowBlur = 18 * s; ctx.stroke(); ctx.restore(); },
      text(ctx, l, x, y, fs, s, i) {
        const c = i % 2 ? "#3DF5FF" : "#FF5BD8";
        ctx.save(); ctx.shadowColor = c; ctx.fillStyle = c;
        [30, 16, 6].forEach(b => { ctx.shadowBlur = b * s; ctx.fillText(l, x, y); });
        ctx.shadowBlur = 0; ctx.fillStyle = "#FFFFFF"; ctx.globalAlpha *= .9; ctx.fillText(l, x, y); ctx.restore();
      } },
    sticker: { n: "बोल्ड स्टिकर", f: QF.mukta, wt: 800, size: 56, px: 30, py: 24, src: "#FFFFFF", rot: -.035, lh: 1.6,
      text(ctx, l, x, y, fs, s) {
        ctx.save(); ctx.lineJoin = "round"; ctx.miterLimit = 2;
        ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 10 * s; ctx.shadowOffsetY = 5 * s;
        ctx.lineWidth = fs * .34; ctx.strokeStyle = "#FFFFFF"; ctx.strokeText(l, x, y);
        ctx.shadowColor = "transparent"; ctx.lineWidth = fs * .18; ctx.strokeStyle = "#E8175D"; ctx.strokeText(l, x, y);
        const g = ctx.createLinearGradient(0, y - fs / 2, 0, y + fs / 2); g.addColorStop(0, "#FFF36B"); g.addColorStop(1, "#FFB800");
        ctx.fillStyle = g; ctx.fillText(l, x, y); ctx.restore();
      } },
    temple: { n: "मंदिर फ्रेम", f: QF.kalam, wt: 700, size: 46, px: 66, py: 40, src: "#FFD95A",
      bg(ctx, x, y, bw, bh, s) {
        ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 24 * s; ctx.shadowOffsetY = 6 * s;
        const g = ctx.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, "rgba(110,14,34,.94)"); g.addColorStop(1, "rgba(58,6,20,.94)");
        roundRect(ctx, x, y, bw, bh, 14 * s); ctx.fillStyle = g; ctx.fill(); ctx.restore();
        ctx.lineWidth = 4 * s; ctx.strokeStyle = goldGradient(ctx, x, y, x + bw, y + bh); roundRect(ctx, x + 7 * s, y + 7 * s, bw - 14 * s, bh - 14 * s, 10 * s); ctx.stroke();
        ctx.lineWidth = 1.5 * s; ctx.strokeStyle = "rgba(255,217,90,.6)"; roundRect(ctx, x + 15 * s, y + 15 * s, bw - 30 * s, bh - 30 * s, 8 * s); ctx.stroke();
        ctx.fillStyle = "#FFD95A";
        [[x + 7 * s, y + 7 * s], [x + bw - 7 * s, y + 7 * s], [x + 7 * s, y + bh - 7 * s], [x + bw - 7 * s, y + bh - 7 * s]].forEach(([cx, cy]) => { const d = 11 * s; ctx.beginPath(); ctx.moveTo(cx, cy - d); ctx.lineTo(cx + d, cy); ctx.lineTo(cx, cy + d); ctx.lineTo(cx - d, cy); ctx.closePath(); ctx.fill(); });
        ctx.font = `${26 * s}px serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("ॐ", x + bw / 2, y + 2 * s);
      },
      text(ctx, l, x, y, fs, s) { ctx.fillStyle = "#FFF3D1"; ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 4 * s; ctx.fillText(l, x, y); ctx.shadowColor = "transparent"; } }
  };
  /* कोट का माप — पूरा श्लोक, पर तय ऊँचाई (maxH) के भीतर; अक्षर ज़रूरत हो तो छोटे */
  function quoteShown(o) { const p = o.prefs || {}, q = o.quote; return !!(q && q.t && p.showQuote !== false && !muhuratShown(o)); }
  function muhuratShown(o) { const p = o.prefs || {}; return !!(o.muhurat && o.muhurat.rows && o.muhurat.rows.length && p.showMuhurat !== false); }
  function quoteLayout(ctx, o, w, h, maxH, maxBW) {
    const p = o.prefs || {}, q = o.quote, S = QSTYLES[styleOf(p)] || QSTYLES.scroll, s = w / W;
    const ck = [q.t, styleOf(p), w, h, maxH | 0, maxBW | 0].join("|");          // वीडियो में हर फ्रेम दोबारा न नापें
    if (o._qc && o._qc.k === ck) return o._qc.v;
    const v = quoteLayoutRaw(ctx, S, q, s, maxH, maxBW); o._qc = { k: ck, v }; return v;
  }
  function quoteLayoutRaw(ctx, S, q, s, maxH, maxBW) {
    const given = String(q.t).split("\n").length, maxL = Math.max(4, given * 2);
    let fs = S.size * s, L;
    for (;;) {
      const k = Math.max(.55, fs / (S.size * s)), px = (S.bg ? S.px : S.px * .6) * s * k, py = S.py * s * k;
      const maxW = maxBW - px * 2;
      ctx.font = `${S.wt} ${fs}px ${S.f}`;
      const lines = wrapLines(ctx, q.t, maxW), lh = fs * (S.lh || 1.38), srcFs = Math.max(11 * s, fs * .42);
      const tw = Math.max(...lines.map(l => ctx.measureText(l).width)), bh = lines.length * lh + py * 2 + (q.src ? srcFs * 1.7 : 0);
      L = { S, s, fs, lines, lh, srcFs, px, py, bw: Math.min(maxBW, tw + px * 2), bh };
      if ((lines.length <= maxL && tw <= maxW + .5 && bh <= maxH) || fs < 12 * s) break;
      fs -= 1.5 * s;
    }
    return L;
  }
  function muhuratDims(o, w) { const s = w / W, M = o.muhurat, c = o._dv ? .84 : 1; return { hh: 58 * s * c, rh: 62 * s * c, fh: 36 * s * c, pad: 10 * s, c, ph: (58 * c + M.rows.length * 62 * c + 36 * c + 10) * s }; }
  /* देवता-चित्र वाले दृश्य में नीचे कितनी जगह छोड़ें ताकि चित्र पर कुछ न छपे */
  function bottomReserve(ctx, o, w, h) {
    const s = w / W;
    if (muhuratShown(o)) return muhuratDims(o, w).ph + 16 * s;
    if (quoteShown(o)) { ctx.save(); const L = quoteLayout(ctx, o, w, h, h * (h / w > 1.5 ? .2 : .24), w * .9); ctx.restore(); return L.bh + 34 * s; }
    return 0;
  }
  function drawQuote(ctx, o, w, h, t) {
    if (!quoteShown(o)) return;
    const p = o.prefs || {}, q = o.quote, s = w / W;
    let a = 1, dy = 0;
    if (t != null) { const k = Math.min(1, Math.max(0, (t - .9) / .9)); a = k; dy = (1 - (1 - Math.pow(1 - k, 3))) * 40 * s; }
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha *= a;
    // देवता-चित्र: चित्र के नीचे (चित्र पर नहीं); साधा बैकग्राउंड: स्लाइडर वाली जगह, ऊँचाई सीमित
    const L = o._dv ? quoteLayout(ctx, o, w, h, h * (h / w > 1.5 ? .2 : .24), w * .9) : quoteLayout(ctx, o, w, h, h * .3, w * (L0(o) ? .9 : .86));
    const { S, fs, lines, lh, srcFs, py, bw, bh } = L;
    const lim = bandTopFor(o, w, h) - 14 * s;
    let cy;
    if (o._dv) cy = lim - 6 * s - bh / 2 + dy;
    else {
      cy = h * ((p.quoteY || 69) / 100) + dy;
      if (cy + bh / 2 > lim) cy = lim - bh / 2;     // नाम-पट्टी के नीचे न दबे
      if (cy - bh / 2 < h * .2) cy = Math.min(lim - bh / 2, h * .2 + bh / 2);
    }
    const x = (w - bw) / 2, y = cy - bh / 2;
    if (S.rot) { ctx.translate(w / 2, cy); ctx.rotate(S.rot); ctx.translate(-w / 2, -cy); }
    if (S.bg) { ctx.save(); S.bg(ctx, x, y, bw, bh, s * Math.max(.6, fs / (S.size * s)), fs); ctx.restore(); }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    lines.forEach((l, i) => { ctx.save(); ctx.font = `${S.wt} ${fs}px ${S.f}`; S.text(ctx, l, w / 2, y + py + lh * (i + .5), fs, s, i); ctx.restore(); });
    if (q.src) { ctx.font = `600 ${srcFs}px "Mukta", sans-serif`; ctx.fillStyle = S.src; ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 4 * s; ctx.fillText("— " + q.src, w / 2, y + py + lines.length * lh + srcFs * .75); }
    ctx.restore();
  }
  const L0 = o => false;

  /* 🕉️ मुहूर्त पट्टिका — तिथि, पूजा-मुहूर्त, पारण (नाम-पट्टी के ठीक ऊपर) */
  function drawMuhurat(ctx, o, w, h, t) {
    const M = o.muhurat, p = o.prefs || {};
    if (!M || !M.rows || !M.rows.length || p.showMuhurat === false) return;
    const s = w / W;
    let a = 1, dy = 0;
    if (t != null) { const k = Math.min(1, Math.max(0, (t - 1.1) / .8)); a = k; dy = (1 - (1 - Math.pow(1 - k, 3))) * 50 * s; }
    if (a <= 0) return;
    const md = muhuratDims(o, w), pw = w * .88, x = (w - pw) / 2, hh = md.hh, rh = md.rh, fh = md.fh, pad = md.pad, ph = md.ph, mc = md.c;
    const bottom = bandTopFor(o, w, h) - 8 * s + dy, y = bottom - ph;
    ctx.save(); ctx.globalAlpha *= a;
    // पैनल
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 26 * s; ctx.shadowOffsetY = 8 * s;
    const PL = palOf(p), g = ctx.createLinearGradient(0, y, 0, y + ph); g.addColorStop(0, `rgba(${PL.panel[0]},.95)`); g.addColorStop(1, `rgba(${PL.panel[1]},.95)`);
    roundRect(ctx, x, y, pw, ph, 20 * s); ctx.fillStyle = g; ctx.fill(); ctx.restore();
    ctx.lineWidth = 4 * s; ctx.strokeStyle = goldGradient(ctx, x, y, x + pw, y + ph); roundRect(ctx, x + 5 * s, y + 5 * s, pw - 10 * s, ph - 10 * s, 16 * s); ctx.stroke();
    // शीर्ष पट्टी
    ctx.save(); roundRect(ctx, x + 5 * s, y + 5 * s, pw - 10 * s, hh, 16 * s); ctx.clip();
    const hg = ctx.createLinearGradient(x, 0, x + pw, 0); hg.addColorStop(0, PL.head[0]); hg.addColorStop(.55, PL.head[1]); hg.addColorStop(1, PL.head[2]);
    ctx.fillStyle = hg; ctx.fillRect(x, y, pw, hh + 5 * s); ctx.restore();
    ctx.textBaseline = "middle"; ctx.textAlign = "center";
    const head = "🕉️ शुभ मुहूर्त • " + M.date;
    const hf = fitFont(ctx, head, '"Mukta", sans-serif', 800, 31 * s * mc, pw - 50 * s, 12);
    ctx.font = `800 ${hf}px "Mukta", sans-serif`; ctx.fillStyle = "#FFFFFF"; ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 4 * s;
    ctx.fillText(head, w / 2, y + 5 * s + hh / 2); ctx.shadowColor = "transparent";
    // पंक्तियाँ
    M.rows.forEach((r, i) => {
      const ry = y + 5 * s + hh + rh * i + rh / 2 + pad / 2;
      if (i) { ctx.save(); ctx.setLineDash([6 * s, 6 * s]); ctx.strokeStyle = "rgba(255,217,90,.35)"; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(x + 26 * s, ry - rh / 2); ctx.lineTo(x + pw - 26 * s, ry - rh / 2); ctx.stroke(); ctx.restore(); }
      const lw = pw * .46 - 30 * s, vw = pw * .54 - 30 * s;
      ctx.textAlign = "left"; const lf = fitFont(ctx, r[0], '"Mukta", sans-serif', 600, 29 * s * mc, lw, 11);
      ctx.font = `600 ${lf}px "Mukta", sans-serif`; ctx.fillStyle = "#FFEFD0"; ctx.fillText(r[0], x + 26 * s, ry);
      ctx.textAlign = "right"; const vf = fitFont(ctx, r[1], '"Mukta", sans-serif', 800, 31 * s * mc, vw, 11);
      ctx.font = `800 ${vf}px "Mukta", sans-serif`; ctx.fillStyle = "#FFD95A"; ctx.fillText(r[1], x + pw - 26 * s, ry);
    });
    // नीचे स्थान
    ctx.textAlign = "center"; ctx.font = `600 ${Math.max(10, 20 * s)}px "Mukta", sans-serif`; ctx.fillStyle = "rgba(255,233,168,.85)";
    ctx.fillText("📍 " + M.place + " • " + M.mode + " अनुसार", w / 2, y + ph - fh / 2 - 4 * s);
    ctx.restore();
  }

  /* 🌈 Crafto जैसी रंगीन नाम-पट्टी: नीचे पूरी चौड़ाई की पट्टी, बाएँ गोल फ़ोटो, नाम + दूसरी पंक्ति */
  function drawBand(ctx, o, w, h) {
    const p = o.prefs, scale = w / W, bh = Math.round(Math.max(170, Math.min(230, p.fontSize * 2.6)) * scale), y = h - bh;
    const showPhoto = p.showPhoto && o.photoImg, showName = p.showName && o.name;
    ctx.save();
    const g = ctx.createLinearGradient(0, y, w, h);
    const PB = palOf(p).band; g.addColorStop(0, PB[0]); g.addColorStop(0.45, PB[1]); g.addColorStop(1, PB[2]);
    ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 26 * scale; ctx.shadowOffsetY = -4 * scale;
    ctx.beginPath(); ctx.moveTo(0, y + 26 * scale); ctx.quadraticCurveTo(w / 2, y - 22 * scale, w, y + 26 * scale); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = Math.max(3, 7 * scale); ctx.strokeStyle = goldGradient(ctx, 0, y, w, y + 20 * scale);
    ctx.beginPath(); ctx.moveTo(0, y + 26 * scale); ctx.quadraticCurveTo(w / 2, y - 22 * scale, w, y + 26 * scale); ctx.stroke();
    // हल्की चमक व बिंदु
    ctx.globalAlpha = 0.18; ctx.fillStyle = "#fff";
    for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc((i + 0.5) * w / 14, h - 14 * scale, 3 * scale, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    const r = Math.round(bh * 0.44), px = 36 * scale + r, py = y + bh * 0.5;
    let tx = showPhoto ? px + r + 34 * scale : 54 * scale;
    if (showName) {
      const maxW = w - tx - 40 * scale;
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      const fs = fitFont(ctx, o.name, '"Mukta", sans-serif', 800, Math.min(p.fontSize * 1.05 * scale, bh * 0.42), maxW, 18);
      ctx.font = `800 ${fs}px "Mukta", sans-serif`;
      const ny = o.tagline ? y + bh * 0.42 : y + bh * 0.55;
      shadowText(ctx, o.name, tx, ny, p.color || "#FFFFFF", 10 * scale);
      if (o.tagline) {
        const ts = fitFont(ctx, o.tagline, '"Mukta", sans-serif', 600, fs * 0.52, maxW, 12);
        ctx.font = `600 ${ts}px "Mukta", sans-serif`;
        shadowText(ctx, o.tagline, tx, ny + fs * 0.5 + ts * 0.75, "#FFF1B8", 6 * scale);
      }
    }
    ctx.textAlign = "right"; ctx.textBaseline = "alphabetic"; ctx.globalAlpha = 0.7;
    ctx.font = `700 ${Math.max(10, Math.round(20 * scale))}px "Mukta", sans-serif`; ctx.fillStyle = "#FFE9A8";
    ctx.fillText("Sidto", w - 22 * scale, h - 16 * scale);
    ctx.restore();
    if (showPhoto) drawCirclePhoto(ctx, o.photoImg, px, py, r, o.theme && o.theme.accent, scale);
  }
  /* फ्रेम के हिसाब से नाम-फ़ोटो (पट्टी या क्लासिक) — पोस्टर व वीडियो दोनों में */
  function drawUser(ctx, o, w, h) {
    if (o.prefs.frame === "classic") { drawIdentity(ctx, o, w, h); drawBrand(ctx, w, h); }
    else if ((o.prefs.showName && o.name) || (o.prefs.showPhoto && o.photoImg)) drawBand(ctx, o, w, h);
    else drawBrand(ctx, w, h);
  }

  function drawTitleBlock(ctx, o, w, h) {
    const scale = w / W;
    const tall = h / w > 1.5;
    const baseY = (o.theme && o.theme.titleY) || 196; // per-template, in 1080-px poster units
    const ty = tall ? 175 * 1.15 * scale : baseY * scale;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    let fs = 0;
    if (o.title) {
      fs = fitFont(ctx, o.title, '"Yatra One", serif', 400, 112 * scale, w - 190 * scale);
      ctx.font = `400 ${fs}px "Yatra One", serif`;
      goldText(ctx, o.title, w / 2, ty, fs);
    }
    const dy = ty + Math.max(fs, 60 * scale) * 0.72;
    drawDivider(ctx, w / 2, dy, Math.min(w * 0.32, 330 * scale), scale);
    if (o.wish) {
      const fs2 = fitFont(ctx, o.wish, '"Mukta", sans-serif', 600, 44 * scale, w - 200 * scale, 14);
      ctx.font = `600 ${fs2}px "Mukta", sans-serif`;
      shadowText(ctx, o.wish, w / 2, dy + fs2 * 1.05, "#FFF4DC", 12 * scale);
    }
  }

  function drawScrims(ctx, w, h, prefs) {
    let g = ctx.createLinearGradient(0, 0, 0, h * 0.34);
    g.addColorStop(0, "rgba(10,0,4,.42)"); g.addColorStop(1, "rgba(10,0,4,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h * 0.34);
    const cy = (prefs.nameY / 100) * h;
    const top = Math.max(0, cy - h * 0.16);
    g = ctx.createLinearGradient(0, top, 0, Math.min(h, cy + h * 0.16));
    g.addColorStop(0, "rgba(10,0,4,0)"); g.addColorStop(0.5, "rgba(10,0,4,.28)"); g.addColorStop(1, "rgba(10,0,4,.05)");
    ctx.fillStyle = g; ctx.fillRect(0, top, w, h * 0.32);
  }

  function drawBrand(ctx, w, h) {
    const scale = w / W;
    ctx.save();
    ctx.globalAlpha = 0.75; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `700 ${Math.max(11, Math.round(22 * scale))}px "Mukta", sans-serif`;
    ctx.fillStyle = "#FFE9A8"; ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 6;
    ctx.fillText("Sidto", w / 2, h - 66 * scale);
    ctx.restore();
  }

  async function render(canvas, o) {
    await ensureFonts();
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    let [bg, photoImg] = await Promise.all([loadImage(o.bgUrl), loadImage(o.photo)]);
    let deity = !!(o.deity && bg);
    if (!bg && o.fallbackUrl) { bg = await loadImage(o.fallbackUrl); deity = false; }   // देवता-चित्र न खुले ➜ अपना टेम्पलेट
    ctx.fillStyle = "#5a1a06"; ctx.fillRect(0, 0, W, H);
    o._dv = false;
    if (deity) drawDeityScene(ctx, bg, W, H, 0, o);
    else if (bg) { drawCover(ctx, bg, 0, 0, W, H); tint(ctx, W, H, o.prefs); }
    drawScrims(ctx, W, H, o.prefs);
    drawTitleBlock(ctx, o, W, H);
    drawQuote(ctx, o, W, H, null);
    drawMuhurat(ctx, o, W, H, null);
    drawUser(ctx, Object.assign({}, o, { photoImg }), W, H);
    return { bgLoaded: !!bg };
  }

  function canvasToBlob(canvas, type, q) {
    return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("toBlob failed")), type || "image/jpeg", q || 0.92));
  }

  function download(blob, filename) {
    const BR = window.SidtoBridge;
    if (BR && BR.inApp && BR.linked) { BR.sendFile(blob, filename, "Sidto"); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* Share a file if the browser supports it, otherwise download it. */
  async function shareOrDownload(blob, filename, title) {
    const BR = window.SidtoBridge;   // Astro Vikass ऐप के अंदर ➜ ऐप से शेयर
    if (BR && BR.inApp && BR.linked) { const r = await BR.sendFile(blob, filename, title); if (r) return r; }
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: title || "Sidto" }); return "shared"; }
      catch (e) { if (e.name === "AbortError") return "cancelled"; }
    }
    download(blob, filename);
    return "downloaded";
  }

  window.SidtoPoster = { W, H, render, loadImage, ensureFonts, drawCover, drawIdentity, drawUser, drawDeityScene, drawQuote, drawMuhurat, QSTYLES, PALETTES, palIndex, styleOf, dayNo, tint, drawTitleBlock, drawScrims, drawBrand, canvasToBlob, download, shareOrDownload };
})();
