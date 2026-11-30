/* Sidto ⇄ Astro Vikass ऐप
 * Sidto जब Astro Vikass ऐप के कार्ड (iframe) में खुलता है तो:
 *  1. ऐप से लॉगिन वाले का प्रोफ़ाइल (नाम, फ़ोटो, ब्रांड, मोबाइल) माँगता है और पोस्टर/वीडियो पर वही लगता है।
 *     यूज़र Sidto में ख़ुद प्रोफ़ाइल बदल दे (src = "me") तो ऐप उसे दोबारा नहीं बदलता।
 *  2. iframe में फ़ाइल सीधे शेयर/डाउनलोड नहीं हो पाती — इसलिए पोस्टर/वीडियो ऐप को भेजे जाते हैं,
 *     ऐप वहीं से WhatsApp आदि पर शेयर/सेव कराता है।
 */
(function () {
  const IN_APP = window.parent !== window;
  const B = { inApp: IN_APP, linked: false, me: null };

  function ask() { if (IN_APP) try { window.parent.postMessage({ avWho: 1, from: "sidto" }, "*"); } catch (e) { } }

  window.addEventListener("message", e => {
    const d = e.data || {};
    if (d.avWhoR) {
      const r = d.avWhoR; B.linked = true; B.me = r;
      const S = window.SidtoStore, p = S.getProfile();
      if (p.src !== "me") {
        const name = r.brand || r.name || p.name, line = r.brand && r.name && r.brand !== r.name ? r.name + (r.mob ? " • " + r.mob : "") : (r.mob ? "📞 " + r.mob : (r.tag || p.tagline));
        const np = Object.assign({}, p, { name: name || "", tagline: line || "", photo: r.photo || p.photo || "", src: "av" });
        if (JSON.stringify(np) !== JSON.stringify(p)) { S.saveProfile(np); window.dispatchEvent(new Event("sidto-profile")); }
      }
      document.documentElement.classList.add("in-av");
      return;
    }
    if (d.avFilesOk && B._ok) { B._ok(); B._ok = null; }
  });

  function blobToDataUrl(blob) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); }); }

  /* ऐप को फ़ाइल भेजें — "shared" लौटाता है, ऐप न हो तो null */
  B.sendFile = async function (blob, filename, title) {
    if (!IN_APP || !B.linked) return null;
    if (blob.size > 24 * 1024 * 1024) return null;
    const data = await blobToDataUrl(blob);
    return new Promise(res => {
      const t = setTimeout(() => { B._ok = null; res(null); }, 6000);
      B._ok = () => { clearTimeout(t); res("shared"); };
      try { window.parent.postMessage({ avFiles: 1, title: title || "Sidto", files: [{ name: filename, type: blob.type, data }] }, "*"); } catch (e) { clearTimeout(t); res(null); }
    });
  };

  window.SidtoBridge = B;
  ask(); setTimeout(ask, 1500);
})();
