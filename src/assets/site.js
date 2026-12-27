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

/* Home: the swap experiment. The page ships a default that needs no script; this makes it interactive. */
(function () {
  const root = document.getElementById('pair');
  if (!root || !window.PAIR) return;
  const { programs, errors, revision } = window.PAIR;
  const explanations = {
    reversed: "Same body. The signature now promises 'y first and 'x second. Both match.",
    plain_keep: 'Both inputs fit the declared result.',
    plain_swap: 'Both inputs have the same type. Either order works.',
    plain_twice: 'Item is copyable. You can use a twice and leave b unused.',
    linear_keep: 'Each input is consumed once, in the original order.',
    linear_swap: 'Both inputs are consumed once. Their types allow either order.',
    linear_twice: "The first a consumes it. There's no second a to return, and b is left over.",
    branded_keep: 'Each input is consumed once and both brands match their result slots.',
    branded_swap: "Both inputs are used once. The first slot requires 'x, but b carries 'y.",
    branded_twice: "The second slot requires 'y, but a carries 'x. This also tries to use a twice.",
  };
  const $ = (s) => root.querySelector(s);
  const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  let mode = 'linear', expr = 'swap', reversed = false, current;
  $('#pair-rev') && ($('#pair-rev').textContent = 'main ' + revision);
  root.querySelector('.x-return').hidden = false;
  root.querySelector('.x-copy').hidden = false;
  function show() {
    current = reversed ? 'reversed' : mode + '_' + expr;
    const bad = Boolean(errors[current]);
    const lines = programs[current].trimEnd().split('\n');
    const arrow = lines.findIndex((l) => l.trim().startsWith('->'));
    const mark = reversed ? arrow : lines.length - 2;
    $('#pair-program').innerHTML = lines.map((l, i) => {
      const h = esc(l).replace(/\b(forall|struct|fn|u32)\b/g, '<b>$1</b>').replace(/'[kxy]/g, '<i>$&</i>');
      return '<span class="' + (i === mark ? (bad ? 'error' : 'focus') : '') + '">' + h + '</span>';
    }).join('');
    const result = $('#pair-result');
    result.classList.toggle('bad', bad);
    result.querySelector('.x-status').textContent = bad ? '× Rejected' : '✓ Accepted';
    result.querySelector('.x-explain').textContent = explanations[current];
    const change = $('.x-change');
    change.hidden = !(mode === 'branded' && expr === 'swap');
    change.textContent = reversed ? 'Restore the original result type ↩' : 'Reverse the brands in the result type →';
    const diag = $('.x-diag');
    diag.hidden = !bad;
    $('#pair-error').textContent = errors[current] || '';
    root.querySelectorAll('[data-case]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.case === mode)));
    root.querySelectorAll('[data-return]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.return === expr)));
    $('.x-copy').textContent = 'Copy';
  }
  root.querySelectorAll('[data-case]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.case; reversed = false; show(); }));
  root.querySelectorAll('[data-return]').forEach((b) => b.addEventListener('click', () => { expr = b.dataset.return; reversed = false; show(); }));
  $('.x-change').addEventListener('click', () => {
    if (mode !== 'branded' || expr !== 'swap') return;
    reversed = !reversed; show();
  });
  $('.x-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(programs[current]); $('.x-copy').textContent = 'Copied'; }
    catch { $('.x-copy').textContent = 'Select text'; }
  });
  show();
})();

/* The chapter list is open on large screens and folded away on small ones, so the article comes first. */
document.querySelectorAll('.chapters').forEach((d) => {
  const small = matchMedia('(max-width: 62rem)');
  const fit = () => { d.open = !small.matches; };
  fit();
  small.addEventListener('change', fit);
});
