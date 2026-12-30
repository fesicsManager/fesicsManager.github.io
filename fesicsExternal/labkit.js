/* fesics 실험 공통 학습 도구 (labKit)
 * 1) 예측 → 관찰 → 설명: 실험 전에 예측을 한 줄 적고, 기록이 모이면 예측과 비교해 되돌아본다.
 * 2) 기록표 그래프·CSV: 기록이 쌓이는 표 아래에 [📊 그래프·CSV] — 두 열을 골라 점 그래프와 추세선, CSV 저장.
 * 3) 활동 요약: 예측·되돌아보기·기록 수·조작 수·활동 시간을 홈페이지(부모 창)에 postMessage 로 알린다.
 *    홈페이지가 로그인한 학생의 학습 기록(learning_events, kind lab_activity)으로 저장한다. 실험만 따로 열면 보내지 않는다.
 * 실험 HTML 에서는 <script src="../labkit.js" defer></script> 한 줄로 불러온다. 실험별 코드는 건드리지 않는다.
 */
(function () {
  'use strict';
  if (window.__labKit) return;
  window.__labKit = true;

  var LAB = decodeURIComponent(location.pathname).replace(/^.*fesicsExternal\//, '').replace(/^\//, '').replace(/\.html?$/, '');
  var KEY = 'labKit:' + LAB;
  var NEED = 3; // 되돌아보기를 여는 기록 수
  var NEED_ACTS = 8; // 기록표가 없는 실험은 조작 수로 대신한다
  var MAX_TEXT = 200;

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  var st = load(); // { predict, reflect:{match,why}, skip } — 브라우저에 남겨 다시 열어도 이어진다

  var session = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20);
  var act = { records: 0, interactions: 0, graph: false, csv: false, activeMs: 0, lastInput: 0, predict: null, reflect: null };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function isOurs(node) { return !!(node && node.closest && node.closest('.lk-ui')); }

  // ---------- 스타일 ----------
  function style() {
    var s = document.createElement('style');
    s.id = 'labKitStyle';
    s.textContent = [
      '.lk-ui{font-family:inherit;color:#1f2937;line-height:1.5;box-sizing:border-box;text-align:left}',
      '.lk-ui *{box-sizing:border-box}',
      /* 휴대폰: 기록 표처럼 넓은 내용이 실험 칸을 옆으로 밀어내지 않게 (표는 안에서 옆으로 넘겨 봄) */
      '.explore-grid>*,.two-col>*{min-width:0}',
      '.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}',
      '.lk-poe{margin:0 0 14px;padding:12px 14px;border:1px solid #f3d27a;background:#fffbea;border-radius:12px;font-size:15px}',
      '.lk-poe.lk-done{border-color:#a7dcb5;background:#f0fbf3}',
      '.lk-poe.lk-mini{padding:6px 10px;background:#fffdf3;font-size:14px}',
      '.lk-poe b.lk-t{display:block;font-size:16px;margin-bottom:4px}',
      '.lk-poe p{margin:2px 0 8px;color:#4b5563;font-size:14px}',
      '.lk-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
      '.lk-in{flex:1 1 220px;min-width:0;padding:8px 10px;border:1px solid #d1d5db;border-radius:8px;font:inherit;font-size:15px;background:#fff;color:#111}',
      '.lk-btn{padding:7px 12px;border:1px solid #d1d5db;border-radius:8px;background:#fff;color:#1f2937;font:inherit;font-size:14px;cursor:pointer;white-space:nowrap}',
      '.lk-btn:hover{background:#f3f4f6}',
      '.lk-btn.lk-main{background:#2563eb;border-color:#2563eb;color:#fff}',
      '.lk-btn.lk-main:hover{background:#1d4ed8}',
      '.lk-btn.lk-on{background:#1f2937;border-color:#1f2937;color:#fff}',
      '.lk-link{border:0;background:none;color:#2563eb;cursor:pointer;font:inherit;font-size:13px;padding:0 4px;text-decoration:underline}',
      '.lk-q{font-style:normal;background:#fff;border-radius:6px;padding:1px 6px;border:1px solid #eee}',
      '.lk-prog{font-size:13px;color:#6b7280}',
      '.lk-tools{margin:8px 0 4px;display:flex;gap:6px;flex-wrap:wrap}',
      '.lk-panel{margin:6px 0 12px;padding:10px;border:1px solid #dbe3ef;border-radius:12px;background:#f8fafc;font-size:14px}',
      '.lk-panel select{font:inherit;font-size:14px;padding:4px 6px;border:1px solid #cbd5e1;border-radius:6px;max-width:100%;background:#fff;color:#111}',
      '.lk-panel label{display:inline-flex;align-items:center;gap:4px;margin-right:8px}',
      '.lk-chips{flex-wrap:wrap;gap:6px;margin:6px 0 2px}',
      '.lk-chiplab{flex:1 0 100%;font-size:.92em;opacity:.8;margin-bottom:2px}',
      '.lk-chip{border-radius:999px;padding:6px 13px;font-size:.95em}',
      '.lk-cv{display:block;width:100%;height:auto;margin:8px 0 4px;background:#fff;border:1px solid #e5e7eb;border-radius:8px}',
      '.lk-fit{font-size:13px;color:#374151}',
      '.lk-note{font-size:12px;color:#6b7280}',
      '.lk-guide{margin:0 0 10px;padding:10px 14px;border:1px solid #bfdbfe;background:#eff6ff;border-radius:12px;font-size:15px}',
      '.lk-guide.lk-mini{padding:2px 6px;border:0;background:none}',
      '.lk-steps{margin:4px 0 0;padding-left:1.4em}',
      '.lk-steps li{margin:3px 0}',
      '@keyframes lkPulse{0%,100%{box-shadow:0 0 0 0 rgba(37,99,235,.0)}50%{box-shadow:0 0 0 6px rgba(37,99,235,.55)}}',
      '.lk-pulse{animation:lkPulse .65s ease-in-out 4;outline:2px solid #2563eb;outline-offset:2px;border-radius:6px}'
    ].join('\n');
    document.head.appendChild(s);
  }

  // ---------- 활동 요약 보내기 ----------
  var parentOrigin = '';
  try {
    var o = document.referrer ? new URL(document.referrer).origin : '';
    if (/^https:\/\/([a-z0-9-]+\.)*(fesics\.kr|simplesoft\.me)$/.test(o) || /^http:\/\/localhost(:\d+)?$/.test(o)) parentOrigin = o;
  } catch (e) {}
  var sendTimer = 0;
  function snapshot() {
    return {
      session: session,
      lab: LAB.slice(0, 160),
      records: act.records,
      interactions: act.interactions,
      elapsed_ms: Math.round(act.activeMs),
      graph: act.graph,
      csv: act.csv,
      predict: act.predict ? { text: act.predict } : null,
      reflect: act.reflect
    };
  }
  function send(now) {
    if (window.parent === window || !parentOrigin) return;
    clearTimeout(sendTimer);
    var go = function () {
      if (!act.interactions && !act.records && !act.predict) return; // 열기만 한 것은 보내지 않는다
      try { window.parent.postMessage({ src: 'fesics-lab', type: 'activity', activity: snapshot() }, parentOrigin); } catch (e) {}
    };
    if (now) go(); else sendTimer = setTimeout(go, 1500);
  }

  // 활동 시간: 화면이 보이고 마지막 조작 뒤 90초 안이면 5초씩 더한다
  setInterval(function () {
    if (document.visibilityState === 'visible' && act.lastInput && Date.now() - act.lastInput < 90000) act.activeMs += 5000;
  }, 5000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') send(true); });
  window.addEventListener('pagehide', function () { send(true); });

  function touched() {
    act.lastInput = Date.now();
    act.interactions++;
    if (act.interactions % 10 === 0) send();
    refreshPoe();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button, [role=tab], input[type=button], input[type=submit], input[type=radio], input[type=checkbox], canvas');
    if (b && !isOurs(b) && b.id !== 'fxSoundBtn') touched();
  }, true);
  var lastRange = 0;
  document.addEventListener('input', function (e) {
    if (isOurs(e.target) || e.target.type !== 'range') return;
    var now = Date.now();
    if (now - lastRange > 800) touched(); // 슬라이더 한 번 끌기 = 조작 1번
    lastRange = now;
  }, true);
  document.addEventListener('change', function (e) {
    if (!isOurs(e.target) && (e.target.tagName === 'SELECT' || e.target.type === 'number' || e.target.type === 'text')) touched();
  }, true);

  // ---------- 기록표 ----------
  var tables = []; // { table, tools, panel, rows }

  function headerCells(table) {
    var row = table.tHead && table.tHead.rows.length ? table.tHead.rows[table.tHead.rows.length - 1] : null;
    if (!row) {
      var first = table.rows[0];
      if (first && first.querySelector('th') && !first.querySelector('td')) row = first;
    }
    if (!row) return [];
    var out = [];
    for (var i = 0; i < row.cells.length; i++) {
      var span = row.cells[i].colSpan || 1;
      var t = (row.cells[i].innerText || row.cells[i].textContent || '').replace(/\s+/g, ' ').trim();
      for (var k = 0; k < span; k++) out.push(span > 1 ? t + ' ' + (k + 1) : t);
    }
    return out;
  }
  function dataRows(table) {
    var out = [];
    var bodies = table.tBodies;
    for (var b = 0; b < bodies.length; b++) {
      var rows = bodies[b].rows;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (!r.querySelector('td')) continue;
        if (r.cells.length === 1 && (r.cells[0].colSpan || 1) > 1) continue; // "아직 기록이 없습니다" 줄
        if (r.querySelector('.empty-row, .empty')) continue;
        var cells = [];
        for (var j = 0; j < r.cells.length; j++) cells.push((r.cells[j].innerText || r.cells[j].textContent || '').replace(/\s+/g, ' ').trim());
        out.push(cells);
      }
    }
    return out;
  }
  // '6.67 × 10⁻⁴' 를 컴퓨터가 읽는 '6.67e-4' 로 바꾼다.
  var SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function plainExp(text) {
    return String(text).replace(/(\d\s*[×x]\s*|^|[^\d.])10([⁻⁺]?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, function (all, head, sign, up) {
      var n = up.replace(/./g, function (c) { return SUP.indexOf(c); });
      return (/^\d/.test(head) ? head.charAt(0) : head + '1') + 'e' + (sign === '⁻' ? '-' : '') + n;
    });
  }
  function num(text) {
    var m = plainExp(text).replace(/[−–]/g, '-').match(/-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d*\.?\d+(?:[eE][-+]?\d+)?/);
    if (!m) return NaN;
    return parseFloat(m[0].replace(/,/g, ''));
  }
  function numericColumns(head, rows) {
    var n = Math.max(head.length, rows.reduce(function (a, r) { return Math.max(a, r.length); }, 0));
    var cols = [];
    for (var c = 0; c < n; c++) {
      var ok = 0;
      for (var i = 0; i < rows.length; i++) if (isFinite(num(rows[i][c]))) ok++;
      if (rows.length && ok / rows.length >= 0.8) cols.push(c);
    }
    return cols;
  }
  function isIndexCol(name) { return /^(#|no\.?|번호|순서|회|횟수|차례|시도)$/i.test(String(name).trim()); }

  function wrapOf(table) {
    var w = table.parentElement;
    if (w && /table|wrap|box|scroll/i.test(w.className || '') && w.children.length === 1) return w;
    return table;
  }

  function adopt(table) {
    for (var i = 0; i < tables.length; i++) if (tables[i].table === table) return tables[i];
    var t = { table: table, tools: null, panel: null, rows: 0, chosen: null };
    tables.push(t);
    var tools = el('div', 'lk-ui lk-tools');
    var gb = el('button', 'lk-btn', '📊 그래프·CSV');
    gb.type = 'button';
    gb.addEventListener('click', function () { togglePanel(t); });
    tools.appendChild(gb);
    tools.style.display = 'none';
    var w = wrapOf(table);
    w.parentNode.insertBefore(tools, w.nextSibling);
    t.tools = tools;
    return t;
  }

  function candidate(table) {
    if (!table || isOurs(table)) return false;
    if (table.closest('#fxPrinciple, .fx-principle')) return false;
    return !!table.tBodies.length;
  }

  var userTouchedAt = 0;
  document.addEventListener('pointerdown', function () { userTouchedAt = Date.now(); }, true);
  document.addEventListener('keydown', function () { userTouchedAt = Date.now(); }, true);

  function rescan() {
    var maxRows = 0;
    for (var i = 0; i < tables.length; i++) {
      var t = tables[i];
      if (!document.body.contains(t.table)) continue;
      var rows = dataRows(t.table);
      t.rows = rows.length;
      t.tools.style.display = rows.length >= 1 ? '' : 'none';
      if (t.counts && rows.length > maxRows) maxRows = rows.length;
      if (t.panel && t.panel.style.display !== 'none') drawPanel(t);
    }
    if (maxRows > act.records) { act.records = maxRows; send(); }
    refreshPoe();
  }
  var scanTimer = 0;
  function scheduleScan() { clearTimeout(scanTimer); scanTimer = setTimeout(rescan, 250); }

  function watchTables() {
    // 처음부터 id 붙은 tbody 가 있는 표(기록표 틀)는 바로 맡는다
    var all = document.querySelectorAll('table');
    for (var i = 0; i < all.length; i++) {
      if (candidate(all[i]) && all[i].querySelector('tbody[id]')) adopt(all[i]);
    }
    var ready = false;
    setTimeout(function () { ready = true; }, 800);
    new MutationObserver(function (list) {
      if (!ready) return;
      var hit = false;
      for (var k = 0; k < list.length; k++) {
        var m = list[k];
        if (isOurs(m.target)) continue;
        var tb = m.target.closest ? m.target.closest('table') : null;
        if (!tb) {
          // 표를 통째로 다시 그린 경우
          for (var j = 0; j < m.addedNodes.length; j++) {
            var n = m.addedNodes[j];
            if (n.nodeType === 1 && (n.tagName === 'TABLE' || n.querySelector)) {
              var found = n.tagName === 'TABLE' ? [n] : n.querySelectorAll('table');
              for (var q = 0; q < found.length; q++) if (candidate(found[q])) { adopt(found[q]); hit = true; }
            }
          }
          continue;
        }
        if (!candidate(tb)) continue;
        var t = adopt(tb);
        // 학생이 조작한 직후 늘어난 표만 '기록 수'로 센다(검증 탭 표 등 자동으로 그려지는 표는 빼려고)
        if (Date.now() - userTouchedAt < 3000) t.counts = true;
        hit = true;
      }
      if (hit) scheduleScan();
    }).observe(document.body, { childList: true, subtree: true });
    rescan();
  }

  // ---------- 그래프 패널 ----------
  function togglePanel(t) {
    if (!t.panel) {
      t.panel = el('div', 'lk-ui lk-panel');
      t.tools.parentNode.insertBefore(t.panel, t.tools.nextSibling);
      t.panel.style.display = 'none';
    }
    var open = t.panel.style.display === 'none';
    t.panel.style.display = open ? '' : 'none';
    if (open) {
      act.graph = true;
      send();
      drawPanel(t);
    }
  }

  function drawPanel(t) {
    var head = headerCells(t.table);
    var rows = dataRows(t.table);
    var cols = numericColumns(head, rows);
    var p = t.panel;
    p.innerHTML = '';
    var name = function (c) { return head[c] || (c + 1) + '번째 열'; };

    if (rows.length < 2 || cols.length < 2) {
      p.appendChild(el('div', 'lk-note', rows.length < 2
        ? '기록이 2개 이상 모이면 그래프를 그릴 수 있어요.'
        : '이 표에는 숫자로 된 열이 2개보다 적어 그래프 대신 CSV 로 받아 볼 수 있어요.'));
    } else {
      if (!t.chosen || cols.indexOf(t.chosen.x) < 0 || cols.indexOf(t.chosen.y) < 0) {
        var useful = cols.filter(function (c) { return !isIndexCol(name(c)); });
        if (useful.length < 2) useful = cols;
        t.chosen = { x: useful[0], y: useful[useful.length - 1], line: false };
      }
      var bar = el('div', 'lk-row');
      var pick = function (label, key) {
        var lb = el('label', null, label + ' ');
        var s = document.createElement('select');
        cols.forEach(function (c) {
          var op = el('option', null, name(c));
          op.value = c;
          if (c === t.chosen[key]) op.selected = true;
          s.appendChild(op);
        });
        s.addEventListener('change', function () { t.chosen[key] = +s.value; drawPanel(t); });
        lb.appendChild(s);
        return lb;
      };
      bar.appendChild(pick('가로축', 'x'));
      bar.appendChild(pick('세로축', 'y'));
      var lineLb = el('label');
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!t.chosen.line;
      cb.addEventListener('change', function () { t.chosen.line = cb.checked; drawPanel(t); });
      lineLb.appendChild(cb);
      lineLb.appendChild(document.createTextNode('점 잇기'));
      bar.appendChild(lineLb);
      p.appendChild(bar);

      var pts = [];
      rows.forEach(function (r) {
        var x = num(r[t.chosen.x]), y = num(r[t.chosen.y]);
        if (isFinite(x) && isFinite(y)) pts.push([x, y]);
      });
      var cv = el('canvas', 'lk-cv');
      p.appendChild(cv);
      var fit = el('div', 'lk-fit');
      p.appendChild(fit);
      plot(cv, pts, name(t.chosen.x), name(t.chosen.y), t.chosen.line, fit, isIndexCol(name(t.chosen.x)));
    }

    var tools = el('div', 'lk-row');
    tools.style.marginTop = '8px';
    var csv = el('button', 'lk-btn', '⬇ CSV 저장');
    csv.type = 'button';
    csv.addEventListener('click', function () { downloadCsv(head, rows); });
    tools.appendChild(csv);
    tools.appendChild(el('span', 'lk-note', '기록 ' + rows.length + '개 · 엑셀이나 구글 시트에서 열 수 있어요'));
    p.appendChild(tools);
  }

  function nice(v) {
    if (!isFinite(v)) return '';
    var a = Math.abs(v);
    if (a !== 0 && (a >= 1e5 || a < 1e-3)) return v.toExponential(2);
    return String(+v.toPrecision(4));
  }

  // 보기 좋은 눈금(1·2·5×10^k 간격). 0 에 가까우면 0 부터 시작한다.
  function ticks(lo, hi) {
    if (lo > 0 && lo < (hi - lo) * 0.5) lo = 0;
    if (hi < 0 && -hi < (hi - lo) * 0.5) hi = 0;
    if (hi === lo) { lo -= Math.abs(lo) * 0.1 || 1; hi += Math.abs(hi) * 0.1 || 1; }
    var raw = (hi - lo) / 5, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), f = raw / mag;
    var step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
    var out = [], a = Math.floor(lo / step + 1e-9) * step;
    for (var v = a; v < hi + step * 0.999; v += step) out.push(+v.toPrecision(12));
    if (out[out.length - 1] < hi) out.push(+(out[out.length - 1] + step).toPrecision(12));
    return out;
  }

  function plot(cv, pts, xName, yName, connect, fitBox, xIsIndex) {
    var W = Math.max(280, Math.min(640, (cv.parentNode.clientWidth || 600) - 4));
    var H = Math.round(W * 0.62);
    var dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.maxWidth = W + 'px';
    var g = cv.getContext('2d');
    g.scale(dpr, dpr);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    if (!pts.length) return;

    var L = 58, R = 14, T = 14, B = 44;
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var xt = ticks(Math.min.apply(null, xs), Math.max.apply(null, xs));
    var yt = ticks(Math.min.apply(null, ys), Math.max.apply(null, ys));
    var x0 = xt[0], x1 = xt[xt.length - 1], y0 = yt[0], y1 = yt[yt.length - 1];
    var sx = function (x) { return L + (x - x0) / (x1 - x0) * (W - L - R); };
    var sy = function (y) { return H - B - (y - y0) / (y1 - y0) * (H - T - B); };

    g.font = '11px sans-serif';
    g.strokeStyle = '#e5e7eb';
    g.fillStyle = '#6b7280';
    g.lineWidth = 1;
    xt.forEach(function (v) {
      g.beginPath(); g.moveTo(sx(v), T); g.lineTo(sx(v), H - B); g.stroke();
      g.textAlign = 'center'; g.fillText(nice(v), sx(v), H - B + 14);
    });
    yt.forEach(function (v) {
      g.beginPath(); g.moveTo(L, sy(v)); g.lineTo(W - R, sy(v)); g.stroke();
      g.textAlign = 'right'; g.fillText(nice(v), L - 4, sy(v) + 4);
    });
    g.strokeStyle = '#9ca3af';
    g.strokeRect(L, T, W - L - R, H - T - B);
    g.fillStyle = '#374151';
    g.font = '12px sans-serif';
    g.textAlign = 'center';
    g.fillText(xName, L + (W - L - R) / 2, H - 8);
    g.save();
    g.translate(13, T + (H - T - B) / 2);
    g.rotate(-Math.PI / 2);
    g.fillText(yName, 0, 0);
    g.restore();

    if (connect) {
      var sorted = pts.slice().sort(function (a, b) { return a[0] - b[0]; });
      g.strokeStyle = '#93c5fd';
      g.lineWidth = 2;
      g.beginPath();
      sorted.forEach(function (p, k) { if (k) g.lineTo(sx(p[0]), sy(p[1])); else g.moveTo(sx(p[0]), sy(p[1])); });
      g.stroke();
    }

    // 최소제곱 직선
    var n = pts.length, mx = 0, my = 0;
    pts.forEach(function (p) { mx += p[0]; my += p[1]; });
    mx /= n; my /= n;
    var sxx = 0, sxy = 0, syy = 0;
    pts.forEach(function (p) { sxx += (p[0] - mx) * (p[0] - mx); sxy += (p[0] - mx) * (p[1] - my); syy += (p[1] - my) * (p[1] - my); });
    if (xIsIndex) {
      fitBox.textContent = '가로축이 기록 순서예요. 바꾼 값(조건)을 가로축으로 고르면 관계를 볼 수 있어요.';
    } else if (n >= 2 && sxx > 0) {
      var a = sxy / sxx, b = my - a * mx;
      var r2 = syy > 0 ? (sxy * sxy) / (sxx * syy) : 1;
      g.strokeStyle = '#f97316';
      g.lineWidth = 1.5;
      g.setLineDash([6, 4]);
      g.beginPath();
      g.moveTo(sx(x0), sy(a * x0 + b));
      g.lineTo(sx(x1), sy(a * x1 + b));
      g.stroke();
      g.setLineDash([]);
      fitBox.textContent = '추세선(주황 점선): y = ' + nice(a) + 'x ' + (b < 0 ? '− ' + nice(-b) : '+ ' + nice(b)) +
        ' · 결정계수 R² = ' + r2.toFixed(2) + (r2 < 0.8 ? ' — 점들이 직선에서 많이 벗어나 있어요. 곡선 관계이거나 다른 요인이 있을 수 있어요.' : '');
    } else {
      fitBox.textContent = '가로축 값이 모두 같아 추세선을 그릴 수 없어요. 가로축 값을 바꿔 가며 기록해 보세요.';
    }

    g.fillStyle = '#2563eb';
    pts.forEach(function (p) { g.beginPath(); g.arc(sx(p[0]), sy(p[1]), 4, 0, Math.PI * 2); g.fill(); });
  }

  function downloadCsv(head, rows) {
    var q = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [];
    if (head.length) lines.push(head.map(q).join(','));
    rows.forEach(function (r) { lines.push(r.map(function (v) { return q(plainExp(v == null ? '' : v)); }).join(',')); });
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    var title = (document.querySelector('h1') || {}).textContent || LAB.split('/').pop();
    a.download = title.replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 60) + '_기록.csv';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    act.csv = true;
    send();
  }

  // ---------- 예측 → 관찰 → 설명 ----------
  var poe = null;
  var poeMode = '';
  var reflectPick = null;

  function hasRecordTable() { return tables.some(function (t) { return t.counts || t.table.querySelector('tbody[id]'); }); }
  function observed() {
    if (hasRecordTable()) return act.records >= NEED;
    return act.interactions >= NEED_ACTS;
  }

  function poeHost() {
    var sel = ['#tab-explore', '#panel-explore', '#panelA', '[data-panel="explore"]', '.tab-panel', 'section.panel', '.panel'];
    for (var i = 0; i < sel.length; i++) {
      var e = document.querySelector(sel[i]);
      // 일부 실험은 #tab-explore 가 패널이 아니라 탭 버튼이다 — 버튼 안에 넣지 않는다
      if (e && !e.closest('#fxPrinciple') && !e.closest('button, [role=tab]')) return { parent: e, before: e.firstChild };
    }
    var h1 = document.querySelector('h1');
    if (h1) {
      var head = h1.closest('header') || h1;
      var tabs = head.parentNode.querySelector('.tabs, [role=tablist]');
      var after = tabs && tabs.parentNode === head.parentNode ? tabs : head;
      return { parent: after.parentNode, before: after.nextSibling };
    }
    return { parent: document.body, before: document.body.firstChild };
  }

  function mountPoe() {
    poe = el('div', 'lk-ui lk-poe');
    poe.setAttribute('role', 'region');
    poe.setAttribute('aria-label', '예측하고 실험하기');
    var h = poeHost();
    h.parent.insertBefore(poe, h.before);
    refreshPoe(true);
  }

  function mode() {
    if (st.reflect && st.predict) return 'done';
    if (st.predict) return observed() ? 'reflect' : 'watch';
    return st.skip ? 'skipped' : 'ask';
  }

  function refreshPoe(force) {
    if (!poe) return;
    var m = mode();
    if (m === poeMode && !force) {
      if (m === 'watch') { var pg = poe.querySelector('.lk-prog'); if (pg) pg.textContent = progText(); }
      return;
    }
    // 입력 중인 칸이 있으면 화면을 다시 그리지 않는다
    if (!force && poe.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    poeMode = m;
    poe.innerHTML = '';
    poe.className = 'lk-ui lk-poe' + (m === 'done' ? ' lk-done' : '') + (m === 'skipped' ? ' lk-mini' : '');
    ({ ask: drawAsk, watch: drawWatch, reflect: drawReflect, done: drawDone, skipped: drawSkipped })[m]();
  }

  function progText() {
    return hasRecordTable()
      ? '기록 ' + Math.min(act.records, NEED) + ' / ' + NEED + '개 — 기록이 모이면 예측과 비교해 봐요.'
      : '실험을 더 해 보면 예측과 비교해 볼 수 있어요.';
  }

  // ---------- 이 실험에 맞는 예측 문장 만들기 ----------
  // 슬라이더 이름과 측정값 이름을 읽어 "A를 크게 하면 B는 ~" 문장을 짓는다.
  // 실험마다 화면 구조가 달라서 여러 방법으로 이름을 찾아본다. (261121)
  var SKIP_CTRL = /속도|배속|빠르기|확대|축소|줌|zoom|크게 보기|시간 흐름|재생|투명|밝기 조절/i;
  // 결과 이름으로 쓰면 말이 안 되는 표 머리글 (261125)
  var SKIP_RESULT = /^(번호|순서|회차|횟수|차례|이름|사람|구분|비고|항목|기록|측정한 사람|손)$/;
  // '크게 하면' 이 어울리지 않는 고르기식 조작 — 두루뭉술한 문장으로 내려간다 (261125)
  var SKIP_PICK = /고르|고를|선택|어느|무엇|누구|까(\s|$)|쓰면/;
  // '~는 커질 것 같아요' 의 주어로 쓰면 말이 안 되는 결과 이름 (261125)
  var SKIP_B = /같나|맞나|맞음|틀림|같음|같은|없음|있음|아니오|방식|방법|방향|대안|대상|종류|모드|부호|모양|상태|조건|자리|관계/;
  // 이름 안에 기호가 남아 있으면 말이 어색해진다 (261125)
  var BAD_CHAR = /[()[\]{}<>=×÷±←→∠√$—–−○●△□▲■°′″/\\|:：⁰-₟]/;
  // 결과 이름 자리에 들어온 '문장' (261125)
  var SENTENCE = /(세요|보자|봅시다|이면|으면|려면|해요|어요|아요|예요|네요|이다|습니다|겠다|인가|은가|는가)$/;

  // '1차 전류'·'2단 도르래'처럼 숫자가 이름의 일부인 것은 떼지 않는다 (261224)
  var ORDINAL = /^[0-9]{1,2}(차|단|종|형|번째)(?=[\s가-힣])/;
  function tidyName(t) {
    t = (t || '').replace(/\s+/g, ' ').trim();
    if (!ORDINAL.test(t)) t = t.replace(/^[0-9.\-+]+\s*/, '');
    // 차례를 나타내는 동그라미 숫자는 이름이 아니다 — '② 기울기' → '기울기' (261125)
    t = t.replace(/[①-⑳]/g, ' ').replace(/\s+/g, ' ').trim();
    // 괄호로 묶인 덧붙임은 어디에 있든 뺀다 — '위 선(바깥 꼬리) 길이' → '위 선 길이'
    for (var p = 0; p < 3 && /\([^()]*\)/.test(t); p++) t = t.replace(/\([^()]*\)/g, '');
    t = t.replace(/\s+/g, ' ').trim();
    // 끝에 붙은 값·단위·줄표를 더 남지 않을 때까지 떼어 낸다 (261125)
    for (var n = 0; n < 4; n++) {
      var before = t;
      // 끝에 붙은 값·단위 ('길이 12 cm'). 다만 '1행 1열' 처럼 차례를 세는 말은 이름의 일부다.
      if (!/[0-9]+\s*(행|열|번|번째|개|차|쪽|단계|항)$/.test(t)) {
        t = t.replace(/[-+]?[0-9][0-9.,]*\s*[^\s]{0,4}$/, '').trim();
      }
      t = t.replace(/[.,·:：=~\-–—]+$/, '').trim();                    // 끝에 붙은 문장 부호·줄표
      t = t.replace(/^의\s+/, '').replace(/\s*의$/, '').trim();        // 앞뒤에 남은 '의'
      if (t === before) break;
    }
    return t;
  }
  function isName(t) {
    return !!t && t.length >= 2 && t.length <= 16 && /[가-힣]/.test(t) &&
           (!/^[0-9]/.test(t) || ORDINAL.test(t)) && !SKIP_CTRL.test(t) && !BAD_CHAR.test(t) &&
           !/[a-zA-Z]\s+의(\s|$)/.test(t) &&   // 'a 의 x' 처럼 기호가 섞여 끊긴 이름
           !/^(에서|에게|으로|부터|까지)/.test(t) &&  // 조사로 시작 = 앞이 잘린 이름
           !/^[a-zA-Z]\s+(에서|에게|에|의|을|를|이|가)(\s|$)/.test(t) &&  // 'x 에 넣을 값' 처럼 잘린 이름
           !/(\S+)\s+\1\s+\1/.test(t);        // '값 값 값' 처럼 되풀이된 말
  }
  function nodeName(node, skipEl) {
    if (!node || node.nodeType !== 1) return '';
    var c = node.cloneNode(true);
    var junk = c.querySelectorAll('b, strong, output, input, select, button, [class*=val], [class*=num], [class*=unit]');
    for (var i = junk.length - 1; i >= 0; i--) junk[i].parentNode.removeChild(junk[i]);
    return tidyName(c.textContent);
  }
  function sliderName(r) {
    var t = tidyName(r.getAttribute('aria-label'));
    if (isName(t)) return t;
    if (r.id) {
      var lf = document.querySelector('label[for="' + r.id + '"]');
      if (lf) { t = nodeName(lf); if (isName(t)) return t; }
    }
    var node = r, up = 0;
    while (node && up < 4) {
      node = node.parentNode; up++;
      if (!node || node.nodeType !== 1) break;
      var lb = node.querySelector('label, .row, [class*=label], [class*=name], [class*=title]');
      if (lb) { t = nodeName(lb); if (isName(t)) return t; }
      var own = nodeName(node);
      if (isName(own)) return own;
    }
    var prev = r.previousElementSibling;
    while (prev) { t = nodeName(prev); if (isName(t)) return t; prev = prev.previousElementSibling; }
    return '';
  }
  // 조작하는 칸(슬라이더·고르기)의 이름들 — 이것들은 '결과'가 아니다 (261125)
  function controlNames() {
    var out = [];
    var ctrls = document.querySelectorAll('input[type=range], select');
    for (var i = 0; i < ctrls.length; i++) {
      if (isOurs(ctrls[i])) continue;
      var n = sliderName(ctrls[i]);
      if (n) out.push(n);
    }
    return out;
  }
  function clashes(t, list) {
    for (var i = 0; i < list.length; i++) {
      if (t === list[i] || t.indexOf(list[i]) >= 0 || list[i].indexOf(t) >= 0) return true;
    }
    return false;
  }
  function resultName(avoid) {
    // 결과는 읽은 값이 적히는 자리에서만 찾는다. 표 머리글은 조작 칸 이름이 섞여 있어 쓰지 않는다.
    var sels = ['.readout span', '[class*=readout] span', '.analysis-card span', '[class*=analysis] span',
                '[class*=stat] span', '[class*=result] span', '.measure span', '[class*=measure] span', 'dt'];
    var ctrl = controlNames();
    for (var i = 0; i < sels.length; i++) {
      var list = document.querySelectorAll(sels[i]);
      for (var k = 0; k < list.length; k++) {
        if (isOurs(list[k])) continue;
        var t = tidyName(list[k].textContent);
        if (!isName(t) || SKIP_RESULT.test(t) || SKIP_PICK.test(t) || SKIP_B.test(t) || SENTENCE.test(t)) continue;
        if (t === avoid || t.indexOf(avoid) >= 0 || avoid.indexOf(t) >= 0) continue;
        if (clashes(t, ctrl)) continue;
        return t;
      }
    }
    return '';
  }
  // 받침이 있으면 앞엣것, 없으면 뒤엣것
  // 끝 글자를 소리 내어 읽었을 때 받침이 있으면 앞엣것(을·은), 없으면 뒤엣것(를·는)
  var JONG_LETTER = /[lmnLMN]/;              // 엘·엠·엔
  var JONG_DIGIT = /[013678]/;               // 영·일·삼·육·칠·팔
  function josa(word, withJong, without) {
    var ch = word.charAt(word.length - 1);
    var c = word.charCodeAt(word.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return ((c - 0xAC00) % 28) ? withJong : without;
    if (/[a-zA-Z]/.test(ch)) return JONG_LETTER.test(ch) ? withJong : without;
    if (/[0-9]/.test(ch)) return JONG_DIGIT.test(ch) ? withJong : without;
    return without;
  }
  // 실험이 스스로 밝혀 둔 이름 — 외부 실험 틀(LAB)의 조작 칸(params)과 기록표 머리글(columns).
  // DOM 을 더듬어 찾는 것보다 정확하고, 실험을 돌리기 전에도 결과 이름을 알 수 있다 (261127 사용자: '결과' 말고 구체적으로)
  var SKIP_COUNT = /^(평균|합계|개수|모두)|(\s|^)수$|칸$|번째$/;   // '자료 수'·'평균 칸'은 결과 이름으로 어색하다
  // '어떻게 내리나요?' 처럼 묻는 말, '7번째 시행에…' 처럼 숫자로 시작하는 이름은 문장에 넣으면 어색하다 (261127)
  // 커진다·작아진다고 말할 수 없는 결과 이름 — 두루뭉술한 끝말로 내려간다 (261127)
  // 재어서 커지고 작아지는 이름인가 (머리글을 믿기 어려운 틀에서만 씨다)
  var QUANT = /(량|값|수치|거리|시간|높이|크기|세기|비|율|차|속력|속도|힘|온도|압력|에너지|점수|기울기|넓이|길이|무게|양|개수|지수|배율|농도|부피|질량|전압|전류|저항|밝기|각도|비율|확률|기간|횟수)$/;
  // 숙라이더로 만들었어도 '크게 한다'고 말할 수 없는 조작 칸 (261127)
  var CHOICEY = /방법|방식|종류|모드|모양|상태|대상|유형|위치|방향/;
  var NOT_SIZE = /(음|됨|임|함|판정|여부|가능|적중|성공|실패|모습|이용|대비|예상|나이대|차례|순서)$/;
  var ASK_LABEL = /[?？]$|나요|까요|할까|볼까/;
  function ctrlLabel(ctrl) {
    var row = ctrl.querySelector('.row');
    if (!row) return '';
    var raw = (row.textContent || '').trim();
    if (/^[0-9]/.test(raw) && !ORDINAL.test(raw)) return '';
    var t = nodeName(row);
    return ASK_LABEL.test(t) ? '' : t;
  }
  function optText(btn) {
    var c = btn.cloneNode(true);
    var sm = c.querySelectorAll('small, .val, [class*=val]');
    for (var i = sm.length - 1; i >= 0; i--) sm[i].parentNode.removeChild(sm[i]);
    // 단추 글귀는 '20명' 처럼 숫자가 뜻을 가지므로 앞 숫자를 지우지 않는다. 괄호 설명만 덜어 낸다
    var t = (c.textContent || '').replace(/\s+/g, ' ').trim();
    var cut = t.indexOf('(');
    if (cut >= 2) t = t.slice(0, cut).trim();
    return t;
  }
  // 고르기 단추 묶음의 이름 (틀이 다른 실험용)
  function segLabel(seg) {
    var node = seg, up = 0;
    while (node && up < 3) {
      var prev = node.previousElementSibling;
      while (prev) { var t = nodeName(prev); if (isName(t)) return t; prev = prev.previousElementSibling; }
      node = node.parentNode; up++;
      if (!node || node.nodeType !== 1) break;
    }
    return '';
  }
  // 이 실험에서 바꿀 수 있는 칸들 — 실험 틀이 달라도 찾도록 (261127)
  function controlList() {
    var out = [], i;
    var box = document.getElementById('controls');
    var rows = box && !isOurs(box) ? box.querySelectorAll('.ctrl') : [];
    if (rows.length) {
      for (i = 0; i < rows.length; i++) {
        var rng = rows[i].querySelector('input[type=range]'), sg = rows[i].querySelector('.seg');
        if (!rng && !sg) continue;
        out.push({ name: ctrlLabel(rows[i]), range: !!rng, seg: sg, node: rng || sg });
      }
      if (out.length) return out;
    }
    var rs = document.querySelectorAll('input[type=range]');
    for (i = 0; i < rs.length; i++) { if (!isOurs(rs[i])) out.push({ name: sliderName(rs[i]), range: true, seg: null, node: rs[i] }); }
    var gs = document.querySelectorAll('.seg, [role=radiogroup]');
    for (i = 0; i < gs.length; i++) {
      if (isOurs(gs[i]) || gs[i].querySelectorAll('button, [role=radio]').length < 2) continue;
      out.push({ name: segLabel(gs[i]), range: false, seg: gs[i], node: gs[i] });
    }
    return out;
  }
  // 바꿀 수 있는 조건 전부 — controlList 에 동그라미 고르기(radio)와 펼침 목록(select)을 더하고, 기호가 섞여 비어 있던 이름도 채운다 (261226)
  // 예측 문장은 이름을 까다롭게 골라야 해서 controlList 를 그대로 쓴다.
  function conditions() {
    var out = controlList(), names = {}, i;
    function loose(node) { var t = nodeName(node); return t.length <= 24 && !ASK_LABEL.test(t) ? t : ''; }
    out.forEach(function (c) {
      // '<b>친구 의견</b>' 처럼 굵은 글이 빠져 '축구하는' 에서 끊긴 이름은 굵은 글까지 넣어 다시 읽는다
      if (!c.range && /(는|은|을|를|의|에|한|할|던)$/.test(c.name)) {
        var row = c.node.parentNode.querySelector('.row'), full = row ? tidyName(row.textContent) : '';
        c.name = full && full !== c.name && full.length <= 24 ? full : '';
      }
      if (c.name || !c.range) return;
      var lb = c.node.id && document.querySelector('label[for="' + c.node.id + '"]') || c.node.closest('label');
      if (lb) c.name = loose(lb);
      if (!c.name || /[$\\]/.test(c.name)) c.name = tidyName((c.node.getAttribute('aria-label') || '').replace(/\$[^$]*\$/g, ' '));   // '에너지 $E$' → '에너지'
    });
    var rd = document.querySelectorAll('input[type=radio]');
    for (i = 0; i < rd.length; i++) {
      var r = rd[i];
      if (isOurs(r) || !r.name || names[r.name] || r.closest('.seg, [role=radiogroup]') && r.closest('.seg, [role=radiogroup]').querySelector('button')) continue;
      var all = Array.prototype.filter.call(rd, function (x) { return x.name === r.name; });
      names[r.name] = 1;
      if (all.length < 2) continue;
      var box = r.parentElement;
      while (box.parentElement && !box.contains(all[all.length - 1])) box = box.parentElement;
      var cap = box.querySelector('legend, :scope > span, :scope > b, :scope > .lbl');
      out.push({ name: (cap && !cap.contains(r) && loose(cap)) || segLabel(box), range: false, radios: all, node: box });
    }
    var ss = document.querySelectorAll('select');
    for (i = 0; i < ss.length; i++) if (!isOurs(ss[i]) && ss[i].options.length > 1) out.push({ name: sliderName(ss[i]), range: false, select: ss[i], node: ss[i] });
    return out;
  }
  // 기록표 머리글 — 실험을 돌리기 전에도 결과 이름을 알 수 있는 자리
  function headerNames() {
    var out = [], i, k, head = document.getElementById('recHead');
    if (head) { var h1 = head.querySelectorAll('th'); for (k = 0; k < h1.length; k++) out.push(tidyName(h1[k].textContent)); }
    if (out.length) return { names: out, curated: true };
    // 틀이 다른 실험: 기록표(tbody 에 id 가 붙은 표)의 머리글만 본다
    var ts = document.querySelectorAll('table');
    for (i = 0; i < ts.length; i++) {
      if (isOurs(ts[i]) || !ts[i].querySelector('tbody[id]')) continue;
      var tr = ts[i].querySelector('thead tr') || ts[i].querySelector('tr');
      if (!tr) continue;
      var th = tr.querySelectorAll('th');
      if (th.length < 2) continue;
      for (k = 0; k < th.length; k++) out.push(tidyName(th[k].textContent));
    }
    return { names: out, curated: false };
  }
  function labInfo() {
    try {
      var list = controlList().filter(function (c) { return usable(c.node); }), labels = [], i;
      if (!list.length) return null;
      for (i = 0; i < list.length; i++) if (list[i].name) labels.push(list[i].name);
      // 조작할 칸: 슬라이더를 먼저 보고, 없으면 고르기 단추를 쓴다
      var ctrl = null;
      for (var pass = 0; pass < 2 && !ctrl; pass++) {
        for (i = 0; i < list.length; i++) {
          if (pass === 0 ? !list[i].range : list[i].range) continue;
          if (!isName(list[i].name) || SKIP_PICK.test(list[i].name)) continue;
          ctrl = list[i];
          break;
        }
      }
      if (!ctrl) return null;
      // 결과 칸: 머리글 가운데 조작 칸과 겹치지 않는 것. 뒤쪽 칸일수록 결과에 가깝다
      var out = '', size = true, hd = headerNames(), heads = hd.names;
      for (i = 0; i < heads.length; i++) {
        var t = heads[i];
        if (!isName(t) || SKIP_RESULT.test(t) || SKIP_B.test(t) || SKIP_COUNT.test(t)) continue;
        // 머리글을 고르게 다듬어 둔 틀이 아니면, 재어서 커지고 작아지는 이름만 받는다 (261127)
        if (!hd.curated && !QUANT.test(t)) continue;
        if (clashes(t, labels)) continue;
        out = t;
        size = !NOT_SIZE.test(t);   // '맞음'·'판정' 같은 이름은 '커진다'고 말할 수 없다
      }
      return { ctrl: ctrl, out: out, size: size };
    } catch (e) { return null; }
  }
  // 받침이 없거나 ㄹ 받침이면 '로', 아니면 '으로'
  function roJosa(word) {
    var ch = word.charAt(word.length - 1), c = word.charCodeAt(word.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) { var j = (c - 0xAC00) % 28; return (j === 0 || j === 8) ? '로' : '으로'; }
    if (/[036]/.test(ch)) return '으로';              // 영·삼·육 — 받침이 있고 ㄹ 이 아니다
    if (/[a-zA-Z]/.test(ch)) return /[mnMN]/.test(ch) ? '으로' : '로';
    return '로';
  }
  // 고르기 단추에서 지금 고른 것 말고 다른 것 하나 (예: 투영법 → '등적')
  function otherOption(ctrl) {
    if (!ctrl.seg) return '';
    var bs = ctrl.seg.querySelectorAll('button'), opts = [], cur = 0;
    for (var i = 0; i < bs.length; i++) {
      var t = optText(bs[i]);
      opts.push(t && t.length <= 14 ? t : '');
      if (bs[i].getAttribute('aria-pressed') === 'true') cur = i;
    }
    var real = opts.filter(function (x) { return !!x; });
    if (real.length < 2) return '';
    for (var n = 1; n <= opts.length; n++) { var v = opts[(cur + n) % opts.length]; if (v) return v; }
    return '';
  }
  var TAIL_SIZE = ['커질 것 같아요', '작아질 것 같아요', '그대로일 것 같아요'];
  var TAIL_VAGUE = ['달라질 것 같아요', '비슷할 것 같아요', '반대가 될 것 같아요'];
  function predictIdeas() {
    try {
      // 실험이 직접 적어 둔 예측 문장이 있으면 그것 (window.labGuide.predict = { head, tails }) — 261230
      var own = window.labGuide && window.labGuide.predict;
      if (own) return { a: '', b: '', tails: own.tails, list: own.tails.map(function (t) { return own.head + ' ' + t; }) };
      // ① 실험이 알려 준 이름으로 — '공기 습도를 크게 하면 일교차는 …' (261127)
      var info = labInfo();
      if (info) {
        var A = info.ctrl.name, B = info.size ? info.out : '', head;
        var tailB = B ? B + josa(B, '은', '는') + ' ' : '';
        if (info.ctrl.range && !CHOICEY.test(A)) {
          head = A + josa(A, '을', '를') + ' 크게 하면 ' + (tailB || '결과도 ');
        } else {
          var opt = otherOption(info.ctrl);
          head = A + josa(A, '을', '를') + (opt ? " '" + opt + "'" + roJosa(opt) + ' 바꾸면 ' : ' 바꾸면 ') + (tailB || '결과가 ');
        }
        var t1 = (B || info.ctrl.range) ? TAIL_SIZE : TAIL_VAGUE;
        return { a: A, b: B, tails: t1, list: [head + t1[0], head + t1[1], head + t1[2]] };
      }
      // ② 틀을 모르는 실험은 화면을 더듬어 찾는다 (예전 방식)
      var rs = Array.prototype.filter.call(document.querySelectorAll('input[type=range]'),
        function (e) { return !isOurs(e) && usable(e); });
      var A2 = '';
      for (var i = 0; i < rs.length && !A2; i++) {
        var nm = sliderName(rs[i]);
        if (nm && !SKIP_PICK.test(nm)) A2 = nm;     // 고르기식 조작은 건너뛴다
      }
      var B2 = A2 ? resultName(A2) : '';
      // 이름을 못 찾아도 빈 칸으로 두지 않는다 — 점점 두루뭉술한 문장으로 내려간다 (261125)
      var head2, tails = TAIL_SIZE;
      if (A2 && B2) head2 = A2 + josa(A2, '을', '를') + ' 크게 하면 ' + B2 + josa(B2, '은', '는') + ' ';
      else if (A2) head2 = A2 + josa(A2, '을', '를') + ' 크게 하면 결과도 ';
      else if (rs.length) head2 = '값을 크게 하면 결과도 ';
      else {
        // 슬라이더가 없는 실험 — '크게 한다'는 말이 안 맞는다
        head2 = '바꿔 보면 결과가 ';
        tails = TAIL_VAGUE;
      }
      return {
        a: A2, b: B2, tails: tails,
        list: [head2 + tails[0], head2 + tails[1], head2 + tails[2]]
      };
    } catch (e) { return null; }
  }

  function textInput(placeholder, value) {
    var i = el('input', 'lk-in');
    i.type = 'text';
    i.maxLength = MAX_TEXT;
    i.placeholder = placeholder;
    if (value) i.value = value;
    return i;
  }
  function button(text, cls, fn) {
    var b = el('button', 'lk-btn' + (cls ? ' ' + cls : ''), text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }

  function drawAsk() {
    poe.appendChild(el('b', 'lk-t', '🤔 실험하기 전에 예측해 보세요'));
    poe.appendChild(el('p', null, '이 실험을 하면 어떤 결과가 나올까요? 생각을 한 줄로 적어 두면, 실험한 뒤 내 예측과 비교해 볼 수 있어요.'));
    var idea = predictIdeas();
    var row = el('div', 'lk-row');
    var inp = textInput('예: ○○을 크게 하면 △△도 커질 것 같아요',
                        st.predict || (idea ? idea.list[0] : ''));
    if (idea) {
      var chips = el('div', 'lk-row lk-chips');
      chips.appendChild(el('span', 'lk-chiplab', '이대로 저장해도 되고, 눌러서 바꿔도 돼요:'));
      idea.tails.forEach(function (nm, k) {
        chips.appendChild(button(nm, 'lk-chip', function () {
          inp.value = idea.list[k];
          inp.focus();
          inp.setSelectionRange(inp.value.length, inp.value.length);
        }));
      });
      poe.appendChild(chips);
    }
    var ok = function () {
      var v = inp.value.trim();
      if (!v) { inp.focus(); return; }
      st.predict = v.slice(0, MAX_TEXT);
      st.reflect = null;
      st.skip = false;
      act.predict = st.predict;
      act.reflect = null;
      save();
      send(true);
      refreshPoe(true);
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
    row.appendChild(inp);
    row.appendChild(button('예측 저장', 'lk-main', ok));
    row.appendChild(button('건너뛰기', '', function () { st.skip = true; save(); refreshPoe(true); }));
    poe.appendChild(row);
  }

  function quote(text) { return el('q', 'lk-q', text); }

  function drawWatch() {
    var row = el('div', 'lk-row');
    row.appendChild(el('span', null, '📝 내 예측:'));
    row.appendChild(quote(st.predict));
    row.appendChild(button('고치기', 'lk-link', function () { st.predict = null; save(); refreshPoe(true); }));
    poe.appendChild(row);
    poe.appendChild(el('div', 'lk-prog', progText()));
  }

  function drawReflect() {
    poe.appendChild(el('b', 'lk-t', '🔍 실험 결과가 내 예측과 맞았나요?'));
    var r0 = el('div', 'lk-row');
    r0.appendChild(el('span', null, '내 예측:'));
    r0.appendChild(quote(st.predict));
    poe.appendChild(r0);
    var picks = el('div', 'lk-row');
    picks.style.margin = '8px 0';
    var why = textInput('', '');
    var area = el('div', 'lk-row');
    area.style.display = reflectPick ? '' : 'none';
    [['yes', '맞았어요'], ['partly', '일부만 맞았어요'], ['no', '달랐어요']].forEach(function (c) {
      var b = button(c[1], reflectPick === c[0] ? 'lk-on' : '', function () {
        reflectPick = c[0];
        Array.prototype.forEach.call(picks.children, function (x) { x.classList.remove('lk-on'); });
        b.classList.add('lk-on');
        why.placeholder = c[0] === 'yes' ? '왜 그렇게 되는지 한 줄로 설명해 보세요' : '무엇이 달랐나요? 왜 그럴까요?';
        area.style.display = '';
        why.focus();
      });
      picks.appendChild(b);
    });
    poe.appendChild(picks);
    var done = function () {
      if (!reflectPick) return;
      st.reflect = { match: reflectPick, why: why.value.trim().slice(0, MAX_TEXT) || null };
      act.predict = st.predict;
      act.reflect = st.reflect;
      save();
      send(true);
      refreshPoe(true);
    };
    why.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(); });
    area.appendChild(why);
    area.appendChild(button('저장', 'lk-main', done));
    poe.appendChild(area);
  }

  function drawDone() {
    var label = { yes: '맞았어요', partly: '일부만 맞았어요', no: '달랐어요' }[st.reflect.match] || '';
    var row = el('div', 'lk-row');
    row.appendChild(el('span', null, '✅ 예측 → 관찰 → 설명 완료 ·'));
    row.appendChild(quote(st.predict));
    row.appendChild(el('span', null, '→ ' + label));
    poe.appendChild(row);
    if (st.reflect.why) {
      var r2 = el('div', 'lk-row');
      r2.appendChild(el('span', null, '💡'));
      r2.appendChild(el('span', null, st.reflect.why));
      poe.appendChild(r2);
    }
    poe.appendChild(button('새로 예측하기', 'lk-link', function () {
      st.predict = null; st.reflect = null; reflectPick = null; save(); refreshPoe(true);
    }));
  }

  function drawSkipped() {
    poe.appendChild(button('🤔 예측하고 실험하기', 'lk-link', function () { st.skip = false; save(); refreshPoe(true); }));
  }

  // ---------- 시작 안내: 이렇게 해 보세요 ----------
  // 처음 연 학생이 "뭘 해야 할지" 알도록 화면에 있는 조작(슬라이더·기록 버튼·기록표)을 찾아 3단계로 알려 준다.
  // 닫으면 실험마다 기억하고, 작은 [❔ 이렇게 해 보세요] 링크만 남긴다.
  var guide = null;

  function visible(e) { return !!(e && e.getClientRects().length); }
  // 학생이 쓸 수 있는 칸인가 — 숨겨 둔 칸을 보고 '슬라이더 2개를 움직이세요' 하던 것을 막는다 (261230)
  // 다른 탭 안에 있어 잠깐 안 보이는 것은 쓸 수 있는 칸이다. 액자째 숨어 있으면(모두 안 보임) 가리지 않는다.
  function usable(e) {
    return visible(e) || !visible(document.body) || !!e.closest('[id^="tab-"], [role=tabpanel], .tab-panel');
  }
  function controls() {
    var ranges = Array.prototype.filter.call(document.querySelectorAll('input[type=range]'), function (e) { return !isOurs(e) && usable(e); });
    var buttons = Array.prototype.filter.call(document.querySelectorAll('button'), function (b) { return !isOurs(b) && b.id !== 'fxSoundBtn' && usable(b); });
    var label = function (b) { return (b.textContent || '').replace(/\s+/g, ' ').trim(); };
    var rec = buttons.filter(function (b) { var t = label(b); return /기록/.test(t) && !/지우|삭제|초기화|보유/.test(t); })[0] || null;
    // 실행 버튼: ▶ 표시 → 시작·측정 같은 말 → '…확인하기' 순으로 찾는다(탭·힌트·안내 버튼은 뺀다)
    var cand = buttons.filter(function (b) {
      return b.getAttribute('role') !== 'tab' && !/tab|hint|nudge|toast/i.test(b.className + ' ' + b.id) && !/힌트|정답|지우|삭제|초기화|나중에/.test(label(b));
    });
    var find = function (re) { return cand.filter(function (b) { return re.test(label(b)); })[0] || null; };
    var run = find(/▶/) || find(/시작|실행|재생|측정|발사|떨어뜨|굴리|놓기|켜기|비춰|비추|쏘기|던지기/) || find(/확인하기$/);
    return { ranges: ranges, rec: rec, recText: rec ? label(rec) : '', run: run, runText: run ? label(run) : '' };
  }

  function guideSteps() {
    // 실험이 직접 적어 둔 안내 (window.labGuide.steps = [{ text, find }]) — 261230
    var own = window.labGuide && window.labGuide.steps;
    if (own) return own.map(function (s) { return { text: s.text, target: s.find ? document.querySelector(s.find) : null }; });
    var c = controls();
    var steps = [];
    if (c.ranges.length) steps.push({ text: '슬라이더' + (c.ranges.length > 1 ? ' ' + c.ranges.length + '개' : '') + '를 움직여 값을 바꿔 보세요.', target: c.ranges[0] });
    else if (c.run) steps.push({ text: '[' + c.runText + '] 버튼을 눌러 실험을 시작해 보세요.', target: c.run });
    else steps.push({ text: '화면의 버튼과 값을 바꿔 보며 무엇이 달라지는지 살펴보세요.', target: null });
    if (c.rec) steps.push({ text: '[' + c.recText + ']를 눌러 결과를 기록표에 모으세요. 값을 바꿀 때마다 한 번씩!', target: c.rec });
    else if (c.run && c.ranges.length) steps.push({ text: '[' + c.runText + ']를 눌러 결과를 확인하세요.', target: c.run });
    else steps.push({ text: '값을 바꿀 때마다 결과가 어떻게 달라지는지 관찰하세요.', target: null });
    var hasTable = hasRecordTable() || !!c.rec || !!document.querySelector('tbody[id]');
    steps.push({ text: hasTable ? '기록이 쌓이면 [📊 그래프·CSV]로 규칙을 찾아보세요.' : '바꾼 값과 결과 사이의 규칙을 한 문장으로 말해 보세요.', target: null });
    return steps;
  }

  function pulse(target) {
    if (!target) return;
    // 숨은 탭 안에 있으면 그 탭을 먼저 연다
    if (!visible(target)) {
      var panel = target.closest('[id^="tab-"], [role=tabpanel], .tab-panel, .panel');
      var id = panel && panel.id;
      var tab = id && document.querySelector('[data-tab="' + id.replace(/^tab-/, '') + '"], [aria-controls="' + id + '"], [data-target="#' + id + '"]');
      if (tab) tab.click();
    }
    try { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { target.scrollIntoView(); }
    target.classList.add('lk-pulse');
    setTimeout(function () { target.classList.remove('lk-pulse'); }, 2600);
  }

  function drawGuide() {
    guide.innerHTML = '';
    if (st.guide === 'closed') {
      guide.className = 'lk-ui lk-guide lk-mini';
      guide.appendChild(button('❔ 이렇게 해 보세요', 'lk-link', function () { st.guide = null; save(); drawGuide(); }));
      return;
    }
    guide.className = 'lk-ui lk-guide';
    var head = el('div', 'lk-row');
    head.appendChild(el('b', 'lk-t', '👋 이렇게 해 보세요'));
    var close = button('닫기', 'lk-link', function () { st.guide = 'closed'; save(); drawGuide(); });
    close.style.marginLeft = 'auto';
    head.appendChild(close);
    guide.appendChild(head);
    var ol = el('ol', 'lk-steps');
    guideSteps().forEach(function (s, i) {
      var li = el('li');
      li.appendChild(el('span', null, s.text));
      if (s.target) li.appendChild(button(i === 0 ? '어디요?' : '찾기', 'lk-link', function () { pulse(s.target); }));
      ol.appendChild(li);
    });
    guide.appendChild(ol);
  }

  function mountGuide() {
    guide = el('div', 'lk-ui lk-guide');
    guide.setAttribute('role', 'note');
    guide.setAttribute('aria-label', '실험 사용법');
    if (poe && poe.parentNode) poe.parentNode.insertBefore(guide, poe);
    else { var h = poeHost(); h.parent.insertBefore(guide, h.before); }
    drawGuide();
    // 기록표는 조금 뒤에 잡히므로(rescan) 한 번 더 그려 3단계 문구를 맞춘다
    setTimeout(function () { if (st.guide !== 'closed') drawGuide(); }, 900);
  }

  // ---------- 간단히 보기(?compact=1) ----------
  // 홈페이지 '가입 없이 3분 체험'처럼 다른 화면 안에 작게 넣을 때: 제목·설명 머리말과 예측·사용법 상자를 빼고
  // 실험 그림과 조작부터 보이게 한다(휴대폰에서 들어가자마자 실험이 보이게, 261117).
  var COMPACT = /[?&]compact=1(&|$)/.test(location.search);

  // 바깥 화면(홈페이지 체험)이 iframe 높이를 내용에 맞출 수 있게 문서 높이를 알린다.
  // 안 알리면 iframe 안쪽과 바깥쪽이 따로 굴러 휴대폰에서 스크롤이 두 개가 된다 (261126 사용자 지적).
  var lastHeight = 0;
  function sendHeight() {
    if (window.parent === window || !parentOrigin) return;
    var d = document.documentElement;
    var b = document.body;
    var h = Math.max(d ? d.scrollHeight : 0, b ? b.scrollHeight : 0, d ? d.offsetHeight : 0);
    if (!h || Math.abs(h - lastHeight) < 8) return;
    lastHeight = h;
    try { window.parent.postMessage({ src: 'fesics-lab', type: 'height', height: h }, parentOrigin); } catch (e) {}
  }
  function watchHeight() {
    sendHeight();
    window.addEventListener('load', sendHeight);
    window.addEventListener('resize', sendHeight);
    // 실험 그림·표가 늦게 잡히므로 한동안 지켜본다
    if (window.ResizeObserver && document.body) {
      try { new ResizeObserver(sendHeight).observe(document.body); } catch (e) {}
    }
    var n = 0;
    var t = setInterval(function () { sendHeight(); if (++n > 40) clearInterval(t); }, 500);
  }

  function hideHead() {
    var h1 = document.querySelector('h1');
    if (!h1 || h1.closest('#fxPrinciple')) return;
    var head = h1.closest('header');
    var gone = head || h1;
    if (head) head.style.display = 'none';
    else {
      // 머리말 상자가 없으면 제목과 바로 뒤 설명 한 줄만
      h1.style.display = 'none';
      var next = h1.nextElementSibling;
      if (next && next.tagName === 'P') next.style.display = 'none';
    }
    // 오른쪽 위 소리 버튼이 탭 줄을 덮지 않게 그 자리만큼 비워 둔다
    var gap = el('div', 'lk-ui');
    gap.style.height = '40px';
    gone.parentNode.insertBefore(gap, gone);
  }

  function init() {
    style();
    if (COMPACT) {
      hideHead();
      watchTables();
      watchHeight();
      return;
    }
    mountPoe();
    watchTables();
    mountGuide();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.labKit = {
    state: function () { return { st: st, act: snapshot(), tables: tables.length }; },
    // 추천 실험(fxtry.js)·따라오는 장면(fxmini.js)이 같은 이름 찾기를 쓴다
    api: { compact: COMPACT, conditions: conditions, optText: optText, isName: isName, tidyName: tidyName, skipPick: SKIP_PICK, visible: visible,
      tables: function () { return tables.map(function (t) { return t.table; }); } }
  };
})();
