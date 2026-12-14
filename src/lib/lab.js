// Lab values grouped by analyte across every estudio, oldest result first.
const key = (n) => String(n).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const labNum = (v) => parseFloat(String(v).replace(',', '.'));
export const fmtLab = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 100) / 100);

export function labSeries(estudios) {
  const by = new Map();
  for (const e of estudios) {
    for (const x of e.valores || []) {
      const v = labNum(x.v);
      if (!x.n || !Number.isFinite(v)) continue;
      const k = key(x.n);
      if (!by.has(k)) by.set(k, { name: x.n, unit: x.u, ref: '', pts: [] });
      const s = by.get(k);
      s.pts.push({ d: e.fecha || (e.updated || '').slice(0, 10), a: v, r: x.r || '', e });
    }
  }
  return [...by.values()]
    .map((s) => {
      const pts = s.pts.sort((a, b) => a.d.localeCompare(b.d));
      // The newest result's reference range is the one that counts.
      const ref = [...pts].reverse().find((p) => p.r)?.r || '';
      return { ...s, pts, ref };
    })
    .sort((a, b) => b.pts.at(-1).d.localeCompare(a.pts.at(-1).d) || a.name.localeCompare(b.name));
}

/** Reads ranges such as "70-100", "70 a 100", "<200", "≤ 5.7", ">40", "Hasta 150", "Mayor de 40". */
export function parseRef(r) {
  const s = String(r || '').toLowerCase().replace(/,/g, '.');
  const n = (s.match(/\d+(\.\d+)?/g) || []).map(Number);
  if (!n.length) return null;
  if (n.length >= 2 && /\d\s*(-|–|a|to)\s*\d/.test(s)) return { lo: n[0], hi: n[1] };
  if (/[<≤]|hasta|menor|max/.test(s)) return { hi: n[0] };
  if (/[>≥]|mayor|min/.test(s)) return { lo: n[0] };
  return null;
}
/** 'alto' | 'bajo' | '' */
export function flag(v, r) {
  const ref = parseRef(r);
  if (!ref || !Number.isFinite(v)) return '';
  if (ref.hi != null && v > ref.hi) return 'alto';
  if (ref.lo != null && v < ref.lo) return 'bajo';
  return '';
}
