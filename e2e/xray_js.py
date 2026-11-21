"""In-page scripts of e2e/xray.py (one place for the JavaScript, so the check itself stays short).

The DOM hooks are the real ones of packages/aplikasi/src/xray: html[data-xray], [data-xray-lapisan] (the overlay),
[data-xray-ringkasan] (the summary), [data-xray-label] and path[data-xray-kunci] (label and frame of one region, keyed by
the value of that region's [data-rangka]), and the toggle button [data-ujian="xray-togol"].
"""

TOGOL = '[data-ujian="xray-togol"]'

# The button is hydrated once it carries React's props key (its onClick is attached then).
TOGOL_HIDRAT_JS = """() => { const b = document.querySelector('[data-ujian="xray-togol"]');
  return !!b && Object.keys(b).some(k => k.startsWith('__react')); }"""
HIDUP_JS = """() => { const t = document.querySelector('[data-ujian="xray-togol"]');
  return document.documentElement.hasAttribute('data-xray') && (!t || t.getAttribute('aria-pressed') === 'true'); }"""
ADA_HIDUP_JS = "() => document.documentElement.hasAttribute('data-xray')"
MATI_JS = """() => !document.documentElement.hasAttribute('data-xray')
  && !document.querySelector('[data-xray-lapisan], [data-xray-ringkasan]')"""
LEPAS_FOKUS_JS = "() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }"
DUA_BINGKAI_JS = "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))"
KEADAAN_JS = """() => { const t = document.querySelector('[data-ujian="xray-togol"]');
  return { xray: document.documentElement.hasAttribute('data-xray'),
           lapisan: document.querySelectorAll('[data-xray-lapisan]').length,
           ringkasan: document.querySelectorAll('[data-xray-ringkasan]').length,
           aria: t ? t.getAttribute('aria-pressed') : null }; }"""

# Waits until html[data-xray] is set and two consecutive animation frames give the same frames, labels and summary box
# (cap 10 s), then measures everything the invariants need in that same turn, so nothing drifts between reads.
# "Visible" is the product's own rule (susun.ts kotakTampak): a non-empty box that intersects the viewport.
UKUR_JS = """() => new Promise(selesai => {
  const tampak = (r) => r.width > 0 && r.height > 0 && r.left + r.width > 0 && r.top + r.height > 0
    && r.left < innerWidth && r.top < innerHeight;
  const kotak = (r) => ({ kiri: r.left, atas: r.top, kanan: r.right, bawah: r.bottom });
  const ambil = () => {
    const kawasan = {};
    let pertama = null;
    for (const e of document.querySelectorAll('[data-rangka]')) {
      const k = e.getAttribute('data-rangka');
      const r = e.getBoundingClientRect();
      if (!k || !tampak(r)) continue;
      kawasan[k] = (kawasan[k] || 0) + 1;
      if (!pertama) pertama = r;
    }
    const bingkai = {};
    for (const e of document.querySelectorAll('[data-xray-lapisan] path[data-xray-kunci]')) {
      const k = e.getAttribute('data-xray-kunci');
      bingkai[k] = (bingkai[k] || 0) + 1;
    }
    const label = [...document.querySelectorAll('[data-xray-lapisan] [data-xray-label]')].map(e => (
      { kunci: e.getAttribute('data-xray-kunci'), teks: e.textContent.trim(), ...kotak(e.getBoundingClientRect()) }));
    const lapisan = document.querySelector('[data-xray-lapisan]');
    const ring = document.querySelector('[data-xray-ringkasan]');
    let pusat = null;
    if (pertama) {
      const x = (Math.max(0, pertama.left) + Math.min(innerWidth, pertama.right)) / 2;
      const y = (Math.max(0, pertama.top) + Math.min(innerHeight, pertama.bottom)) / 2;
      const e = document.elementFromPoint(x, y);
      pusat = { x, y, ada: !!e, tag: e ? e.tagName.toLowerCase() : null,
                dalamLapisan: !!e && !!e.closest('[data-xray-lapisan], [data-xray-ringkasan]') };
    }
    const de = document.documentElement;
    return {
      hidup: de.hasAttribute('data-xray'), kawasan, bingkai, label,
      ringkasan: ring ? { ...kotak(ring.getBoundingClientRect()), teks: ring.textContent } : null,
      ptrLapisan: lapisan ? getComputedStyle(lapisan).pointerEvents : null,
      ptrRingkasan: ring ? getComputedStyle(ring).pointerEvents : null,
      pusat, sw: de.scrollWidth, cw: de.clientWidth, vw: innerWidth, vh: innerHeight,
    };
  };
  const tanda = (o) => JSON.stringify([o.hidup, o.bingkai, o.label, o.ringkasan && [o.ringkasan.kiri, o.ringkasan.atas,
    o.ringkasan.kanan, o.ringkasan.bawah]]);
  const mula = performance.now();
  let lalu = null;
  const langkah = () => {
    const o = ambil();
    const t = tanda(o);
    const sama = lalu === t;
    lalu = t;
    // An empty overlay is also "stable" for two frames before the first measure lands: wait until every region key is framed.
    const lengkap = Object.keys(o.kawasan).every((k) => k in o.bingkai);
    if ((o.hidup && sama && lengkap) || performance.now() - mula > 10000) {
      selesai({ ...o, stabil: o.hidup && sama, masaMs: Math.round(performance.now() - mula) });
      return;
    }
    requestAnimationFrame(langkah);
  };
  document.fonts.ready.then(() => requestAnimationFrame(langkah));
})"""
