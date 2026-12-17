// 한/영 사전(labLangEn)이 들어간 실험마다: 영어로 바꿨을 때 처음 화면에 빠진 글이 없고, 한국어로 되돌리면 처음과 같은지 본다.
// node --test tests/lab-lang.test.cjs   (Playwright 위치는 PLAYWRIGHT_MODULE 로 줄 수 있다)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve(__dirname, '..');
const base = path.join(root, 'fesicsExternal');
const labs = fs.readdirSync(base, { recursive: true })
  .filter((f) => f.endsWith('.html') && !f.startsWith('notes') && fs.readFileSync(path.join(base, f), 'utf8').includes('id="labLangEn"'))
  .map((f) => f.replaceAll('\\', '/'));

test('한/영 전환', async (t) => {
  assert.ok(labs.length, '사전이 든 실험이 하나도 없다');
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': file.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lab of labs) {
      await t.test(lab, async () => {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`http://127.0.0.1:${server.address().port}/fesicsExternal/${encodeURI(lab)}`);
        await page.waitForTimeout(1200); // labkit 이 안내 상자를 다 그릴 때까지
        const text = () => page.evaluate(() => document.body.innerText);
        const before = await text();
        await page.click('#labLangBtn [data-lang=en]');
        await page.waitForTimeout(200);
        assert.deepEqual(await page.evaluate(() => labLang.missing()), []);
        assert.notEqual(await text(), before);
        await page.click('#labLangBtn [data-lang=ko]');
        assert.equal(await text(), before);
        assert.deepEqual(errors, []);
        await page.close();
      });
    }
  } finally {
    await browser.close();
    server.close();
  }
});
