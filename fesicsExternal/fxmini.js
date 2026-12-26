/* 따라오는 실험 장면 (261226)
 *
 * 조작 칸까지 내려가면 실험 장면이 화면 밖으로 나가, 값을 바꿔도 무엇이 달라지는지 보이지 않는다.
 * 장면이 안 보이고 조작 칸이 보일 때만 장면을 작게 베껴 보여 준다.
 *  - 넓은 화면: 오른쪽 칸의 빈 곳. 평소에는 약간 흐리고, 값을 바꾸면 잠깐 또렷해진다.
 *  - 좁은 화면(한 줄 배치): 보이는 화면 맨 위에 얇은 띠. 흐리게 하지 않는다.
 * [접기]를 누르면 작은 단추만 남는다.
 *
 * 홈페이지 안에서는 실험 칸(iframe)이 내용 길이만큼 펼쳐지고 스크롤은 바깥 페이지가 하므로 position:fixed/sticky 가
 * 듣지 않는다. fxrun.js 처럼 IntersectionObserver 로 '지금 보이는 구간'을 재서 그 자리에 놓는다.
 *
 * 쓰는 법: <script src="/fesicsExternal/fxmini.js" defer></script> (labkit.js·fxrun.js 다음에 둔다)
 * 장면은 fxrun.js 가, 조작 칸은 labkit.js 가 찾아 준다. 빈 칸은 장면·조작 칸이 든 여러 열 배치에서 스스로 찾는다.
 * 선택: window.FX_MINI = {
 *   parts: [[x, y, w, h], …],   좁은 화면에서 장면을 나란히 놓을 조각(0~1 비율). 없으면 장면 전체
 *   caption: function () { return '지금 조건 한 줄'; }
 * }
 */
