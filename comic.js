'use strict';
// comic.js: reads strips.txt, turns it into strips, and shows one at a time.
//
// strips.txt, in short:
//   a title line, then one line per thing said:   Spike: ...   Bun (stage direction): ...   Pony: ...   (Brush: still works for Spike)
//   Bun's children speak as   Baby Bun: ...   (her daughter, at bedtime)   and   Baby Bun 2: ...   (her son);   a dog speaks as   Dog: ...
//   optional lines:   Source: ...   (the small grey credit)      Scene: clock on the wall   (or: sun in the sky, cosy fire)
//                     Held: ...     (keeps the strip's number but does not show it yet)
//   a blank line between strips. Lines starting with # are ignored. Strips are numbered in file order.
//   In a line, *this* is set in italics and ~~this~~ is struck through.
(function () {
  // What a stage direction makes the drawing do. First match wins. Anything else is printed as a small stage note.
  const ACTS = [[/(blade|knife|dagger).*cup|cup.*(blade|knife|dagger)/i, 'bladecup'], [/trap.*(blade|knife|dagger)|(blade|knife|dagger).*trap/i, 'trapblade'], [/monocle/i, 'monocle'], [/martini/i, 'martini'], [/\btv\b|television/i, 'tv'], [/\beat(ing|s)?\b/i, 'eat'],
    [/arms (sky|up)/i, 'up'], [/drool/i, 'drool'], [/tongue/i, 'tongue'], [/insignia|chain of office/i, 'insignia'], [/\btray\b/i, 'tray'],
    [/mouth ?full/i, 'mouthfull'], [/grin/i, 'grin'], [/heart/i, 'hearts'], [/periodic table/i, 'table'], [/\bhat\b/i, 'hat'], [/dishwasher/i, 'dishwasher'], [/ak.?47|kalashnikov|rifle|\bgun\b/i, 'rifle'], [/kitten/i, 'kitten'], [/cross(es|ed|ing)? (out|off)/i, 'list'], [/\bexited\b|walk(s|ed|ing)? (off|away)|call(s|ing)? after/i, 'calling'], [/sit(s|ting)? on .*\bbed\b/i, 'bedsit'], [/(look|peek|peer)(s|ing)? (a)?round (the |her |his )?door/i, 'peek'], [/\bloom(s|ed|ing)?\b/i, 'loom'], [/vacuum|hoover/i, 'vacuum'], [/\b(a)?round (the |a )?corner\b/i, 'corner'], [/out of shot|rac(es|ed|ing) off|(runs?|running|bounds?|bounding) off/i, 'offshot'], [/\bread(s|ing)\b/i, 'read']];
  const FX = [[/conker/i, 'conkers'], [/\bdim|gone dark|gloom/i, 'dim']];
  const first = (list, d) => { for (const [rx, v] of list) if (rx.test(d)) return v; return ''; };
  const SPEAKER = /^(baby ?bun ?2|baby ?bun|brush|spike|bun|pony|dog)\s*(?:\(([^):]*)\)?)?\s*:\s*(.*)$/i;   // forgiving about a missing ")"
  // For a list being crossed out: the heading is whatever the direction has in quotes, and the entry is what comes after "crosses out".
  const listOf = (dir) => { const t = /[“"]([^”"]+)[”"]/.exec(dir), e = /cross\w*\s+(?:out|off)\s+(.+?)\s+(?:in|on|from|off)\s+(?:her|his|their|the|a|an|my)\b/i.exec(dir); return { title: t ? t[1].trim() : '', struck: e ? e[1].trim() : '' }; };
  const WHO = { spike: 'brush', 'baby bun': 'babybun', 'baby bun 2': 'babybun2', 'baby bun2': 'babybun2', 'babybun 2': 'babybun2' };   // Spike was called Brush at first; the drawing code still knows him as brush

  function parse(text) {
    const strips = [];
    let cur = null;
    const end = () => { if (cur) { strips.push(cur); cur = null; } };
    for (const raw of text.replace(/\r/g, '').split('\n')) {
      const line = raw.trim();
      if (line.startsWith('#')) continue;
      if (!line) { end(); continue; }
      let m = SPEAKER.exec(line);
      if (!cur) {
        cur = { title: m ? '' : line, beats: [], scene: {}, credit: '', held: false };
        if (!m) continue;
      }
      if (m) {
        const dir = (m[2] || '').replace(/[\s_]+$/, '').trim();
        const name = m[1].toLowerCase().replace(/\s+/g, ' ');
        const beat = { who: WHO[name] || name, dir, act: first(ACTS, dir), fx: first(FX, dir), text: m[3].trim() };
        if (beat.act === 'list') beat.list = listOf(dir);
        if (beat.act === 'read') beat.book = dir.replace(/^.*?\bread(s|ing)\s+/i, '').trim();   // the title on the cover: the words after "reading"
        if (/mutter|under (his|her|their) breath|to (him|her|them)sel(f|ves)\b/i.test(dir)) beat.quiet = true;   // said under the breath: drawn smaller and greyer, on a broken speech line
        cur.beats.push(beat);
      } else if ((m = /^source\s*:\s*(.*)$/i.exec(line))) {
        cur.credit = cur.credit ? cur.credit + '. ' + m[1].trim() : m[1].trim();
      } else if ((m = /^scene\s*:\s*(.*)$/i.exec(line))) {
        if (/clock/i.test(m[1])) cur.scene.clock = true;
        if (/\bsun\b/i.test(m[1])) cur.scene.sun = true;
        if (/\btv\b|television/i.test(m[1])) cur.scene.tv = true;
        if (/\bfire\b|fireplace|fireside|hearth/i.test(m[1])) cur.scene.fire = true;
        if (/kitchen/i.test(m[1])) cur.scene.kitchen = true;
      } else if ((m = /^list\s*:\s*(.*)$/i.exec(line))) {
        cur.listItems = m[1].split(/\s*[,;]\s*/).filter(Boolean);   // what is written on a list in the strip, top to bottom
      } else if (/^held\b/i.test(line)) {
        cur.held = true;
      } else if (/^(note|check)\s*:/i.test(line)) {
        // a private-looking line: not shown on the page (it is still readable in the file itself)
      } else if (cur.beats.length) {
        const b = cur.beats[cur.beats.length - 1];   // a line with no name carries on what was being said
        b.text = (b.text + ' ' + line).trim();
      }
    }
    end();
    strips.forEach((s, i) => {
      s.no = i + 1;
      s.title = s.title.replace(/ ♪/g, '\u00a0♪').replace(/♥ /g, '♥\u00a0');   // keep the little signs with their words
      const cast = [];
      for (const b of s.beats) if (!cast.includes(b.who)) cast.push(b.who);
      if (cast.length === 1) cast.push(cast[0] !== 'brush' ? 'brush' : 'bun');
      s.cast = cast;
      if (cast.includes('babybun') && !s.scene.kitchen) s.scene.bedroom = true;   // Bun's small daughter is seen at bedtime, in her room, unless the strip says   Scene: kitchen
      if (s.beats.some((b) => b.act === 'tv')) s.scene.tv = true;
      if (s.beats.some((b) => b.act === 'table')) s.scene.table = true;   // a chart on the wall stays there
      if (s.beats.some((b) => b.act === 'vacuum')) s.scene.vacuum = true;   // so does a vacuum cleaner, once someone has been using it
      for (const b of s.beats) if (b.list && s.listItems) b.list.items = s.listItems;
      if (!s.beats.length) s.held = true;   // a title with nothing under it is not a strip yet
    });
    return strips;
  }
  // A strip's address is its number, then its title for the reader's benefit: #8-dimsun.
  // Only the number is read back, so a link still works after a retitle. The older #strip-8 form is still understood.
  const slug = (t) => t.replace(/~~.+?~~/g, ' ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’'*]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '');
  const numberIn = (hash) => { const m = /^(?:strip-)?(\d+)(?:-.*)?$/.exec(hash); return m ? +m[1] : 0; };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { parse, slug, numberIn }; return; }

  const $ = (id) => document.getElementById(id);
  const STYLE = 'pen';
  const state = { no: 0, view: 'strip' };
  let strips = [], shown = [];   // shown = the numbers a reader can see (held ones are skipped)

  const mark = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/~~(.+?)~~/g, '<s>$1</s>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  const plain = (t) => t.replace(/~~|\*/g, '');
  function readHash() {
    let h = location.hash.replace('#', '');
    try { h = decodeURIComponent(h); } catch (e) {}
    if (h === 'all') return { view: 'all' };
    const no = numberIn(h);
    return shown.includes(no) ? { view: 'strip', no } : null;
  }
  function setHash() {
    const s = strips[state.no - 1], name = s ? slug(s.title) : '';
    const want = state.view === 'all' ? '#all' : '#' + state.no + (name ? '-' + name : '');
    if (location.hash !== want) { try { history.replaceState(null, '', want); } catch (e) { location.hash = want; } }
  }
  function render() {
    const all = state.view === 'all';
    $('page').hidden = all; $('all').hidden = !all;
    if (!all) {
      const s = strips[state.no - 1], at = shown.indexOf(state.no);
      $('name').innerHTML = Draw.mark(30, 9) + '<span>Becky Sharp’s Diary</span>';
      $('no').textContent = 'No. ' + s.no;
      $('title').innerHTML = mark(s.title);
      $('strip').innerHTML = Draw.strip(s, STYLE);
      $('credit').hidden = !s.credit; $('credit').textContent = s.credit;
      $('prev').disabled = at === 0; $('next').disabled = at === shown.length - 1;
      document.title = (s.title ? plain(s.title) + ' · ' : '') + 'Becky Sharp’s Diary';
    } else document.title = 'All strips · Becky Sharp’s Diary';
    setHash();
  }
  function go(no) { state.view = 'strip'; state.no = no; render(); window.scrollTo(0, 0); }
  const step = (d) => { const at = shown.indexOf(state.no) + d; if (at >= 0 && at < shown.length) go(shown[at]); };

  $('prev').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  $('rand').addEventListener('click', () => { let n = state.no; while (shown.length > 1 && n === state.no) n = shown[Math.floor(Math.random() * shown.length)]; go(n); });
  $('all-link').addEventListener('click', () => { state.view = 'all'; render(); window.scrollTo(0, 0); });
  $('all-list').addEventListener('click', (e) => { const b = e.target.closest('button[data-no]'); if (b) go(+b.dataset.no); });
  addEventListener('keydown', (e) => {
    if (state.view !== 'strip' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1);
  });
  addEventListener('hashchange', () => { const h = readHash(); if (h) { Object.assign(state, h); render(); } else setHash(); });

  fetch('strips.txt', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then((text) => {
    strips = parse(text);
    shown = strips.filter((s) => !s.held).map((s) => s.no);
    if (!shown.length) throw new Error('no strips');
    $('all-list').innerHTML = shown.slice().reverse().map((no) => '<li><button type="button" data-no="' + no + '"><span class="n">' + no + '</span><span>' + (mark(strips[no - 1].title) || 'untitled') + '</span></button></li>').join('');
    $('name-all').innerHTML = Draw.mark(30, 9) + '<span>Becky Sharp’s Diary</span>';
    state.no = shown[shown.length - 1];   // open on the newest, like any diary
    const h = readHash(); if (h) Object.assign(state, h);
    render();
  }).catch(() => { $('title').textContent = 'The strips could not be loaded.'; });
})();
