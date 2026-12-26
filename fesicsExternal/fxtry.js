/* 추천 실험 (261226)
 *
 * 옵션이 많으면 무엇부터 해야 할지 알기 어렵다. 실험마다 조작 칸을 읽어 '한 가지만 바꾼 두 조건'을 짝지어 보여 준다.
 * 단추를 누르면 나머지 조건은 처음 값으로 돌리고, 그 값만 맞춘 뒤 바로 실행한다.
 * 두 조건을 다 해 보면 기록표에서 실제로 달라진 칸만 보여 준다(까닭이나 결론은 지어내지 않는다).
 *
 * 쓰는 법: <script src="/fesicsExternal/fxtry.js" data-hint="제작자가 쓴 추천 문장" defer></script>
 *   labkit.js·fxrun.js 다음에 둔다. data-hint 와 data-order(보여 줄 추천 이름을 | 로 이은 것)는 없어도 된다.
 *   저절로 못 고르는 실험은 data-pairs='[["이름", 조작 칸 번호, ①보기 번호, ②보기 번호, "①이름", "②이름"], …]' 로 짝을 직접 적는다.
 *   번호는 labKit.api.conditions() 와 그 보기의 차례(0부터), 슬라이더는 번호 대신 값. ①②이름은 없으면 실험에 적힌 글을 쓴다.
 *   실험이 직접 만든 추천 카드(id="tries")가 있으면 아무것도 하지 않는다.
 */
