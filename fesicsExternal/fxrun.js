/* 실험을 실행했을 때 공통으로 챙기는 것 (261226)
 *
 * 홈페이지 안에서는 실험 칸(iframe)이 내용 길이만큼 길게 펼쳐진다. 그래서 실험이 재는 window.innerHeight 는
 * 휴대폰 화면이 아니라 실험 전체 길이가 되고, position:fixed 알림은 화면 밖 먼 곳에 뜬다. 여기서 한꺼번에 바로잡는다.
 *  1) 실행 단추를 누르면 실험 장면이 보이게 바깥 페이지까지 스크롤한다.
 *  2) 숨어 있다가 뜨는 알림(position:fixed)을 지금 보이는 화면 안으로 옮긴다.
 *  3) 이미 해 본 조건으로 또 실행하면 '이미 해 본 조건이에요' 쪽지를 띄운다(실험은 그대로 실행된다).
 *     같은 조건이라도 매번 값이 달라지는 실험(무작위·측정 오차)은 script 태그에 data-repeat="ok" 를 붙인다.
 *     이때는 조건마다 한 번만, 앞 결과와 비교해 보라고 알린다.
 *  4) 이미 해 본 조건으로 다시 실행하면 기록은 늘리지 않는다. 실험은 기록을 records.push(x) 대신 fxAdd(records, x) 로 넣는다.
 * 실험 HTML 에서는 <script src="/fesicsExternal/fxrun.js" defer></script> 한 줄로 불러온다.
 */
