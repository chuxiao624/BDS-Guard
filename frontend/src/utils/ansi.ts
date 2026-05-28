const ANSI_COLOR: Record<number, string> = {
  30: 'var(--text3)', 31: '#cc4040', 32: '#3da068', 33: '#b87a1a',
  34: '#3b7add', 35: '#a44eb0', 36: '#1f8aa3', 37: 'var(--text2)',
  90: 'var(--text3)', 91: '#e07070', 92: '#5dd090', 93: '#e0aa40',
  94: '#6aa8f5', 95: '#d070d0', 96: '#5dd0d0', 97: 'var(--text)',
};
const ANSI_RE = /\x1B\[([\d;]*)m/g;

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};

export function escapeHtml(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);
}

export function ansiToHtml(text: string): string {
  let out = '';
  let open = 0;
  let pos = 0;
  let m: RegExpExecArray | null;
  ANSI_RE.lastIndex = 0;
  while ((m = ANSI_RE.exec(text)) !== null) {
    out += escapeHtml(text.slice(pos, m.index));
    pos = m.index + m[0].length;
    const codes = m[1].split(';').filter((s) => s.length).map(Number);
    if (codes.length === 0 || codes.includes(0)) {
      while (open > 0) { out += '</span>'; open--; }
      continue;
    }
    for (const c of codes) {
      const fg = ANSI_COLOR[c];
      if (fg) {
        out += `<span style="color:${fg}">`;
        open++;
      } else if (c === 1) {
        out += `<span style="font-weight:700">`;
        open++;
      }
    }
  }
  out += escapeHtml(text.slice(pos));
  while (open > 0) { out += '</span>'; open--; }
  return out;
}
