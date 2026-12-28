document.querySelectorAll('pre').forEach((pre) => {
  if (pre.closest('.welcome-example, .hero-visual, .example-panel, .overview-code, .overview-compiler, .home')) return;
  const button = document.createElement('button');
  button.className = 'copy-button';
  button.type = 'button';
  button.textContent = 'Copy';
  button.setAttribute('aria-label', 'Copy code');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pre.querySelector('code')?.textContent ?? '');
      button.textContent = 'Copied';
      setTimeout(() => { button.textContent = 'Copy'; }, 1800);
    } catch {
      button.textContent = 'Select text';
    }
  });
  const wrap = document.createElement('div');
  wrap.className = 'code-wrap';
  pre.replaceWith(wrap);
  wrap.append(pre, button);
});

const themeToggle = document.querySelector('[data-theme-toggle]');
if (themeToggle) {
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const update = () => {
    const dark = root.dataset.theme === 'dark';
    const next = `Switch to ${dark ? 'light' : 'dark'} mode`;
    themeToggle.setAttribute('aria-label', next);
    themeToggle.title = next;
    themeToggle.setAttribute('aria-pressed', String(dark));
    if (themeColor) themeColor.content = dark ? '#0F1424' : '#F3F4F8';
  };
  themeToggle.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('kursal-theme', root.dataset.theme); } catch {}
    update();
  });
  update();
}

document.querySelectorAll('[data-ledger]').forEach((ledger) => {
  const tabs = [...ledger.querySelectorAll('.ledger-tab')];
  const panels = [...ledger.querySelectorAll('.ledger-panel')];
  const show = (i) => {
    tabs.forEach((t, j) => t.setAttribute('aria-pressed', String(i === j)));
    panels.forEach((p, j) => { p.hidden = i !== j; });
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => show(i)));
  const first = tabs.findIndex((t) => t.getAttribute('aria-pressed') === 'true');
  show(first < 0 ? 0 : first);
});

/* Syntax highlighting for the home page's code, which is not Markdown and so does not pass through Krayon.
   It follows lib/highlight/lib.kur in Krayon, token for token, and emits the same tok-* classes. */
