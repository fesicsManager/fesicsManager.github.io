/* fesics 실험 한/영 전환 (labLang)
 * - 실험 HTML 안의 영어 사전 <script type="application/json" id="labLangEn">{ "한국어": "English", … }</script> 을 읽어
 *   화면 글자와 캔버스 글자를 바꿔 보여 준다. 사전이 없는 실험에서는 아무 일도 하지 않는다(버튼도 안 나온다).
 * - 실험 코드·계산은 건드리지 않는다. 화면에 나가는 글자만 바꾼다.
 * - 사전에 없는 글은 한국어 그대로 둔다. 무엇이 빠졌는지는 콘솔에서 labLang.missing() 으로 볼 수 있다.
 * - 기본은 한국어. 고른 언어는 브라우저에 기억한다(모든 실험 공통). 주소에 ?lang=en · ?lang=ko 를 붙이면 그 언어로 연다.
 * - <head> 에서 fxfit.js(·math-typography.js) 바로 뒤, 사전 바로 뒤에 defer 없이 불러온다(첫 그림부터 적용되도록).
 *
 * 사전 쓰는 법
 *   "기록 지우기": "Clear records"                          그대로 찾기
 *   "{0}회": "{0} turns"                                  {0} 자리에 무엇이든(한국어면 그것도 사전에서 찾아 바꾼다)
 *   "전압이 <0>{0}배</0>가 됐어요.": "… <0>{0}×</0> …"       문장 속 굵은 글씨 등은 <0>…</0>, 줄바꿈은 <1/> 처럼 차례 번호로
 */
