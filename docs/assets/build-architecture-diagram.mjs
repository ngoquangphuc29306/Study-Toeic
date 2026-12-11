// Run: node docs/assets/build-architecture-diagram.mjs
// Generates docs/assets/architecture-{light,dark}.svg following diagram-design rules:
// neutral palette + one accent, node treatment by role, orthogonal r=8 elbows,
// arrows drawn before nodes, masked labels, 4px grid, horizontal legend strip.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = process.argv[2] ?? dirname(fileURLToPath(import.meta.url));
mkdirSync(outDir, { recursive: true });

const themes = {
  light: {
    paper: '#f5f5f5', ink: '#2d3142', muted: '#4f5d75', soft: '#5a6580', rule: 'rgba(45,49,66,0.12)',
    accent: '#db2777', accentTint: 'rgba(219,39,119,0.08)', server: '#ffffff',
    store: 'rgba(45,49,66,0.05)', external: 'rgba(45,49,66,0.03)', externalStroke: 'rgba(45,49,66,0.30)',
    input: 'rgba(79,93,117,0.10)',
  },
  dark: {
    paper: '#2d3142', ink: '#f5f5f5', muted: '#bfc0c0', soft: '#949eb2', rule: 'rgba(245,245,245,0.12)',
    accent: '#f472b6', accentTint: 'rgba(244,114,182,0.10)', server: '#393e53',
    store: 'rgba(245,245,245,0.05)', external: 'rgba(245,245,245,0.03)', externalStroke: 'rgba(245,245,245,0.30)',
    input: 'rgba(191,192,192,0.10)',
  },
};

const SANS = "Geist, Inter, -apple-system, 'Segoe UI', system-ui, sans-serif";
const MONO = "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

// role -> [fill, stroke]
const treat = (t, role) => ({
  focal: [t.accentTint, t.accent],
  server: [t.server, t.ink],
  store: [t.store, t.muted],
  external: [t.external, t.externalStroke],
  client: [t.input, t.soft],
}[role]);

const nodes = [
  { role: 'client', x: 32, y: 168, w: 168, h: 64, name: 'Learner browser', sub: ['React 19 · supabase-js'] },
  { role: 'server', x: 328, y: 168, w: 208, h: 64, name: 'Next.js 15 server', sub: ['middleware · pages · /api/*'] },
  { role: 'focal', x: 648, y: 64, w: 200, h: 80, name: 'Supabase', sub: ['Auth · PostgreSQL 17', 'RLS · RPC · pg_cron'] },
  { role: 'external', x: 648, y: 164, w: 200, h: 72, name: 'Lookup & AI APIs', sub: ['Gemini · Groq · OpenRouter', 'dictionaryapi.dev'] },
  { role: 'store', x: 328, y: 296, w: 208, h: 64, name: 'Media storage', sub: ['Supabase Storage · R2'] },
];

// Orthogonal paths with r=8 elbows. Label: [x, y, text, anchor]
const arrows = [
  { d: 'M200 200 H326', label: [264, 200, 'pages · /api', 'middle'] },
  { d: 'M116 168 V100 Q116 92 124 92 H646', label: [300, 92, 'sign-in · study data · RLS', 'middle'] },
  { d: 'M496 168 V128 Q496 120 504 120 H646', label: [576, 120, 'session checks', 'middle'] },
  { d: 'M536 200 H646', label: [592, 200, 'word lookup', 'middle'] },
  { d: 'M432 232 V294', label: [444, 264, 'sign URL', 'start'] },
  { d: 'M116 232 V320 Q116 328 124 328 H326', label: [222, 328, 'playback · signed URL', 'middle'] },
];

const legend = [
  ['focal', 'Focal · data + logic'], ['server', 'Server'], ['client', 'Client'],
  ['store', 'Store'], ['external', 'External'],
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function render(name, t) {
  const W = 880, H = 448;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="easytoeic-architecture-title easytoeic-architecture-desc">`);
  out.push(`<title id="easytoeic-architecture-title">EasyTOEIC request paths</title>`);
  out.push(`<desc id="easytoeic-architecture-desc">The learner's browser signs in and reads or writes study data directly in Supabase under row-level security, while the Next.js server checks sessions, signs media URLs, and calls lookup and AI providers.</desc>`);
  out.push(`<defs><marker id="arrow-${name}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 Z" fill="${t.muted}"/></marker></defs>`);
  out.push(`<rect width="${W}" height="${H}" fill="${t.paper}"/>`);
  out.push(`<text x="32" y="36" font-family="${MONO}" font-size="9" letter-spacing="1.2" fill="${t.soft}">ARCHITECTURE · REQUEST PATHS</text>`);

  // Arrows before nodes.
  for (const a of arrows) {
    out.push(`<path d="${a.d}" fill="none" stroke="${t.muted}" stroke-width="1.25" marker-end="url(#arrow-${name})"/>`);
  }
  // Masked labels.
  for (const a of arrows) {
    const [x, y, text, anchor] = a.label;
    const w = Math.ceil(text.length * 4.4) + 12;
    const rx = anchor === 'middle' ? x - w / 2 : x - 6;
    out.push(`<rect x="${rx}" y="${y - 8}" width="${w}" height="16" rx="2" fill="${t.paper}"/>`);
    out.push(`<text x="${x}" y="${y + 3.5}" text-anchor="${anchor}" font-family="${SANS}" font-size="10" fill="${t.muted}">${esc(text)}</text>`);
  }
  // Nodes: opaque paper mask, then treated box.
  for (const n of nodes) {
    const [fill, stroke] = treat(t, n.role);
    out.push(`<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="6" fill="${t.paper}"/>`);
    out.push(`<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${n.role === 'focal' ? 1.5 : 1}"/>`);
    const top = n.sub.length === 1 ? n.y + 28 : n.y + (n.h - 44) / 2 + 14;
    out.push(`<text x="${n.x + 16}" y="${top}" font-family="${SANS}" font-size="14" font-weight="600" fill="${t.ink}">${esc(n.name)}</text>`);
    n.sub.forEach((s, i) => {
      out.push(`<text x="${n.x + 16}" y="${top + 18 + i * 14}" font-family="${MONO}" font-size="10.5" fill="${t.muted}">${esc(s)}</text>`);
    });
  }
  // Legend strip.
  out.push(`<line x1="32" y1="392" x2="${W - 32}" y2="392" stroke="${t.rule}" stroke-width="1"/>`);
  let lx = 32;
  for (const [role, label] of legend) {
    const [fill, stroke] = treat(t, role);
    out.push(`<rect x="${lx}" y="412" width="16" height="12" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`);
    out.push(`<text x="${lx + 24}" y="422" font-family="${SANS}" font-size="10.5" fill="${t.muted}">${esc(label)}</text>`);
    lx += 24 + Math.ceil(label.length * 4.7) + 28;
  }
  out.push(`</svg>`);
  return out.join('\n') + '\n';
}

for (const [name, t] of Object.entries(themes)) {
  writeFileSync(join(outDir, `architecture-${name}.svg`), render(name, t));
}
console.log('ok');