(function () {
  'use strict';
  if (window.__fxMini || typeof IntersectionObserver !== 'function') return;
  window.__fxMini = true;

  var cfg = window.FX_MINI || {};
  var KEY = 'fxMini:closed';
  var closed = false;
  try { closed = sessionStorage.getItem(KEY) === '1'; } catch (e) {}

  var scene, svg = false, side, box, cv, cap, btn, painted = 0;
  function kit() { return window.labKit && window.labKit.api; }
  var shown = false, strip = false, lastTop = null, lastBottom = null, litTimer = 0;

  function make(tag, cls, parent) {
    var e = document.createElement(tag);
    e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  function build() {
    var s = document.createElement('style');
    s.textContent =
      '.fxm{position:absolute;left:0;top:0;z-index:50;box-sizing:border-box;background:#fff;border:1px solid #c9d6d2;border-radius:14px;padding:8px;' +
      'box-shadow:0 6px 20px rgba(23,50,56,.16);opacity:0;visibility:hidden;transition:opacity .2s}' +
      /* 안 보일 때 자리를 남기면 실험 칸 높이보다 길어져 안쪽 스크롤이 생긴다(261227) */
      '.fxm:not(.show){display:none!important}' +
      '.fxm.show{opacity:.78;visibility:visible}' +
      '.fxm.show.lit,.fxm.show.strip,.fxm.show.closed,.fxm.show:hover,.fxm.show:focus-within{opacity:1}' +
      '.fxm-top{display:flex;align-items:center;gap:8px;margin-bottom:6px}' +
      '.fxm-cap{flex:1;min-width:0;font-size:14px;line-height:1.35;font-weight:700;color:#173238}' +
      '.fxm-btn{flex:none;min-height:32px;padding:4px 10px;border:1px solid #c9d6d2;border-radius:8px;background:#fff;color:#22707c;font:inherit;font-size:13px;font-weight:700;cursor:pointer}' +
      '.fxm-btn:hover{background:#f2fafa;border-color:#2f8f9d}' +
      '.fxm-pic{display:block;width:100%;border-radius:8px;overflow:hidden}.fxm-pic svg{display:block;width:100%!important;height:100%!important;max-width:none!important}' +
      '.fxm-cap{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;word-break:keep-all;overflow-wrap:anywhere}' +
      '.fxm.beside{display:flex;gap:10px;align-items:flex-start}.fxm.beside .fxm-pic{flex:none;order:0}.fxm.beside .fxm-top{order:1;flex:1;min-width:0;flex-direction:column;align-items:flex-start;gap:6px}.fxm.beside .fxm-cap{flex:none;max-width:100%}' +
      '.fxm.strip{border-radius:0 0 14px 14px;padding:6px 8px}.fxm.strip .fxm-top{margin-bottom:4px}.fxm.strip .fxm-cap{font-size:13px}' +
      '.fxm.closed{padding:0;border:0;background:none;box-shadow:none}.fxm.closed .fxm-pic,.fxm.closed .fxm-cap{display:none}' +
      '.fxm.closed .fxm-top{margin:0;justify-content:flex-end}.fxm.closed .fxm-btn{box-shadow:0 3px 10px rgba(23,50,56,.2)}' +
      '@media (prefers-reduced-motion:reduce){.fxm{transition:none}}';
    document.head.appendChild(s);
    /* lk-ui: 공통 도구(labkit·fxrun)가 실험의 조작 단추나 장면으로 잘못 알지 않게 한다 */
    box = make('div', 'lk-ui fxm', document.body);
    var top = make('div', 'fxm-top', box);
    cap = make('div', 'fxm-cap', top);
    btn = make('button', 'fxm-btn', top);
    btn.type = 'button';
    btn.addEventListener('click', function () {
      closed = !closed;
      try { sessionStorage.setItem(KEY, closed ? '1' : '0'); } catch (e) {}
      lastTop = null;
      measure();
    });
    cv = make(svg ? 'div' : 'canvas', 'fxm-pic', box);
    cv.setAttribute('aria-hidden', 'true');      /* 본 장면을 베낀 그림이라 읽어 주지 않는다 */
  }

  function parts() { return strip && cfg.parts ? cfg.parts : [[0, 0, 1, 1]]; }

  /* 폭 1 일 때의 높이. 조각은 같은 높이로 나란히 놓는다 */
  function ratio() {
    /* 그림판은 실제 그림 크기로 잰다. 화면에 놓인 크기로 재면 폭이 눌린 실험에서 오른쪽이 잘린다 */
    var r = svg ? scene.getBoundingClientRect() : scene, sum = 0;
    parts().forEach(function (p) { sum += (p[2] * r.width) / (p[3] * r.height); });
    return 1 / sum;
  }

  /* 지금 조건 한 줄: '물가 0.5 · 보는 방식 PPP' */
  function caption() {
    if (cfg.caption) return cfg.caption();
    var k = kit(), out = [];
    k.conditions().forEach(function (c) {
      if (out.length >= 4 || !c.name || !k.visible(c.node)) return;
      var v = '';
      if (c.range) {
        var row = c.node.closest('.ctrl, .ctl, label, div'), e = row && row.querySelector('.val, output, b span, b, [class*=val]');
        v = e && !e.closest('button') ? e.textContent.trim() : c.node.value;
        if (!/[0-9]/.test(v)) v = c.node.value;
      } else if (c.select) {
        v = (c.select.options[c.select.selectedIndex] || {}).text || '';
      } else if (c.radios) {
        var r = c.radios.filter(function (x) { return x.checked; })[0], l = r && r.closest('label');
        v = l ? l.textContent.trim() : '';
      } else {
        var on = c.seg.querySelector('[aria-pressed=true], [aria-checked=true], .on, .active, .sel, .selected');
        v = on ? k.optText(on) : '';
      }
      if (v && v.length <= 24) out.push(c.name + ' ' + v);
    });
    return out.join(' · ') || '실험 장면';
  }

  function paint() {
    if (!shown) return;
    if (!closed && svg) {
      if (Date.now() - painted > 150) {
        painted = Date.now();
        cv.textContent = '';
        cv.appendChild(scene.cloneNode(true)).removeAttribute('id');
      }
    } else if (!closed && scene.width > 1) {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d), x = 0;
      if (w > 0 && h > 0) {
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        var c = cv.getContext('2d');
        c.clearRect(0, 0, w, h);
        parts().forEach(function (p) {
          var sw = p[2] * scene.width, sh = p[3] * scene.height, pw = h * sw / sh;
          c.drawImage(scene, p[0] * scene.width, p[1] * scene.height, sw, sh, x, 0, pw, h);
          x += pw;
        });
      }
    }
    if (!closed) { var t = caption(); if (cap.textContent !== t) cap.textContent = t; }
    requestAnimationFrame(paint);
  }

  function hide() { shown = false; box.classList.remove('show'); }

  /* 보이는 조작 칸 전체가 차지하는 자리 */
  function controlRect() {
    var r = null;
    kit().conditions().forEach(function (c) {
      if (!kit().visible(c.node)) return;
      var q = c.node.getBoundingClientRect();
      r = r ? { top: Math.min(r.top, q.top), bottom: Math.max(r.bottom, q.bottom), left: Math.min(r.left, q.left), right: Math.max(r.right, q.right), node: r.node }
        : { top: q.top, bottom: q.bottom, left: q.left, right: q.right, node: c.node };
    });
    return r;
  }

  /* 여러 열로 나뉜 배치에서 조작 칸이 없는 열 */
  function freeColumn(ctl) {
    for (var e = scene; e.parentElement && e.parentElement !== document.documentElement; e = e.parentElement) {
      var er = e.getBoundingClientRect(), hit = null;
      [].forEach.call(e.parentElement.children, function (c) {
        if (hit || c === e || c.closest('.lk-ui') || !c.getClientRects().length) return;
        var r = c.getBoundingClientRect();
        if (r.width >= 200 && (r.left >= er.right - 4 || r.right <= er.left + 4)) hit = c;
      });
      if (hit) return hit.contains(ctl) ? e : hit;
    }
    return null;
  }

  function contentEnd(col) {
    var end = col.getBoundingClientRect().top, kids = [].filter.call(col.children, function (c) { return c.getClientRects().length && !c.closest('.fxm'); });
    if (!kids.length) return col.getBoundingClientRect().bottom;
    kids.forEach(function (c) { end = Math.max(end, c.getBoundingClientRect().bottom); });
    return end;
  }

  function place(top, bottom) {
    var cr = controlRect(), sr = scene.getBoundingClientRect();
    if (!cr || !sr.height || !sr.width || !svg && !(scene.width > 1 && scene.height > 1) || bottom - top < 260) { hide(); return; }
    var seen = Math.min(sr.bottom, bottom) - Math.max(sr.top, top);
    var ctl = Math.min(cr.bottom, bottom) - Math.max(cr.top, top);
    if (seen > sr.height * 0.35 || seen > (bottom - top) * 0.35 || ctl < Math.min(60, cr.bottom - cr.top)) { hide(); return; }

    side = freeColumn(cr.node);
    var room = side ? side.getBoundingClientRect() : null;
    strip = !(room && room.width >= 260 && (room.left >= cr.right - 4 || room.right <= cr.left + 4));
    var beside = strip && !cfg.parts && !closed;
    box.classList.toggle('strip', strip);
    box.classList.toggle('beside', beside);
    box.classList.toggle('closed', closed);
    btn.textContent = closed ? '실험 장면 보기' : '접기';
    btn.setAttribute('aria-expanded', String(!closed));

    var left, width, y;
    cv.style.width = '';
    if (strip) {
      left = Math.max(0, cr.left - 8); width = Math.min(document.documentElement.clientWidth - left, cr.right - cr.left + 16, 620); y = top;
      if (beside) cv.style.width = Math.round(Math.min(width * 0.62, (ratio() > 1.2 ? Math.min(240, (bottom - top) * 0.3) : Math.min(170, (bottom - top) * 0.26)) / ratio())) + 'px';
    } else {
      /* 빈 열에서 내용이 끝난 아래. 자리가 모자라면 내용 위에 작게 겹친다 */
      var from = Math.max(top, contentEnd(side)) + 12, high = bottom - from - 12;
      if (high < 240) { high = Math.min(320, (bottom - top) * 0.5); from = bottom - high - 12; }
      high = Math.min(high, 620);
      left = room.left; y = from;
      width = Math.min(room.width, Math.max(200, (high - 74) / ratio() + 18));
    }
    box.style.left = Math.round(left + window.pageXOffset) + 'px';
    box.style.top = Math.round(y + window.pageYOffset) + 'px';
    box.style.width = closed && !strip ? 'auto' : Math.round(width) + 'px';
    cv.style.aspectRatio = String(1 / ratio());
    box.classList.add('show');
    if (!shown) { shown = true; requestAnimationFrame(paint); }
  }

  function got(top, bottom) {
    /* 스크롤하는 동안에는 숨기고, 멈추면 새 자리에 놓는다(따라 움직이며 떨리지 않게) */
    var moving = lastTop !== null && Math.abs(top - lastTop) + Math.abs(bottom - lastBottom) > 3;
    lastTop = top; lastBottom = bottom;
    if (moving) hide(); else place(top, bottom);
  }

  function measure() {
    if (window.parent === window) {
      /* 실험만 따로 연 경우: 문서 위치로 움직임을 재되 자리는 화면 기준 */
      var y = window.pageYOffset, moved = lastTop !== null && Math.abs(y - lastTop) > 3;
      lastTop = y;
      if (moved) hide(); else place(0, window.innerHeight);
      return;
    }
    var io = new IntersectionObserver(function (es) {
      io.disconnect();
      var r = es[es.length - 1].intersectionRect;
      if (r.height > 0) got(Math.max(0, r.top), Math.min(window.innerHeight, r.bottom)); else hide();
    });
    io.observe(document.documentElement);
  }

  function lit(e) {
    if (box.contains(e.target)) return;
    box.classList.add('lit');
    clearTimeout(litTimer);
    litTimer = setTimeout(function () { box.classList.remove('lit'); }, 2500);
  }

  function init() {
    if (!kit() || !window.__fxRun || !window.__fxRun.findScene) return;
    scene = window.__fxRun.findScene();
    if (!scene || !kit().conditions().length) return;
    svg = scene.tagName.toLowerCase() === 'svg';
    build();
    document.addEventListener('input', lit, true);
    document.addEventListener('click', lit, true);
    setInterval(function () { if (!document.hidden) measure(); }, 120);
  }
  /* 실험이 조작 칸과 장면을 다 그린 뒤에 찾는다 */
  if (document.readyState === 'complete') init(); else window.addEventListener('load', init);
})();