(function () {
  'use strict';
  if (window.labLang) return;
  var dictEl = document.getElementById('labLangEn');
  if (!dictEl) return;

  // 모든 실험이 함께 쓰는 틀·labkit·효과음 버튼 글. 실험 사전에 같은 글이 있으면 실험 것이 이긴다.
  var COMMON = {
    '🔬 자유 탐구': '🔬 Explore', '✅ 데이터 검증': '✅ Check data', '📖 과학 원리': '📖 The science', '과학 원리': 'The science',
    '기록 지우기': 'Clear records', '기록하기': 'Record', '데이터 부족': 'Not enough data', '현재': 'Now',
    '측정 기록 (': 'Measurements (', '개)': ')', '가기': 'Go', '나중에': 'Later',
    '기록 {0}개': 'Records: {0}',
    '아직 기록된 데이터가 없습니다.': 'No data recorded yet.',
    '이미 같은 조건으로 기록했어요. 조건을 바꿔 보세요.': 'You already recorded these settings. Try changing something.',
    '기록을 모두 지웠어요.': 'All records cleared.',
    '🎉 데이터가 충분히 모였어요! 데이터 검증 탭에서 결과를 볼까요?': '🎉 You have enough data! See the results in the Check data tab?',
    '아직 데이터가 부족합니다. 자유 탐구 탭에서 {0}개 더 기록하면 내 데이터 분석이 열립니다.': 'Not enough data yet. Record {0} more in the Explore tab to unlock the analysis of your data.',
    '📝 실험을 마쳤다면 <0>자습 노트</0>에서 실험에서 본 현상을 원리로 정리해 보세요.': '📝 Finished? Review the ideas behind what you saw in the <0>study notes</0> (in Korean).',
    '자습 노트 열기 →': 'Open study notes →',
    // labkit: 예측 → 관찰 → 설명
    '예측하고 실험하기': 'Predict, then experiment',
    '🤔 예측하고 실험하기': '🤔 Predict, then experiment',
    '🤔 실험하기 전에 예측해 보세요': '🤔 Make a prediction first',
    '이 실험을 하면 어떤 결과가 나올까요? 생각을 한 줄로 적어 두면, 실험한 뒤 내 예측과 비교해 볼 수 있어요.': 'What do you think will happen? Write one line now, and compare it with your results afterwards.',
    '예: ○○을 크게 하면 △△도 커질 것 같아요': 'e.g. △△ will increase if ○○ goes up',
    '이대로 저장해도 되고, 눌러서 바꿔도 돼요:': 'Save it as it is, or tap to change it:',
    '커질 것 같아요': 'will increase', '작아질 것 같아요': 'will decrease', '그대로일 것 같아요': 'will stay the same',
    '달라질 것 같아요': 'will change', '비슷할 것 같아요': 'will be similar', '반대가 될 것 같아요': 'will be the opposite',
    '값을 크게 하면 결과도 {0}': 'The result {0} if the value goes up',
    '바꿔 보면 결과가 {0}': 'The result {0} if I change it',
    '{0}을 크게 하면 결과도 {1}': 'The result {1} if “{0}” goes up',
    '{0}를 크게 하면 결과도 {1}': 'The result {1} if “{0}” goes up',
    '{0}을 크게 하면 {1}은 {2}': '“{1}” {2} if “{0}” goes up',
    '{0}을 크게 하면 {1}는 {2}': '“{1}” {2} if “{0}” goes up',
    '{0}를 크게 하면 {1}은 {2}': '“{1}” {2} if “{0}” goes up',
    '{0}를 크게 하면 {1}는 {2}': '“{1}” {2} if “{0}” goes up',
    '예측 저장': 'Save prediction', '건너뛰기': 'Skip', '📝 내 예측:': '📝 My prediction:', '고치기': 'Edit',
    '기록 {0} / {1}개 — 기록이 모이면 예측과 비교해 봐요.': 'Records {0} / {1} — then compare them with your prediction.',
    '실험을 더 해 보면 예측과 비교해 볼 수 있어요.': 'Experiment a bit more, then compare with your prediction.',
    '🔍 실험 결과가 내 예측과 맞았나요?': '🔍 Did the results match your prediction?', '내 예측:': 'My prediction:',
    '맞았어요': 'Yes', '일부만 맞았어요': 'Partly', '달랐어요': 'No',
    '왜 그렇게 되는지 한 줄로 설명해 보세요': 'Explain why in one line',
    '무엇이 달랐나요? 왜 그럴까요?': 'What was different? Why?', '저장': 'Save',
    '✅ 예측 → 관찰 → 설명 완료 ·': '✅ Predict → Observe → Explain done ·', '→ {0}': '→ {0}', '새로 예측하기': 'New prediction',
    // labkit: 사용법
    '실험 사용법': 'How to use this lab', '👋 이렇게 해 보세요': '👋 Try this', '❔ 이렇게 해 보세요': '❔ How to use', '닫기': 'Close',
    '슬라이더를 움직여 값을 바꿔 보세요.': 'Move the slider to change the value.',
    '슬라이더 {0}개를 움직여 값을 바꿔 보세요.': 'Move the {0} sliders to change the values.',
    '[{0}] 버튼을 눌러 실험을 시작해 보세요.': 'Press [{0}] to start.',
    '화면의 버튼과 값을 바꿔 보며 무엇이 달라지는지 살펴보세요.': 'Try the buttons and values and see what changes.',
    '[{0}]를 눌러 결과를 기록표에 모으세요. 값을 바꿀 때마다 한 번씩!': 'Press [{0}] to add the result to the table, once for each change!',
    '[{0}]를 눌러 결과를 확인하세요.': 'Press [{0}] to see the result.',
    '값을 바꿀 때마다 결과가 어떻게 달라지는지 관찰하세요.': 'Watch how the result changes each time you change a value.',
    '기록이 쌓이면 [📊 그래프·CSV]로 규칙을 찾아보세요.': 'Once you have records, look for a pattern with [📊 Graph · CSV].',
    '바꾼 값과 결과 사이의 규칙을 한 문장으로 말해 보세요.': 'Describe the pattern between the value and the result in one sentence.',
    '어디요?': 'Where?', '찾기': 'Find',
    // fxtry·fxmini: 추천 실험과 따라오는 실험 장면
    '추천 실험': 'Suggested experiments', '👍 추천 실험': '👍 Suggested experiment', '👍 추천 실험 {0} / {1}': '👍 Suggested experiment {0} / {1}',
    '추천 실험 {0}': 'Suggested experiment {0}', '추천 실험 {0} (마침)': 'Suggested experiment {0} (done)',
    '‘{0}’만 바꾸면 무엇이 달라질까요?': 'What changes if you change only “{0}”?',
    '눌러서 해 보기': 'Press to try', '✔ 해 봤어요': '✔ Done', '다음 추천 실험': 'Next suggestion',
    '작은 값': 'Small value', '큰 값': 'Large value', '① {0}': '① {0}', '② {0}': '② {0}',
    '①과 ②를 차례로 눌러 결과를 견줘 보세요. 다른 조건은 처음 값으로 맞춰져요.': 'Press ① and then ② to compare the results. The other settings go back to their starting values.',
    '기록에서 달라진 것': 'What changed in the records',
    '이번 두 기록에서는 결과가 똑같아요. 다른 값으로도 해 보세요.': 'The results are the same in these two records. Try other values too.',
    '①과 ②의 실험 장면과 결과가 어떻게 달랐는지 말해 보세요.': 'Describe how the scene and the result differed between ① and ②.',
    '더 해 보기': 'Try more', '접기': 'Hide', '실험 장면 보기': 'Show scene', '실험 장면': 'Experiment scene',
    // labkit: 그래프·CSV
    '📊 그래프·CSV': '📊 Graph · CSV', '⬇ CSV 저장': '⬇ Save CSV', '{0}번째 열': 'Column {0}',
    '기록이 2개 이상 모이면 그래프를 그릴 수 있어요.': 'Record at least 2 rows to draw a graph.',
    '이 표에는 숫자로 된 열이 2개보다 적어 그래프 대신 CSV 로 받아 볼 수 있어요.': 'This table has fewer than 2 number columns, so save it as CSV instead.',
    '가로축': 'x-axis', '세로축': 'y-axis', '점 잇기': 'Join points',
    '기록 {0}개 · 엑셀이나 구글 시트에서 열 수 있어요': '{0} records · opens in Excel or Google Sheets',
    '가로축이 기록 순서예요. 바꾼 값(조건)을 가로축으로 고르면 관계를 볼 수 있어요.': 'The x-axis is the record number. Choose the value you changed to see the relationship.',
    '추세선(주황 점선): y = {0} · 결정계수 R² = {1} — 점들이 직선에서 많이 벗어나 있어요. 곡선 관계이거나 다른 요인이 있을 수 있어요.': 'Trend line (orange dashes): y = {0} · R² = {1} — the points are far from a line. The relationship may be curved, or something else may matter.',
    '추세선(주황 점선): y = {0} · 결정계수 R² = {1}': 'Trend line (orange dashes): y = {0} · R² = {1}',
    '가로축 값이 모두 같아 추세선을 그릴 수 없어요. 가로축 값을 바꿔 가며 기록해 보세요.': 'All x values are the same, so there is no trend line. Record with different x values.',
    '효과음 켜기/끄기': 'Sound on/off', '효과음 끄기': 'Turn sound off', '효과음 켜기': 'Turn sound on'
  };

  var KEY = 'fesicsLabLang';
  var KO = /[가-힣]/;
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var lang = 'ko';
  try { if (localStorage.getItem(KEY) === 'en') lang = 'en'; } catch (e) {}
  var q = /[?&]lang=(ko|en)(&|$)/.exec(location.search);
  if (q) lang = q[1];

  // ---------- 사전 찾기 ----------
  var exact = new Map(), patterns = [], cache = new Map(), missing = new Set();
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function addDict(d) {
    Object.keys(d).forEach(function (k) {
      var key = norm(k);
      if (exact.has(key)) return; // 먼저 넣은 실험 사전이 이긴다
      exact.set(key, d[k]);
      if (!/\{\d\}/.test(key)) return;
      var order = [];
      var re = key.split(/(\{\d\})/).map(function (p) {
        var m = /^\{(\d)\}$/.exec(p);
        if (m) { order.push(+m[1]); return '([^<>]+?)'; }
        return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('');
      patterns.push({ re: new RegExp('^' + re + '$'), order: order, to: d[k], fixed: key.replace(/\{\d\}/g, '').length });
    });
  }
  try { addDict(JSON.parse(dictEl.textContent)); } catch (e) { console.error('labLang: 사전(JSON)을 읽지 못했어요', e); return; }
  addDict(COMMON);
  patterns.sort(function (a, b) { return b.fixed - a.fixed; }); // 자세한 틀부터 맞춰 본다

  // 영어를 못 찾으면 null
  function lookup(key, depth) {
    if (exact.has(key)) return exact.get(key);
    for (var i = 0; i < patterns.length; i++) {
      var p = patterns[i], m = p.re.exec(key);
      if (!m) continue;
      var vals = {}, ok = true;
      for (var j = 0; j < p.order.length && ok; j++) {
        var v = m[j + 1];
        if (KO.test(v)) { v = depth < 3 ? lookup(norm(v), depth + 1) : null; if (v == null) ok = false; }
        vals[p.order[j]] = v;
      }
      if (ok) return p.to.replace(/\{(\d)\}/g, function (a, n) { return vals[n]; });
    }
    return null;
  }
  function find(s) {
    if (cache.has(s)) return cache.get(s);
    var r = lookup(norm(s), 0);
    if (cache.size > 3000) cache.clear(); // 값이 계속 바뀌는 글자가 쌓이지 않게
    cache.set(s, r);
    return r;
  }
  var quiet = 0;
  function note(key) { if (!quiet && missing.size < 500) missing.add(key); }
  // 앞뒤 빈칸은 그대로 두고 바꾼다
  function tr(s) {
    if (lang !== 'en' || !KO.test(s)) return s;
    var r = find(s);
    if (r == null) { note(norm(s)); return s; }
    return /^\s*/.exec(s)[0] + r + /\s*$/.exec(s)[0];
  }

  // ---------- 캔버스 글자 ----------
  var C = window.CanvasRenderingContext2D;
  if (C) ['fillText', 'strokeText', 'measureText'].forEach(function (name) {
    var orig = C.prototype[name];
    C.prototype[name] = function (s) {
      if (lang !== 'en') return orig.apply(this, arguments);
      var a = Array.prototype.slice.call(arguments);
      a[0] = tr(String(s));
      // 세워 쓴 축 이름이 영어로 길어져 캔버스 위아래로 잘리면 좁혀 그린다(가로 글자는 fxfit.js 가 맡는다)
      if (name !== 'measureText' && a[0] !== String(s) && a.length < 4) {
        var t = this.getTransform();
        if (Math.abs(t.a) < 1e-3 && Math.abs(t.b) > 0) {
          var mid = t.b * a[1] + t.f, room = 2 * Math.min(mid, this.canvas.height - mid) / Math.abs(t.b) - 8;
          if (this.textAlign === 'center' && room > 0 && this.measureText(a[0]).width > room) a[3] = room;
        }
      }
      return orig.apply(this, a);
    };
  });

  // ---------- 화면(DOM) 글자 ----------
  var INLINE = /^(B|I|EM|STRONG|SPAN|BR|SUB|SUP|SMALL|A|U|S|MARK|CODE)$/;
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|TEMPLATE|IFRAME)$/;
  var texts = new Map();  // 글자 노드 → { ko, en }
  var blocks = new Map(); // 문장 요소 → { ko: [원래 자식들], en: [바꾼 자식들] }
  var attrs = new Map();  // 요소 → { 속성: { ko, en } }
  var inputs = new Map(); // labkit 예측 칸 → { ko, en }

  // 굵은 글씨 등이 섞인 문장인가 (id 가 붙은 조각은 실험 코드가 따로 고쳐 쓰므로 통째로 바꾸지 않는다)
  function isSentence(e) {
    if (!e.firstElementChild || e.namespaceURI !== 'http://www.w3.org/1999/xhtml') return false;
    var direct = Array.prototype.some.call(e.childNodes, function (n) { return n.nodeType === 3 && KO.test(n.nodeValue); });
    if (!direct) return false;
    return Array.prototype.every.call(e.querySelectorAll('*'), function (x) { return INLINE.test(x.tagName) && !x.id; });
  }
  function serialize(e) {
    var kids = [], walk = function (n) {
      var s = '';
      n.childNodes.forEach(function (c) {
        if (c.nodeType === 3) s += c.nodeValue;
        else if (c.nodeType === 1) {
          var i = kids.push(c) - 1;
          s += c.firstChild ? '<' + i + '>' + walk(c) + '</' + i + '>' : '<' + i + '/>';
        }
      });
      return s;
    };
    return { key: norm(walk(e)), kids: kids };
  }
  // "… <0>굵게</0> …" → 원래 요소를 본뜬 조각들
  function build(str, kids) {
    var root = document.createDocumentFragment(), stack = [root];
    str.split(/(<\/?\d+\/?>)/).forEach(function (p) {
      var m = /^<(\/?)(\d+)(\/?)>$/.exec(p), top = stack[stack.length - 1];
      if (!m) { if (p) top.appendChild(document.createTextNode(p)); return; }
      if (m[1]) { if (stack.length > 1) stack.pop(); return; }
      if (!kids[m[2]]) return;
      var c = kids[m[2]].cloneNode(false);
      top.appendChild(c);
      if (!m[3]) stack.push(c);
    });
    return Array.prototype.slice.call(root.childNodes);
  }
  function doText(n) {
    var had = texts.get(n);
    if (had && n.nodeValue === had.en) return;
    texts.delete(n);
    if (!KO.test(n.nodeValue)) return;
    var ko = n.nodeValue, en = tr(ko);
    if (en !== ko) { texts.set(n, { ko: ko, en: en }); n.nodeValue = en; }
  }
  function doAttrs(e) {
    ATTRS.forEach(function (a) {
      var v = e.getAttribute(a);
      if (!v || !KO.test(v)) return;
      var en = tr(v);
      if (en === v) return;
      var o = attrs.get(e) || {};
      o[a] = { ko: v, en: en };
      attrs.set(e, o);
      e.setAttribute(a, en);
    });
    if (e.classList.contains('lk-in')) doInput(e);
  }
  function doInput(e) { // labkit 이 지어 준 예측 문장. 학생이 직접 쓴 글은 사전에 없으니 그대로다
    if (!KO.test(e.value)) return;
    var r = find(e.value);
    if (r != null) { inputs.set(e, { ko: e.value, en: r }); e.value = r; }
  }
  function apply(n) {
    if (n.nodeType === 3) { if (n.parentNode && !SKIP.test(n.parentNode.nodeName)) doText(n); return; }
    if (n.nodeType !== 1 || SKIP.test(n.tagName) || n.id === 'labLangBtn') return;
    doAttrs(n);
    var b = blocks.get(n);
    if (b) {
      if (b.en[0] && b.en[0].parentNode === n) return; // 이미 바꾼 문장
      blocks.delete(n);                                // 실험이 새 글로 갈아 끼웠다
    }
    if (isSentence(n)) {
      var s = serialize(n), en = find(s.key);
      if (en != null) {
        var kids = Array.prototype.slice.call(n.childNodes), made = build(en, s.kids);
        n.replaceChildren.apply(n, made);
        blocks.set(n, { ko: kids, en: made });
        return;
      }
      // 문장째로 없으면 조각이라도 바꾼다. 그래도 한국어가 남으면 문장째로 '빠진 글'에 적는다
      quiet++;
      Array.prototype.slice.call(n.childNodes).forEach(apply);
      quiet--;
      if (KO.test(n.textContent)) note(s.key);
      return;
    }
    Array.prototype.slice.call(n.childNodes).forEach(apply);
  }
  var titleKo = '';
  function toEnglish() {
    apply(document.body);
    titleKo = document.title;
    document.title = tr(titleKo);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS });
  }
  function toKorean() {
    flush(observer.takeRecords());
    observer.disconnect();
    texts.forEach(function (v, n) { if (n.nodeValue === v.en) n.nodeValue = v.ko; });
    blocks.forEach(function (v, e) { if (v.en[0] && v.en[0].parentNode === e) e.replaceChildren.apply(e, v.ko); });
    attrs.forEach(function (o, e) { for (var a in o) if (e.getAttribute(a) === o[a].en) e.setAttribute(a, o[a].ko); });
    inputs.forEach(function (v, e) { if (e.value === v.en) e.value = v.ko; });
    [texts, blocks, attrs, inputs].forEach(function (m) { m.clear(); });
    if (titleKo) document.title = titleKo;
  }
  function flush(records) {
    var seen = new Set();
    records.forEach(function (r) {
      if (r.type === 'childList') {
        if (blocks.has(r.target)) seen.add(r.target);
        else r.addedNodes.forEach(function (n) { seen.add(n); });
      } else seen.add(r.target);
    });
    seen.forEach(function (n) { if (n.isConnected) { if (n.nodeType === 1 && blocks.has(n)) apply(n); else apply(sentenceOf(n)); } });
    // 사라진 노드는 잊는다(기록을 지우고 다시 모으기를 되풀이해도 쌓이지 않게)
    [texts, blocks, attrs, inputs].forEach(function (m) { m.forEach(function (v, n) { if (!n.isConnected) m.delete(n); }); });
  }
  // 조각만 바뀌었어도 문장째로 찾는다
  function sentenceOf(n) {
    var p = n.parentNode;
    return p && p.nodeType === 1 && p !== document.body && !blocks.has(p) && isSentence(p) ? p : n;
  }
  var observer = new MutationObserver(function (records) {
    flush(records);
    observer.takeRecords(); // 방금 우리가 바꾼 것은 다시 보지 않는다
  });

  // ---------- 버튼 ----------
  var btn = null;
  function paint() {
    document.documentElement.lang = lang;
    Array.prototype.forEach.call(btn.children, function (b) {
      var on = b.dataset.lang === lang;
      b.setAttribute('aria-pressed', on);
      b.style.background = on ? '#173238' : 'transparent';
      b.style.color = on ? '#fff' : '#4a636a';
    });
  }
  function setLang(next) {
    if (next === lang || (next !== 'ko' && next !== 'en')) return;
    if (lang === 'en') toKorean();
    lang = next;
    missing.clear();
    cache.clear();
    if (lang === 'en') toEnglish();
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    paint();
    window.dispatchEvent(new Event('resize')); // 멈춰 있는 캔버스도 새 글자로 다시 그리게 한다
  }
  function mount() {
    btn = document.createElement('div');
    btn.id = 'labLangBtn';
    btn.className = 'lk-ui'; // labkit 이 '실험 조작 수'로 세지 않게
    btn.setAttribute('role', 'group');
    btn.setAttribute('aria-label', '언어 · Language');
    // 오른쪽 위 소리 버튼(30px) 왼쪽 자리
    btn.style.cssText = 'position:absolute;right:46px;top:8px;z-index:60;display:flex;height:30px;padding:2px;border:1px solid #c9d6d2;border-radius:15px;background:#fff;box-sizing:border-box';
    [['ko', 'KO', '한국어'], ['en', 'EN', 'English']].forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.lang = l[0];
      b.textContent = l[1];
      b.title = l[2];
      b.lang = l[0];
      b.style.cssText = 'border:0;border-radius:13px;min-width:38px;padding:0 8px;margin:0;font:700 13px/1 sans-serif;cursor:pointer';
      b.addEventListener('click', function () { setLang(l[0]); });
      btn.appendChild(b);
    });
    document.body.appendChild(btn);
    // 제목이 버튼 밑으로 들어가지 않게 첫 줄 오른쪽을 비운다
    var h1 = document.querySelector('h1');
    if (h1) {
      var gap = document.createElement('div');
      gap.setAttribute('aria-hidden', 'true');
      gap.style.cssText = 'float:right;width:120px;height:24px';
      h1.parentNode.insertBefore(gap, h1);
    }
    if (lang === 'en') toEnglish();
    paint();
    document.documentElement.classList.remove('lab-lang-wait');
  }
  // labkit 예측 고르기 단추는 칸의 값을 바로 바꾸므로 누른 뒤에 한 번 더 본다
  document.addEventListener('click', function () {
    if (lang === 'en') document.querySelectorAll('.lk-in').forEach(doInput);
  });
  // CSV 파일 이름
  document.addEventListener('click', function (e) {
    var a = lang === 'en' && e.target.closest && e.target.closest('a[download]');
    if (a) a.download = a.download.replace(/_기록\.csv$/, '_records.csv');
  }, true);

  // 영어로 열 때 한국어가 잠깐 보였다 바뀌지 않게 한다
  if (lang === 'en') {
    var st = document.createElement('style');
    st.textContent = '.lab-lang-wait body{visibility:hidden}';
    document.head.appendChild(st);
    document.documentElement.classList.add('lab-lang-wait');
    setTimeout(function () { document.documentElement.classList.remove('lab-lang-wait'); }, 3000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  window.labLang = {
    get: function () { return lang; },
    set: setLang,
    missing: function () { return Array.from(missing); }
  };
})();