(function () {
  'use strict';
  if (window.__fxRun) return;
  var me = document.currentScript;
  var repeatOk = !!(me && me.getAttribute('data-repeat') === 'ok');
  var embedded = window.parent !== window && typeof IntersectionObserver === 'function';
  var api = window.__fxRun = { last: null, dup: 0, runs: 0, again: false };

  /* ---------- 지금 화면에 보이는 실험 구간(실험 문서 기준 위·아래) ---------- */
  function visibleArea(cb) {
    if (!embedded) { cb(0, window.innerHeight); return; }
    var io = new IntersectionObserver(function (es) {
      io.disconnect();
      var r = es[es.length - 1].intersectionRect;
      if (r.height > 0) cb(Math.max(0, r.top), Math.min(window.innerHeight, r.bottom));
    });
    io.observe(document.documentElement);
  }
  function shown(e) { return !!e && e.getClientRects().length > 0 && e.getBoundingClientRect().width > 0; }

  /* ---------- 1) 장면으로 스크롤 ---------- */
  function goTo(el, block) {
    if (!el || !shown(el)) return;
    api.last = el;
    if (typeof IntersectionObserver !== 'function') return;
    var io = new IntersectionObserver(function (es) {
      io.disconnect();
      if (es[es.length - 1].intersectionRatio >= 0.85) return;      /* 거의 다 보이면 그대로 둔다 */
      try { el.scrollIntoView({ behavior: 'smooth', block: block || 'center' }); } catch (e) { el.scrollIntoView(); }
    }, { threshold: [0, 0.85, 1] });
    io.observe(el);
  }
  api.goTo = goTo;
  api.findScene = function () { return findScene(); };

  function findScene(btn) {
    var ids = ['scene', 'sim', 'stage', 'simCanvas', 'cv'], i, e;
    for (i = 0; i < ids.length; i++) { e = document.getElementById(ids[i]); if (shown(e) && !/^(SELECT|INPUT|BUTTON|LABEL|SPAN|OUTPUT)$/.test(e.tagName) && e.getBoundingClientRect().height > 100) return e; }
    var best = null, area = 0;
    document.querySelectorAll('canvas,svg').forEach(function (c) {
      if (!shown(c) || c.closest('button,.lk-ui,[class*="lk-"]')) return;
      var r = c.getBoundingClientRect(), a = r.width * r.height;
      if (a > area * 1.2 && a > 20000) { best = c; area = a; }
    });
    return best;
  }

  /* ---------- 2) 떠오르는 알림을 보이는 화면 안으로 ---------- */
  var floats = [], timer = 0, quiet = 0;
  function seen(el, dy) {
    if (!shown(el)) return false;
    var s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (s.visibility === 'hidden' || !(+s.opacity > 0.02)) return false;
    return r.top - (dy || 0) < window.innerHeight - 2 && r.bottom - (dy || 0) > 2;   /* 화면 밖으로 밀어 숨겨 둔 것은 뺀다 */
  }
  function collect(root, all) {
    var list = root.querySelectorAll ? [root].concat([].slice.call(root.querySelectorAll('*'))) : [];
    list.forEach(function (el) {
      if (el.nodeType !== 1 || /^(SCRIPT|STYLE|LINK|CANVAS)$/.test(el.tagName) || floats.some(function (f) { return f.el === el; })) return;
      if (getComputedStyle(el).position !== 'fixed') return;
      if (all && seen(el)) return;             /* 처음부터 늘 떠 있는 단추(소리 등)는 그대로 둔다 */
      floats.push({ el: el, on: false });
    });
  }
  function place(f, top, bottom) {
    var el = f.el, H = window.innerHeight, h = bottom - top;
    if (h >= H - 4) { release(f); return; }
    if (!f.on) {
      f.on = true; f.dy = 0;
      f.css = [el.style.top, el.style.bottom, el.style.height, el.style.translate, el.style.maxHeight];
      var r = el.getBoundingClientRect();
      f.full = r.height >= H * 0.9;
      f.gapTop = r.top; f.gapBottom = H - r.bottom; f.mid = (r.top + r.bottom) / 2 / H;
    }
    if (f.full) {                               /* 화면을 덮는 창 */
      el.style.top = top + 'px'; el.style.bottom = 'auto'; el.style.height = h + 'px'; el.style.maxHeight = 'none';
      return;
    }
    var now = el.getBoundingClientRect(), rh = now.height, dy;
    if (f.gapBottom < 160 && f.gapBottom < f.gapTop) dy = bottom - H;
    else if (f.gapTop < 160) dy = top;
    else dy = top + f.mid * h - f.mid * H;
    var base = now.top - f.dy + dy;                    /* 보이는 화면 밖으로 삐져나가지 않게 */
    if (base < top + 8) dy += top + 8 - base;
    else if (base + rh > bottom - 8) dy -= Math.min(base + rh - bottom + 8, base - top - 8);
    f.dy = Math.round(dy);
    el.style.translate = '0 ' + f.dy + 'px';
  }
  function release(f) {
    if (!f.on) return;
    f.on = false; f.dy = 0;
    var s = f.el.style;
    s.top = f.css[0]; s.bottom = f.css[1]; s.height = f.css[2]; s.translate = f.css[3]; s.maxHeight = f.css[4];
  }
  function tick() {
    floats = floats.filter(function (f) { return f.el.isConnected; });
    var live = floats.filter(function (f) { var v = seen(f.el, f.on && !f.full ? f.dy : 0); if (!v) release(f); return v; });
    if (live.length) { quiet = 0; visibleArea(function (a, b) { live.forEach(function (f) { if (f.el.isConnected) place(f, a, b); }); }); }
    else quiet++;
    if (quiet > 200) { clearInterval(timer); timer = 0; }       /* 20초 넘게 뜬 것이 없으면 쉰다 */
  }
  function wake() { if (!embedded) return; quiet = 0; if (!timer) timer = setInterval(tick, 100); }

  /* ---------- 3) 이미 해 본 조건 ---------- */
  var ON = /(^|\s)(on|active|sel|selected|is-on|is-active|is-selected|checked|current|picked|chosen)(\s|$)/;
  var RUN_ID = /^(runBtn|btnRun|btnAct|goBtn|run|btnGo|runButton|btnStart|startBtn|btnMeasure|measureBtn|btnDrop|btnFire|go\d+|addPoint|btnGroup|\w*[tT]estBtn|\w+(Run|Start)Btn)$/;
  var RUN_TX = /▶|하기$|재기|넣기|떨어|시작|실행|측정|관찰|굴리|던지|켜기|섞기|붓기|보내|받기|돌리|쏘기|발사|비추|가열|분석|계산/;
  var NOT_RUN = /탐구|검증|원리|기록|지우|예측|건너|닫기|초기|소리|그래프|처음|저장|정답|채점|확인|다시|힌트|보기|가기|나중|이전|다음|멈|정지|CSV|인쇄|복사|링크/;
  var RESET = /지우|초기|처음/;
  function isTab(b) { return !!b.closest('.tabs,.fx-tabbar,[role="tablist"]') || b.getAttribute('role') === 'tab' || b.hasAttribute('data-tab') || /(^|\s|-)tab(\s|$|-)/.test(b.className); }
  function isKit(b) { return !!b.closest('.lk-ui,[class*="lk-"],#fxPrinciple'); }
  function pressed(b) { return b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-checked') === 'true' || b.getAttribute('aria-selected') === 'true' || ON.test(b.className); }
  function isSeg(b) { return !!b.closest('.seg,.btn-choice,.choices') || b.hasAttribute('aria-pressed') || b.hasAttribute('data-val') || /choice|seg|chip|opt/.test(b.className); }
  function isRun(b) {
    if (!b || b.tagName !== 'BUTTON' || isTab(b) || isKit(b) || isSeg(b)) return false;
    var t = b.textContent.trim();
    if (/바꾸면 다시|▶$/.test(t)) return true;
    if (RUN_ID.test(b.id)) return !/^\W*(일시|멈추기|멈춤|정지)/.test(t);
    return RUN_TX.test(t) && !NOT_RUN.test(t);
  }
  function state() {
    var o = [];
    document.querySelectorAll('input,select').forEach(function (e, i) {
      if (isKit(e) || (!shown(e) && !(e.labels && shown(e.labels[0])))) return;
      if (e.type === 'radio' || e.type === 'checkbox') o.push(i + ':' + e.checked); else o.push(i + '=' + e.value);
    });
    document.querySelectorAll('button,[role="button"],[role="radio"],[aria-pressed]').forEach(function (b, i) {
      if (shown(b) && !isTab(b) && !isKit(b) && pressed(b)) o.push('b' + i);
    });
    return o.join('|');
  }
  var done = {}, extra = 0;
  api.state = state; api.isRun = isRun;

  var note = null, noteTimer = 0;
  function showNote() {
    if (!note) {
      note = document.createElement('div');
      note.id = 'fxDupNote'; note.setAttribute('role', 'status');
      note.innerHTML = '<b>이미 해 본 조건이에요</b><span>' +
        (repeatOk ? '값이 조금씩 달라질 수 있으니 앞 결과와 비교해 보세요.' : '조건을 바꿔서 다시 해 보세요.') + '</span>';
      note.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99999;box-sizing:border-box;' +
        'width:max-content;max-width:86%;padding:14px 20px;border-radius:14px;background:rgba(23,50,56,.94);color:#fff;text-align:center;' +
        'font-size:15px;line-height:1.5;box-shadow:0 10px 30px rgba(0,0,0,.28);pointer-events:none;opacity:0;visibility:hidden;transition:opacity .2s';
      note.firstChild.style.cssText = 'display:block;font-size:17px;color:#ffd890';
      note.lastChild.style.cssText = 'display:block;color:#fff';
      document.body.appendChild(note);
      floats.push({ el: note, on: false });
    }
    api.dup++;
    note.style.visibility = 'visible'; note.style.opacity = '1';
    wake(); tick();
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { note.style.opacity = '0'; note.style.visibility = 'hidden'; }, 2400);
  }
  function ownNote() {      /* 실험이 스스로 '이미 …' 알림을 띄웠으면 겹쳐 띄우지 않는다 */
    return floats.some(function (f) { return f.el !== note && seen(f.el, f.dy) && /이미|같은 조건/.test(f.el.textContent); });
  }

  document.addEventListener('click', function (e) {
    wake();
    var t = e.target && e.target.closest ? e.target.closest('button,[role="button"],a,label,input,select,canvas,svg') : null;
    if (!t || isKit(t)) return;
    if (isRun(t) && !t.disabled) {
      var key = t.id + '/' + t.textContent.trim() + '/' + extra + '/' + state(), again = done[key] || /바꾸면 다시/.test(t.textContent);   /* '값을 바꾸면 다시 실행' 으로 멈춰 있는 단추 */
      done[key] = (done[key] || 0) + 1; api.runs++;
      if (repeatOk && done[key] > 2) again = false;
      api.again = !!again && !repeatOk;
      setTimeout(function () {
        goTo(findScene(t));
        if (again && !ownNote()) showNote();
      }, 30);
      return;
    }
    if (t.tagName === 'BUTTON' && RESET.test(t.textContent)) { done = {}; extra = 0; return; }
    if (isTab(t) || (t.tagName === 'BUTTON' && pressed(t))) return;
    /* 고른 값에 드러나지 않는 조작(그림을 누르기, 한 칸 옮기기 등)은 조건이 바뀐 것으로 본다 */
    var before = state();
    setTimeout(function () { if (state() === before) extra++; }, 0);
  }, true);
  document.addEventListener('pointerdown', function (e) {
    if (e.target && /^(canvas|svg)$/i.test(e.target.tagName)) e.target.__fxDown = [e.clientX, e.clientY];
  }, true);
  document.addEventListener('pointerup', function (e) {
    var c = e.target, d = c && c.__fxDown;
    if (d && Math.abs(e.clientX - d[0]) + Math.abs(e.clientY - d[1]) > 12) extra++;   /* 그림 속 물체를 끌어 옮김 */
    if (c) c.__fxDown = null;
  }, true);

  /* ---------- 4) 기록 넣기: 다시 해 본 조건이고 내용도 똑같은 기록이 있으면 넣지 않는다(false) ---------- */
  function plain(x, i) {     /* 줄 번호·점 색처럼 순서로 정해지는 값은 빼고, 숫자는 표에 보이는 만큼만 견준다 */
    return JSON.stringify(x, function (k, v) {
      if (k === '_no' || k === 'no' || k === 'seq' || k === 'color') return undefined;
      if ((k === 'n' || k === 'id') && v === i + 1) return undefined;
      return typeof v === 'number' && isFinite(v) ? +v.toPrecision(3) : v;
    });
  }
  window.fxAdd = function (list, x) {
    try {
      if (api.again) {
        var pos = plain(x, list.length), raw = plain(x, -9);
        for (var i = 0; i < list.length; i++) if (plain(list[i], -9) === raw || plain(list[i], i) === pos) return false;
      }
    } catch (e) {}
    list.push(x);
    return true;
  };

  function init() {
    if (!embedded) return;
    collect(document.body, true);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n !== note) { collect(n, false); } }); });
      if (floats.length) wake();
    }).observe(document.body, { childList: true });
    wake();
    /* 실험이 innerHeight 로 재던 '그림으로 스크롤'을 진짜 화면 기준으로 바꾼다 */
    if (typeof window.focusCanvas === 'function' && /innerHeight/.test(String(window.focusCanvas))) window.focusCanvas = function (el) { goTo(el); };
    /* 탭을 바꾸며 맨 위로 올리던 것: 바깥 페이지는 안 움직였다 → 탭 줄이 안 보이면 탭 줄로 */
    var to = window.scrollTo;
    window.scrollTo = function (a) {
      var top = a && typeof a === 'object' ? a.top : arguments[1];
      if (top === 0) { var bar = document.querySelector('.tabs,.fx-tabbar,[role="tablist"]'); if (bar) goTo(bar, 'start'); }
      return to.apply(window, arguments);
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
