"""In-page scripts of e2e/sapuan.py (one place for the JavaScript, so the sweep itself stays readable).

The DOM hooks are the real ones of the shell: [data-bar-rangka] (sticky top bar), [data-nav-rangka] (bottom bar on a phone,
left rail from 1024 px), [data-pita-bawah] (the sticky "Hadir" band above the bottom bar), `details[data-rangka="akaun"]`
(account menu: <summary> + panel) and the field wrapper attributes of the forms (aria-invalid, aria-describedby).
"""

# React puts its internal keys on a DOM node once it has hydrated it: the heading carries one when the page is interactive.
SEDIA_JS = "() => { const h = document.querySelector('h1'); return !!h && Object.keys(h).some(k => k.startsWith('__react')); }"
DUA_BINGKAI_JS = "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))"
TEKS_JS = "() => (document.body ? document.body.innerText : '').trim().length"
HREF_JS = "els => els.map(e => e.href)"

# Scroll to the bottom in steps of 80 % of the viewport, one painted frame between steps (cap 200 steps).
SKROL_JS = """async () => {
  const baki = () => document.documentElement.scrollHeight - innerHeight;
  const bingkai = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  let langkah = 0;
  while (scrollY < baki() - 1 && langkah++ < 200) {
    scrollTo(0, Math.min(scrollY + Math.round(innerHeight * 0.8), baki()));
    await bingkai();
  }
  await bingkai();
  return { y: Math.round(scrollY), maks: Math.round(baki()), langkah };
}"""
ATAS_JS = "() => { scrollTo(0, 0); return 0; }"

# Layout of the current scroll position: page overflow, and every fixed or sticky box that is on screen and intersects another.
# Table cells stick by design (header row, first column) and are left out; a box containing another one is not "overlapping" it.
UKUR_JS = """() => {
  const de = document.documentElement;
  const tampak = (e) => {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'
      && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  };
  const nama = (e) => e.tagName.toLowerCase() + (e.dataset.rangka ? '[' + e.dataset.rangka + ']' : '')
    + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '');
  const calon = [...document.querySelectorAll('body *')].filter((e) => {
    const p = getComputedStyle(e).position;
    return (p === 'fixed' || p === 'sticky') && !e.closest('table, [data-xray-lapisan], [data-xray-ringkasan]') && tampak(e);
  });
  const bertindih = [];
  for (let i = 0; i < calon.length; i++) {
    for (let j = i + 1; j < calon.length; j++) {
      const a = calon[i], b = calon[j];
      if (a.contains(b) || b.contains(a)) continue;
      const x = a.getBoundingClientRect(), y = b.getBoundingClientRect();
      if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 0.5 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 0.5)
        bertindih.push([nama(a), nama(b)]);
    }
  }
  return { sw: de.scrollWidth, cw: de.clientWidth, vw: innerWidth, vh: innerHeight, y: Math.round(scrollY),
           tetap: calon.map(nama), bertindih };
}"""

# The panel of a menu button: a <details> panel (child of <details> next to <summary>), else the element named by aria-controls.
PANEL_JS = """(el) => {
  const de = document.documentElement, d = el.closest('details');
  let p = null;
  if (d) p = [...d.children].find((c) => c !== el && c.tagName !== 'SUMMARY') || null;
  else { const id = el.getAttribute('aria-controls'); p = id ? document.getElementById(id) : el.nextElementSibling; }
  const asas = { vw: innerWidth, vh: innerHeight, sw: de.scrollWidth, cw: de.clientWidth };
  if (!p) return { ...asas, ada: false, tampak: false };
  const r = p.getBoundingClientRect(), cs = getComputedStyle(p);
  const tampak = r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && (!d || d.open);
  return { ...asas, ada: true, tampak, kiri: r.left, kanan: r.right, atas: r.top, bawah: r.bottom };
}"""
PANEL_TAMPAK_JS = "(el) => (" + PANEL_JS + ")(el).tampak"
PANEL_TUTUP_JS = "(el) => !(" + PANEL_JS + ")(el).tampak"

# After an invalid submit: the first visible aria-invalid field, its error text (the elements named by aria-describedby whose id
# says "ralat", else the visible role=alert text), and the free band between the sticky top bar and the fixed bottom bar / band.
BORANG_JS = """() => {
  const tampak = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const lekat = (e) => !!e && ['sticky', 'fixed'].includes(getComputedStyle(e).position);
  const bar = document.querySelector('[data-bar-rangka]') || document.querySelector('header');
  const atas = lekat(bar) ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
  let bawah = innerHeight;
  const nav = document.querySelector('[data-nav-rangka]');
  if (nav && getComputedStyle(nav).position === 'fixed') bawah = Math.min(bawah, nav.getBoundingClientRect().top);
  const pita = document.querySelector('[data-pita-bawah]');
  if (lekat(pita)) bawah = Math.min(bawah, pita.getBoundingClientRect().top);
  const f = [...document.querySelectorAll('[aria-invalid="true"]')].find(tampak) || null;
  const r = f ? f.getBoundingClientRect() : null;
  let teks = f ? (f.getAttribute('aria-describedby') || '').split(/\\s+/).filter((i) => /ralat/.test(i))
    .map((i) => document.getElementById(i)).filter(Boolean).map((e) => e.innerText.trim()).filter(Boolean) : [];
  if (!teks.length) teks = [...document.querySelectorAll('[role="alert"]')].filter(tampak).map((e) => e.innerText.trim()).filter(Boolean);
  const de = document.documentElement;
  // The field's label: label[for=id], else the legend of the closest [data-medan]/fieldset.
  const kotak = (e) => { if (!e) return null; const k = e.getBoundingClientRect(); return { atas: k.top, bawah: k.bottom }; };
  let lbl = null;
  if (f) {
    if (f.id) lbl = document.querySelector('label[for="' + CSS.escape(f.id) + '"]');
    if (!lbl) { const w = f.closest('[data-medan], fieldset'); lbl = w ? (w.tagName === 'FIELDSET' ? w.querySelector('legend') : w.querySelector('label, legend')) : null; }
  }
  const idRalat = f ? (f.getAttribute('aria-describedby') || '').split(/\\s+/).filter((i) => /ralat/.test(i)) : [];
  const elRalat = idRalat.map((i) => document.getElementById(i)).filter((e) => e && tampak(e));
  const kRalat = elRalat.length ? kotak(elRalat[elRalat.length - 1]) : null;
  const kLabel = lbl && tampak(lbl) ? kotak(lbl) : null;
  return { ada: !!f, tag: f ? f.tagName.toLowerCase() : null, fokusDiMedan: !!f && document.activeElement === f,
           atas: r ? r.top : null, bawah: r ? r.bottom : null, jalurAtas: atas, jalurBawah: bawah,
           labelAtas: kLabel ? kLabel.atas : null, labelBawah: kLabel ? kLabel.bawah : null,
           ralatAtas: kRalat ? kRalat.atas : null, ralatBawah: kRalat ? kRalat.bawah : null,
           tinggiLihat: bawah - atas,
           ralat: teks.join(' | ').slice(0, 160), sw: de.scrollWidth, cw: de.clientWidth };
}"""
