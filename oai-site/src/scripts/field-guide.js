// Keep the entire field guide usable from one file, including offline.
(() => {
  const get = id => document.getElementById(id);
  const query = get('query'), only = get('only');
  const slots = Array.from(document.querySelectorAll('[data-slot]'));
  const normalize = s => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const rows = Array.from(document.querySelectorAll('li[data-key]'), item => {
    const { key, start, end } = item.dataset;
    const button = item.querySelector('.pin');
    const field = selector => item.querySelector(selector).textContent;
    return {
      key, start: Number(start), end: Number(end), item, button,
      clash: item.querySelector('.clash'),
      text: normalize(['.title', '.speaker', '.description', '.attend'].map(field).join(' ')),
      lines: ['.timing', '.title', '.speaker', '.description', '.attend'].map(field)
    };
  });
  let slot = '', pins = new Set(), included = [];

  function update() {
    const terms = normalize(query.value).split(/\s+/);
    const selected = rows.filter(row => pins.has(row.key));
    const visible = [];
    let simultaneous = 0;
    for (const row of rows) {
      const pinned = pins.has(row.key);
      const matches = (!slot || row.start === Number(slot)) && (!only.checked || pinned)
        && terms.every(term => row.text.includes(term));
      if (matches) visible.push(row);
      row.item.hidden = !matches;
      row.item.classList.toggle('printable', pins.size ? pinned : matches);
      row.button.setAttribute('aria-pressed', String(pinned));
      row.button.textContent = pinned ? '✓ Pin' : '+ Pin';
      const overlap = pinned && selected.some(other =>
        row !== other && row.start < other.end && other.start < row.end);
      row.clash.hidden = !overlap;
      if (overlap) simultaneous++;
    }
    included = selected.length ? selected : visible;
    get('count').textContent = visible.length + ' shown · ' + selected.length + ' pinned';
    get('conflicts').textContent = simultaneous ? simultaneous + ' pinned workshops overlap in time.' : '';
    get('edition').textContent = included.length + (selected.length ? ' pinned' : ' in view');
    get('save').disabled = get('print').disabled = !included.length;
    get('empty').hidden = visible.length !== 0;
    for (const button of slots) button.setAttribute('aria-pressed', String(button.dataset.slot === slot));
  }

  function restore() {
    const ids = new Set(new URLSearchParams(location.hash.slice(1)).getAll('pin'));
    pins = new Set(rows.filter(row => ids.has(row.key)).map(row => row.key));
    update();
  }

  for (const row of rows) {
    row.button.hidden = false;
    row.button.addEventListener('click', () => {
      const previous = rows.filter(r => !r.item.hidden);
      const index = previous.indexOf(row);
      if (pins.has(row.key)) pins.delete(row.key);
      else pins.add(row.key);
      const params = new URLSearchParams();
      for (const id of pins) params.append('pin', id);
      try { history.replaceState(null, '', '#' + params.toString()); }
      catch { /* Some file viewers disable history. Pins still work in this view. */ }
      update();
      if (row.item.hidden) (previous[index + 1]?.button || previous[index - 1]?.button || only).focus();
    });
  }
  for (const button of slots) button.addEventListener('click', () => {
    slot = button.dataset.slot;
    update();
  });
  query.addEventListener('input', update);
  only.addEventListener('change', update);
  get('reset').addEventListener('click', () => {
    query.value = slot = '';
    only.checked = false;
    update();
    query.focus();
  });
  get('save').addEventListener('click', () => {
    const lines = [document.title, get('date').textContent, get('conflicts').textContent];
    for (const row of included) lines.push('', ...row.lines);
    const url = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], {type: 'text/plain;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Atlanta-workshops.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  });
  get('print').addEventListener('click', () => window.print());
  document.querySelector('.jump').addEventListener('click', event => {
    event.preventDefault();
    get('sessions').focus();
    get('sessions').scrollIntoView();
  });
  window.addEventListener('hashchange', restore);
  window.addEventListener('pageshow', restore);
  restore();
  get('tools').hidden = false;
})();