const highlight = (() => {
  const KEYWORDS = new Set('fn struct enum trait impl const extern use export exposed tuple instance closure forall where exists unsafe foreach of pack for return if else match while let true false as in var type premise break continue'.split(' '));
  const TYPES = new Set('bool usize isize u8 u16 u32 u64 i8 i16 i32 i64 f32 f64 unit Never'.split(' '));
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const mark = (cls, t) => '<span class="tok-' + cls + '">' + esc(t) + '</span>';
  const letter = (c) => /[A-Za-z_]/.test(c || '');
  const digit = (c) => /[0-9]/.test(c || '');
  const quotedEnd = (line, start, formatted) => {
    let pos = start + (formatted ? 2 : 1), braces = 0;
    while (pos < line.length) {
      const c = line[pos];
      if (c === '\\' && pos + 1 < line.length) pos += 2;
      else if (formatted && braces === 0 && ((c === '{' && line[pos + 1] === '{') || (c === '}' && line[pos + 1] === '}'))) pos += 2;
      else if (formatted && c === '{') { braces++; pos++; }
      else if (formatted && c === '}' && braces > 0) { braces--; pos++; }
      else if (c === '"' && braces === 0) return pos + 1;
      else if (c === '"') pos = quotedEnd(line, pos, false);
      else pos++;
    }
    return pos;
  };
  const numberEnd = (line, start) => {
    const m = /^(0[xX][0-9a-fA-F_]+|0[oO][0-7_]+|0[bB][01_]+|[0-9][0-9_]*(\.[0-9][0-9_]*)?([eE][+-]?[0-9][0-9_]*)?)((?:[iu](?:8|16|32|64|size))|f32|f64)?/.exec(line.slice(start));
    return start + (m ? m[0].length : 1);
  };
  return (line, inComment) => {
    let out = '', i = 0;
    while (i < line.length) {
      const c = line[i];
      if (inComment || (c === '/' && line[i + 1] === '*')) {
        let end = inComment ? i : i + 2, closed = false;
        while (end < line.length && !closed) { if (line[end] === '*' && line[end + 1] === '/') { end += 2; closed = true; } else end++; }
        out += mark('comment', line.slice(i, end)); inComment = !closed; i = end;
      } else if (c === '/' && line[i + 1] === '/') { out += mark('comment', line.slice(i)); i = line.length; }
      else if (c === 'f' && line[i + 1] === '"') { const e = quotedEnd(line, i, true); out += mark('string', line.slice(i, e)); i = e; }
      else if (c === '"') { const e = quotedEnd(line, i, false); out += mark('string', line.slice(i, e)); i = e; }
      else if (c === 'b' && line[i + 1] === "'") {
        let e = i + 2; while (e < line.length) { if (line[e] === '\\' && e + 1 < line.length) e += 2; else if (line[e] === "'") { e++; break; } else e++; }
        out += mark('literal', line.slice(i, e)); i = e;
      } else if (c === "'" && (letter(line[i + 1]) || digit(line[i + 1]))) {
        let e = i + 2; while (letter(line[e]) || digit(line[e])) e++;
        out += mark('label', line.slice(i, e)); i = e;
      } else if (c === '@') {
        const afterDot = i > 0 && line[i - 1] === '.'; let e = i + 1;
        if (!afterDot && letter(line[e])) while (letter(line[e]) || digit(line[e])) e++;
        out += mark('attribute', line.slice(i, e)); i = e;
      } else if (c === '#' && line[i + 1] === '[') {
        let e = i + 2; while (e < line.length && line[e] !== ']') e++; if (e < line.length) e++;
        out += mark('attribute', line.slice(i, e)); i = e;
      } else if (letter(c)) {
        let e = i + 1; while (letter(line[e]) || digit(line[e])) e++;
        const w = line.slice(i, e);
        out += KEYWORDS.has(w) ? mark('keyword', w) : TYPES.has(w) ? mark('type', w) : esc(w); i = e;
      } else if (digit(c)) { const e = numberEnd(line, i); out += mark('number', line.slice(i, e)); i = e; }
      else { out += esc(c); i++; }
    }
    return [out, inComment];
  };
})();
document.querySelectorAll('[data-highlight]').forEach((el) => {
  let inComment = false;
  el.innerHTML = el.textContent.split('\n').map((l) => { const r = highlight(l, inComment); inComment = r[1]; return r[0]; }).join('\n');
});

/* Home: the capability demo. The page ships the first case without script; this makes the rest selectable.
   The programs, verdicts and messages in window.CAP were produced by the compiler (scripts/cap_cases.py). */
(function () {
  const root = document.getElementById('cap');
  if (!root || !window.CAP) return;
  const { cases, revision } = window.CAP;
  const code = document.getElementById('cap-program');
  const result = document.getElementById('cap-result');
  const buttons = [...root.querySelectorAll('[data-case]')];
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rev = document.getElementById('cap-rev');
  if (rev && revision) rev.textContent = revision;
  const show = (id) => {
    const c = cases.find((x) => x.id === id);
    if (!c) return;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.case === id)));
    code.innerHTML = c.program.replace(/\n$/, '').split('\n').map((l, i) => {
      const cls = i + 1 === c.line ? (c.accepted ? ' class="focus"' : ' class="error"') : '';
      return '<span' + cls + '><i>' + (i + 1) + '</i>' + highlight(l, false)[0] + '</span>';
    }).join('');
    result.className = 'c-result' + (c.accepted ? '' : ' bad');
    result.innerHTML = c.accepted
      ? '<span class="c-status">✓ Accepted</span> <span class="c-explain">' + esc(c.why) + '</span>'
      : '<span class="c-status">✗ Rejected</span> <span class="c-explain">' + esc(c.why) + '</span><code class="c-msg">' + esc(c.message) + '</code>';
  };
  const copy = root.querySelector('.c-copy');
  let current = cases[0];
  const showCase = show;
  buttons.forEach((b) => b.addEventListener('click', () => { current = cases.find((x) => x.id === b.dataset.case); showCase(b.dataset.case); }));
  if (copy && navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener('click', () => navigator.clipboard.writeText(current.program).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1200); }));
  }
  /* On a narrow screen the library is closed by default, so the experiment comes first. */
  const lib = document.querySelector('.c-lib');
  if (lib && window.matchMedia('(max-width: 62rem)').matches) lib.open = false;
  show('read');
})();