(function () {
  'use strict';
  if (window.__fxTry) return;
  var me = document.currentScript;
  var hint = (me && me.getAttribute('data-hint')) || '';
  var order = (me && me.getAttribute('data-order')) || '';      /* 보여 줄 추천의 이름 차례. 전수 검사(261226)에서 결과가 달라진 것부터 적고 실행되지 않은 것은 뺐다. '-' 는 추천 없음 */
  var pairs = (me && me.getAttribute('data-pairs')) || '';
  var MAX = 4;
  /* 정답·예상을 고르는 칸이나 보기 설정은 '조건'이 아니다 */
  var NOT_COND = /나의|내가|내 |예상|예측|짐작|추측|진단|정답|답|생각|판단|문제|배속|속도 조절|(^|\s)보기|표시|차례|순서|소리 (켜|끄)|[?？…]$/;
  var api = window.__fxTry = { tries: [], busy: false };
  var kit, run, rec, box, now = 0, base = [], rowsByState = {};

  function text(e) { return (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- 조작 칸 읽기·맞추기 ---------- */
  function options(c) { return c.radios || [].slice.call(c.select ? c.select.options : c.seg.querySelectorAll('button, [role=radio]')); }
  function optionName(o) {
    if (o.type === 'radio') { var l = o.closest('label') || document.querySelector('label[for="' + o.id + '"]'); return l ? text(l) : ''; }
    return o.tagName === 'OPTION' ? text(o) : kit.optText(o);
  }
  function pressed(b) { return b.type === 'radio' ? b.checked : b.tagName === 'OPTION' ? b.selected : b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-checked') === 'true' || /(^|\s)(on|active|sel|selected)(\s|$)/.test(b.className); }
  function read(c) {
    if (c.range) return c.node.value;
    var o = options(c), i;
    for (i = 0; i < o.length; i++) if (pressed(o[i])) return i;
    return -1;
  }
  function write(c, v) {
    if (read(c) === v || !kit.visible(c.node)) return;
    if (c.range) {
      c.node.value = v;
      c.node.dispatchEvent(new Event('input', { bubbles: true }));
      c.node.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (c.select) {
      c.select.selectedIndex = v;
      c.select.dispatchEvent(new Event('input', { bubbles: true }));
      c.select.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (v >= 0) { var b = options(c)[v]; if (b && !b.disabled) b.click(); }
  }

  function snap(c, part) {
    var lo = +c.node.min || 0, hi = c.node.max === '' ? 100 : +c.node.max, st = +c.node.step || 1;
    var d = (String(c.node.step).split('.')[1] || '').length, dl = (String(c.node.min).split('.')[1] || '').length;
    return (lo + Math.round((hi - lo) * part / st) * st).toFixed(Math.max(d, dl));
  }
  /* 지금 값 글자('0.5만 달러')에서 숫자만 바꿔 새 값의 이름을 만든다. 모양을 알 수 없으면 '작은 값 / 큰 값' */
  function valueName(c, v, fallback) {
    var row = c.node.closest('.ctrl, .ctl, label, div'), e = row && row.querySelector('.val, output, b, [class*=val]');
    if (e && e.closest('button')) e = null;
    var t = e ? text(e).replace(/\s*\([^()]*\)/g, '') : '',      /* '0.85배 (실제 그대로)' 의 괄호는 옛 값 설명이다 */
        m = t.match(/^([^0-9−-]*)([−-]?[0-9][0-9,.]*)(\s*[^0-9]*)$/);
    if (!m || Math.abs(+m[2].replace(/,/g, '').replace('−', '-') - +c.node.value) > 1e-9 || t.length > 16) return fallback;
    return m[1] + String(v).replace('-', '−') + m[3];
  }

  function build() {
    var list = kit.conditions().filter(function (c) { return kit.visible(c.node); });
    base = list.map(function (c) { return { c: c, v: read(c) }; });
    list.forEach(function (c) {
      if (api.tries.length >= MAX || c.node.disabled) return;
      if (!c.name || !c.range && !kit.isName(c.name) || kit.skipPick.test(c.name) || NOT_COND.test(c.name)) return;
      if (api.tries.some(function (t) { return t.name === c.name; })) return;
      var a, b, an, bn;
      if (c.range) {
        a = snap(c, 0.2); b = snap(c, 0.8);
        if (a === b) { a = snap(c, 0); b = snap(c, 1); }
        if (a === b) return;
        an = valueName(c, a, '작은 값'); bn = valueName(c, b, '큰 값');
      } else {
        var o = options(c);
        if (o.length < 2 || o.length > (c.select ? 40 : 8)) return;
        /* 지금 고른 것과 가장 먼 것을 견준다(정도가 다른 보기면 차이가 잘 드러난다) */
        a = Math.max(0, read(c)); b = a < o.length / 2 ? o.length - 1 : 0;
        if (a > b) { var q = a; a = b; b = q; }
        an = optionName(o[a]); bn = optionName(o[b]);
        if (!an || !bn || an === bn || an.length > 30 || bn.length > 30 || /켜기|끄기/.test(an + bn)) return;
      }
      api.tries.push({ name: c.name, c: c, side: [{ v: a, n: an }, { v: b, n: bn }] });
    });
  }

  /* 직접 적은 짝. 실험이 바뀌어 칸이나 보기가 없어졌으면 그 짝만 뺀다 */
  function buildPairs() {
    var all = kit.conditions();
    base = all.filter(function (c) { return kit.visible(c.node); }).map(function (c) { return { c: c, v: read(c) }; });
    JSON.parse(pairs).forEach(function (p) {
      var c = all[p[1]];
      if (!c || !kit.visible(c.node)) return;
      var side = [0, 1].map(function (i) {
        var v = p[2 + i], o = c.range ? null : options(c)[v];
        return { v: c.range ? String(v) : v, n: p[4 + i] || (c.range ? String(v) : o ? optionName(o) : '') };
      });
      if (side[0].n && side[1].n) api.tries.push({ name: p[0], c: c, side: side });
    });
  }

  /* 지금 조건을 한 줄로 — 이미 기록한 조건이라 새 줄이 안 생겼을 때 예전 줄을 찾는 열쇠 */
  function state() { return base.map(function (x) { return read(x.c); }).join('|'); }

  /* ---------- 기록표 ---------- */
  function table() {
    return kit.tables().filter(function (t) { return kit.visible(t) && !t.closest('#fxPrinciple') && t.querySelector('thead th, tr th'); })[0] || null;
  }
  function rows(t) {
    if (!t) return [];
    var n = t.querySelectorAll('thead th').length || t.querySelectorAll('tr:first-child th').length;
    return [].filter.call(t.querySelectorAll('tbody tr'), function (r) { return r.querySelectorAll('td').length === n; });
  }
  function cells(tr) { return [].map.call(tr.children, text); }
  var lastCount = 0;
  function watch() {
    var t = table(), r = rows(t);
    if (!r.length && lastCount) { rowsByState = {}; api.tries.forEach(function (x) { x.side.forEach(function (s) { s.done = false; s.row = null; }); }); if (!api.busy) draw(); }
    if (r.length > lastCount) rowsByState[state()] = cells(r[r.length - 1]);
    lastCount = r.length;
  }

  /* ---------- 해 보기 ---------- */
  function tryIt(t, i) {
    var s = t.side[i], asked = Date.now(), key;
    api.busy = true; draw();
    base.forEach(function (x) { if (x.c !== t.c) write(x.c, x.v); });
    write(t.c, s.v);
    setTimeout(function start() {
      watch();
      key = state();
      /* 앞 실험이 아직 움직이는 중이면 잠깐 기다린다. 이미 기록한 조건이라 꺼진 것이면 그 기록을 쓴다 */
      if (run && run.disabled && !rowsByState[key] && Date.now() - asked < 5000) { setTimeout(start, 150); return; }
      go(s, key, !!run && !run.disabled);
    }, 60);
  }
  /* 끝났는지는 실행 단추만 보고 정하지 않는다. 값을 바꿀 때까지 실행 단추를 꺼 두는 실험이 200개가 넘어,
     단추가 켜지기만 기다리면 카드가 30초씩 잠겼다(261227). 기록이 남으면 끝난 것이다. */
  function go(s, key, went) {
    var began = Date.now(), count = lastCount, wasBusy = false, saved = 0, rose = 0;
    if (went) run.click(); else window.__fxRun.goTo(window.__fxRun.findScene());
    var timer = setInterval(function () {
      var now = Date.now(), spent = now - began, over;
      if (went && run.disabled) wasBusy = true;
      try { watch(); } catch (e) {}
      if (lastCount > count && !rose) rose = now;
      var idle = !went || !run.disabled || !!rec && !rec.disabled;
      /* 결과를 [기록하기] 로 따로 남기는 실험은 이어서 기록까지 한다 */
      if (idle && !saved && !rose && spent > 500 && (!went || wasBusy || spent > 2500) && rec && !rec.disabled && kit.visible(rec)) { saved = now; rec.click(); return; }
      if (rose) over = idle || now - rose > 1200;
      else if (saved) over = now - saved > 700;
      else if (!went) over = spent > 600;
      else over = wasBusy && idle && spent > 900 || spent > (wasBusy ? 15000 : 4000);
      if (!over) return;
      clearInterval(timer);
      var r = rows(table());
      s.done = true; s.row = rose && r.length ? cells(r[r.length - 1]) : rowsByState[key] || null;
      api.busy = false; draw();
    }, 150);
  }

  /* 두 기록에서 달라진 칸. 줄 번호와 방금 바꾼 조건 자체는 뺀다 */
  function changed(t) {
    var a = t.side[0].row, b = t.side[1].row, tb = table();
    if (!a || !b || !tb) return null;
    var head = [].map.call(tb.querySelectorAll('thead th'), text), out = [];
    if (head.length !== a.length || a.length !== b.length) return null;
    var names = base.map(function (x) { return x.c.name; });
    head.forEach(function (h, i) {
      var n = kit.tidyName(h) || h;
      if (/^(#|no\.?|번호|순서|회차?|차례)$/i.test(h) || a[i] === b[i] || a[i].length > 40 || b[i].length > 40) return;
      if (names.some(function (q) { return q && (q === n || q.indexOf(n) >= 0 || n.indexOf(q) >= 0); })) return;
      if (t.side[0].n === a[i] && t.side[1].n === b[i]) return;
      out.push({ h: h, a: a[i], b: b[i] });
    });
    return out;
  }

  /* ---------- 카드 ---------- */
  function style() {
    var s = document.createElement('style');
    s.textContent =
      '.fxt{box-sizing:border-box;grid-column:1/-1;flex:1 1 100%;width:100%;margin:0 0 14px;padding:13px 15px;border:2px solid #d98e3b;border-radius:14px;background:#fffaf2;color:#173238;font-size:16px;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere;text-align:left}' +
      '.fxt *{box-sizing:border-box}' +
      '.fxt-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}.fxt-top b{color:#8a5218}' +
      '.fxt-dots{display:flex;gap:6px}' +
      '.fxt button{font:inherit;color:#173238;cursor:pointer;margin:0;text-shadow:none;box-shadow:none}' +
      '.fxt-dots button{width:34px;height:34px;min-width:0;padding:0;border-radius:50%;border:2px solid #c9d6d2;background:#fff;font-size:15px;font-weight:700}' +
      '.fxt-dots button.ok{border-color:#2f8f9d;background:#e7f4f5;color:#22707c}.fxt-dots button.now{border-color:#a86825;background:#a86825;color:#fff}' +
      '.fxt-q{margin:8px 0;font-size:17px;font-weight:700}' +
      '.fxt-pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}' +
      '.fxt-pair button{display:block;width:100%;min-height:44px;padding:9px 12px;text-align:left;border:2px solid #d98e3b;border-radius:12px;background:#fff;line-height:1.4}' +
      '.fxt-pair button:hover:not(:disabled){background:#fff3df}.fxt-pair button.ok{border-color:#2f8f9d}' +
      '.fxt-pair b,.fxt-pair span{display:block}.fxt-pair span{font-size:14px;color:#4a636a}.fxt-pair .ok span{color:#22707c;font-weight:700}' +
      '.fxt button:disabled{opacity:.6;cursor:progress}.fxt button:focus-visible{outline:3px solid #2f8f9d;outline-offset:2px}' +
      '.fxt p{margin:9px 0 0;font-size:15px;color:#173238}.fxt ul{margin:6px 0 0;padding-left:1.2em;font-size:15px}.fxt li{margin:2px 0}' +
      '.fxt .fxt-next{margin-top:10px;padding:9px 15px;border:0;border-radius:10px;background:#22707c;color:#fff;font-weight:700}.fxt .fxt-next:hover{background:#2f8f9d}' +
      '.fxt-hint{padding-top:9px;border-top:1px dashed #e2c79f}';
    document.head.appendChild(s);
  }
  function done(t) { return t.side[0].done && t.side[1].done; }
  function draw() {
    var T = api.tries, t = T[now], dis = api.busy ? ' disabled' : '', h = '';
    h += '<div class="fxt-top"><b>👍 추천 실험' + (T.length > 1 ? ' ' + (now + 1) + ' / ' + T.length : '') + '</b>';
    if (T.length > 1) h += '<div class="fxt-dots">' + T.map(function (x, i) {
      return '<button type="button" data-go="' + i + '" class="' + (i === now ? 'now' : done(x) ? 'ok' : '') + '" aria-label="추천 실험 ' + (i + 1) + (done(x) ? ' (마침)' : '') + '"' + (i === now ? ' aria-current="step"' : '') + dis + '>' + (done(x) ? '✔' : i + 1) + '</button>';
    }).join('') + '</div>';
    h += '</div><div class="fxt-q">‘' + esc(t.name) + '’만 바꾸면 무엇이 달라질까요?</div><div class="fxt-pair">';
    t.side.forEach(function (s, i) {
      h += '<button type="button" data-try="' + i + '"' + (s.done ? ' class="ok"' : '') + dis + '><b>' + '①②'.charAt(i) + ' ' + esc(s.n) + '</b><span>' + (s.done ? '✔ 해 봤어요' : '눌러서 해 보기') + '</span></button>';
    });
    h += '</div><div aria-live="polite">';
    if (!done(t)) h += '<p>①과 ②를 차례로 눌러 결과를 견줘 보세요. 다른 조건은 처음 값으로 맞춰져요.</p>';
    else {
      var c = changed(t);
      if (c && c.length) h += '<p><b>기록에서 달라진 것</b> (① → ②)</p><ul>' + c.slice(0, 4).map(function (x) { return '<li>' + esc(x.h) + ': <b>' + esc(x.a) + '</b> → <b>' + esc(x.b) + '</b></li>'; }).join('') + '</ul>';
      else if (c) h += '<p>이번 두 기록에서는 결과가 똑같아요. 다른 값으로도 해 보세요.</p>';
      else h += '<p>①과 ②의 실험 장면과 결과가 어떻게 달랐는지 말해 보세요.</p>';
    }
    h += '</div>';
    if (done(t) && now < T.length - 1) h += '<button type="button" class="fxt-next" data-go="' + (now + 1) + '"' + dis + '>다음 추천 실험</button>';
    if (hint) h += '<p class="fxt-hint">💡 <b>더 해 보기</b> ' + esc(hint) + '</p>';
    box.innerHTML = h;
  }

  /* 조작 칸 바로 앞. 가로로 늘어놓은 줄 안에는 넣지 않는다 */
  function mount() {
    var nodes = base.map(function (x) { return x.c.node; }), scene = window.__fxRun.findScene(), e = nodes[0];
    while (e.parentElement && e.parentElement !== document.body) {
      var p = e.parentElement, cs = getComputedStyle(p);
      if (scene && p.contains(scene)) break;
      var all = nodes.every(function (n) { return p.contains(n); });
      var inRow = /flex/.test(cs.display) && !/column/.test(cs.flexDirection) || /^(LABEL|SPAN|P|FIELDSET)$/.test(p.tagName) ||
        /grid/.test(cs.display) && cs.gridTemplateColumns.split(' ').length > 1;
      if (all && !inRow) break;
      e = p;
    }
    box = document.createElement('div');
    box.className = 'lk-ui fxt';                 /* lk-ui: 공통 도구가 실험의 조작 단추로 잘못 알지 않게 한다 */
    box.setAttribute('role', 'region'); box.setAttribute('aria-label', '추천 실험');
    e.parentElement.insertBefore(box, e);
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b || b.disabled || api.busy) return;
      if (b.dataset.go) { now = +b.dataset.go; draw(); } else if (b.dataset.try) tryIt(api.tries[now], +b.dataset.try);
    });
  }

  function init() {
    kit = window.labKit && window.labKit.api;
    if (!kit || kit.compact || !window.__fxRun || !window.__fxRun.findScene || document.getElementById('tries') || order === '-') return;
    if (pairs) buildPairs(); else build();
    if (!api.tries.length) return;
    if (order && !pairs) {
      var picked = order.split('|').map(function (n) { return api.tries.filter(function (t) { return t.name === n; })[0]; }).filter(Boolean);
      if (picked.length) api.tries = picked;
    }
    run = [].filter.call(document.querySelectorAll('button'), function (b) { return kit.visible(b) && window.__fxRun.isRun(b) && !/되돌|초기화|리셋|처음으로|철심|잔상/.test(text(b)); })[0] || null;
    rec = [].filter.call(document.querySelectorAll('button'), function (b) {
      return b !== run && kit.visible(b) && !b.closest('.lk-ui, .tabs, [role=tablist]') && /기록/.test(text(b)) && !/지우|삭제|초기|비우|모두|전체|보기|복사|CSV/.test(text(b));
    })[0] || null;
    api.run = run;
    style(); mount(); draw();
    setInterval(function () { if (!api.busy && !document.hidden) watch(); }, 400);
  }
  if (document.readyState === 'complete') init(); else window.addEventListener('load', init);
})();
