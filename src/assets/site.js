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
      return '<span' + cls + '><i>' + (i + 1) + '</i>' + esc(l) + '</span>';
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
