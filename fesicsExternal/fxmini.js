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
 * 쓰는 법: <script src="/fesicsExternal/fxmini.js" defer></script>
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

  var scene, controls, side, box, cv, cap, btn;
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
      '.fxm{position:absolute;z-index:50;box-sizing:border-box;background:#fff;border:1px solid #c9d6d2;border-radius:14px;padding:8px;' +
      'box-shadow:0 6px 20px rgba(23,50,56,.16);opacity:0;visibility:hidden;transition:opacity .2s}' +
      '.fxm.show{opacity:.78;visibility:visible}' +
      '.fxm.show.lit,.fxm.show.strip,.fxm.show.closed,.fxm.show:hover,.fxm.show:focus-within{opacity:1}' +
      '.fxm-top{display:flex;align-items:center;gap:8px;margin-bottom:6px}' +
      '.fxm-cap{flex:1;min-width:0;font-size:14px;line-height:1.35;font-weight:700;color:#173238}' +
      '.fxm-btn{flex:none;min-height:32px;padding:4px 10px;border:1px solid #c9d6d2;border-radius:8px;background:#fff;color:#22707c;font:inherit;font-size:13px;font-weight:700;cursor:pointer}' +
      '.fxm-btn:hover{background:#f2fafa;border-color:#2f8f9d}' +
      '.fxm canvas{display:block;width:100%;border-radius:8px}' +
      '.fxm.strip{border-radius:0 0 14px 14px;padding:6px 8px}.fxm.strip .fxm-top{margin-bottom:4px}.fxm.strip .fxm-cap{font-size:13px}' +
      '.fxm.closed{padding:0;border:0;background:none;box-shadow:none}.fxm.closed canvas,.fxm.closed .fxm-cap{display:none}' +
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
    cv = make('canvas', '', box);
    cv.setAttribute('aria-hidden', 'true');      /* 본 장면을 베낀 그림이라 읽어 주지 않는다 */
  }

  function parts() { return strip && cfg.parts ? cfg.parts : [[0, 0, 1, 1]]; }

  /* 폭 1 일 때의 높이. 조각은 같은 높이로 나란히 놓는다 */
  function ratio() {
    var sum = 0;
    parts().forEach(function (p) { sum += (p[2] * scene.width) / (p[3] * scene.height); });
    return 1 / sum;
  }

  function paint() {
    if (!shown) return;
    if (!closed && scene.width > 1) {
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
      var t = cfg.caption ? cfg.caption() : '실험 장면';
      if (cap.textContent !== t) cap.textContent = t;
    }
    requestAnimationFrame(paint);
  }

  function hide() { shown = false; box.classList.remove('show'); }

  function place(top, bottom) {
    var sr = scene.getBoundingClientRect(), cr = controls.getBoundingClientRect();
    var seen = Math.min(sr.bottom, bottom) - Math.max(sr.top, top);
    var ctl = Math.min(cr.bottom, bottom) - Math.max(cr.top, top);
    if (!sr.height || bottom - top < 260 || seen > sr.height * 0.35 || ctl < 80) { hide(); return; }

    var room = side && side.getClientRects().length ? side.getBoundingClientRect() : null;
    strip = !(room && room.width >= 260 && room.left >= cr.right - 4);
    box.classList.toggle('strip', strip);
    box.classList.toggle('closed', closed);
    btn.textContent = closed ? '실험 장면 보기' : '접기';
    btn.setAttribute('aria-expanded', String(!closed));

    var left, width, y;
    if (strip) {
      left = cr.left; width = cr.width; y = top;
    } else {
      /* 오른쪽 칸에서 기록표 아래 빈 곳. 자리가 모자라면 기록표 위에 작게 겹친다 */
      var end = room.top;
      [].forEach.call(side.children, function (c) { if (c.getClientRects().length) end = Math.max(end, c.getBoundingClientRect().bottom); });
      var from = Math.max(top, end) + 12, high = bottom - from - 12;
      if (high < 240) { high = Math.min(320, (bottom - top) * 0.5); from = bottom - high - 12; }
      high = Math.min(high, 620);
      left = room.left; y = from;
      width = Math.min(room.width, Math.max(200, (high - 60) / ratio() + 18));
    }
    box.style.left = Math.round(left + window.pageXOffset) + 'px';
    box.style.top = Math.round(y + window.pageYOffset) + 'px';
    box.style.width = closed ? (strip ? Math.round(width) + 'px' : 'auto') : Math.round(width) + 'px';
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
    scene = document.querySelector('canvas#sim');
    controls = document.querySelector('.controls');
    side = document.querySelector('#tab-explore .col-data');
    if (!scene || !controls) return;
    build();
    document.addEventListener('input', lit, true);
    document.addEventListener('click', lit, true);
    setInterval(function () { if (!document.hidden) measure(); }, 120);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
