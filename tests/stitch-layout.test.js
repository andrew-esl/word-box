// Новий вигляд у стилі Stitch: головна, «Практика» з групами, «Вибір», «Картки» з трьома оцінками.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./harness');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const mk = (id, extra = {}) => ({ id, term: 'term ' + id, uk: 'слово ' + id, def: '', ex: '', syn: [], pos: 'noun', src: 'T', r: 0, iv: 0, ef: 2.5, l: 0, due: 0, t: 0, ...extra });

function box() {
  const handlers = {}, groups = {};
  const container = {
    innerHTML: '',
    querySelector(sel) { return { addEventListener(ev, fn) { handlers[sel + ':' + ev] = fn; }, scrollLeft: 0 }; },
    querySelectorAll(sel) {
      const ids = [...container.innerHTML.matchAll(/data-g="(\w+)"/g)].map(m => m[1]);
      if (sel !== '[data-g]') return [];
      return ids.map(g => ({ dataset: { g }, addEventListener(ev, fn) { groups[g] = fn; } }));
    }
  };
  return { container, handlers, groups };
}

test('«Практика»: кожен режим потрапив рівно в одну групу', () => {
  const src = HTML.slice(HTML.indexOf('function renderModesTab'), HTML.indexOf('function startMode'));
  const ids = [...src.matchAll(/ids: \[([^\]]+)\]/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(x => x[1]));
  const meta = [...HTML.slice(HTML.indexOf('const MODES_META'), HTML.indexOf('let currentTab')).matchAll(/id: '(\w+)'/g)].map(m => m[1]);
  assert.deepEqual([...ids].sort(), [...meta].sort(), 'групи мають покривати всі режими без повторів');
  assert.match(src, /data-mode="irregular"/, 'неправильні дієслова теж у «Практиці»');
});

test('Привітання без імені — просто «Привіт!», без зайвої коми', () => {
  const src = HTML.slice(HTML.indexOf('function renderStudyDashboard'), HTML.indexOf('function renderModesTab'));
  assert.match(src, /userGreetingName\(\) \? `<span>Привіт,<\/span><br>\$\{escapeHtml\(userGreetingName\(\)\)\}!` : 'Привіт!'/);
});

test('Розминка дня — 5 питань, «Складні слова» — лише слова з помилками', async () => {
  const app = await loadApp();
  app.api.state.settings.modePool = 'all';
  app.api.state.words = Array.from({ length: 12 }, (_, i) => mk('w' + i, { l: i < 3 ? 2 : 0 }));
  const a = box();
  app.fn('runChoiceMode')(a.container, null, { count: 5 });
  assert.match(a.container.innerHTML, /Вибір · 1 \/ 5/);
  const b = box();
  app.fn('runChoiceMode')(b.container, null, { hard: true });
  assert.match(b.container.innerHTML, /Вибір · 1 \/ 3/);
});

test('«Картки»: три оцінки, «Ще раз» повертає картку через дві', async () => {
  const app = await loadApp();
  app.api.state.settings.cardDir = 'en_uk';
  app.api.state.words = ['a', 'b', 'c', 'd'].map(id => mk(id));
  const { container, handlers, groups } = box();
  app.fn('runCardsMode')(container);
  const first = /class="flash-word">([^<]+)</.exec(container.innerHTML)[1];
  handlers['#btnRev:click']();
  assert.deepEqual(Object.keys(groups).sort(), ['again', 'good', 'hard'], 'кнопок оцінки має бути три');
  assert.match(container.innerHTML, /Ще раз<\/span><span class="g-time">через 2 картки/);
  groups.again();
  const seen = [];
  for (let i = 0; i < 3; i++) {
    seen.push(/class="flash-word">([^<]+)</.exec(container.innerHTML)[1]);
    handlers['#btnRev:click']();
    groups.good();
  }
  assert.equal(seen[2], first, 'після двох інших карток повертається та сама');
});

// ───────────── Свайп у «Картках» і нижня панель (відгук 19.12) ─────────────
test('Нижня панель: звичайна, на всю ширину, не плаваюча капсула', () => {
  assert.match(HTML, /\.nav-tabs \{ position: fixed; left: 0; right: 0; bottom: 0;[^}]*border-top: 1px solid var\(--border\)/);
  assert.equal(/\.nav-tabs-inner \{[^}]*border-radius: var\(--radius-pill\)/.test(HTML), false, 'повернулась капсула');
  assert.equal(/\.nav-tabs \{ background: transparent/.test(HTML), false);
});

test('«Слова»: додавання без випадного «+»: дві звичайні кнопки викладача', () => {
  const src = HTML.slice(HTML.indexOf('function renderWordsTab'), HTML.indexOf('function openFilterSheet'));
  assert.equal(/id="btnAddMenu"|id="addMenu"/.test(src), false, 'лишилось меню «+»');
  assert.match(src, /id="btnAddCode"[^>]*>[^<]*з коду/);
  assert.match(src, /id="btnAddSingle"[^>]*>[^<]*(Одне слово|\+ Слово)/);
});

test('Свайп: вправо — «Знаю» (good), вліво — «Ще раз» (again); кнопки і клавіші лишаються', () => {
  const src = HTML.slice(HTML.indexOf('function attachSwipe'), HTML.indexOf('function known()'));
  assert.match(src, /grade\(dir > 0 \? 'good' : 'again'\)/);
  assert.match(src, /SWIPE_PX/);
  assert.match(HTML, /e\.key === 'ArrowRight'[^;]*;\s*grade\('good'\)/);
  assert.match(HTML, /e\.key === 'ArrowLeft'[^;]*;\s*grade\('again'\)/);
  assert.match(HTML, /\.flash-card \{[^}]*touch-action: pan-y/, 'свайп не повинен блокувати вертикальну прокрутку');
});

test('Картки: кнопки «Показати значення» немає; значення відкривається тапом по картці', () => {
  const src = HTML.slice(HTML.indexOf('function renderCard()'), HTML.indexOf('function known()'));
  assert.equal(/<button[^>]*id="btnRev"/.test(src), false, 'повернулась кнопка');
  assert.match(src, /class="flash-card\$\{justRevealed[^"]*"\$\{revealed \? '' : ` id="btnRev" role="button" tabindex="0"/);
  assert.match(src, /Торкніться картки, щоб побачити значення/);
  assert.match(HTML, /@keyframes flash-reveal/);
  assert.match(HTML, /prefers-reduced-motion: reduce\) \{ \.flash-card\.is-revealing/);
});

test('«Практика»: праворуч у рядках і плитках режимів немає лічильника слів', () => {
  const src = HTML.slice(HTML.indexOf('function renderModesTab'), HTML.indexOf('function startMode'));
  assert.equal(/mode-count/.test(src), false);
  assert.equal(/ сл\./.test(src), false);
});

test('Тема: кнопка світла ↔ темна стоїть у шапці поруч із шестірнею', async () => {
  const gear = HTML.indexOf('id="btnSettingsOpen"');
  const head = HTML.slice(HTML.lastIndexOf('<header', gear), HTML.indexOf('</header>', gear));
  assert.ok(head.includes('id="btnThemeToggle"') && head.indexOf('id="btnThemeToggle"') < head.indexOf('id="btnSettingsOpen"'));
  assert.equal(/id="btnThemeToggle"[^>]*hidden/.test(HTML), false);
  const app = await loadApp();
  app.api.state.settings.theme = 'light';
  app.fn('cycleTheme')();
  assert.equal(app.api.state.settings.theme, 'dark');
  app.fn('cycleTheme')();
  assert.equal(app.api.state.settings.theme, 'light', 'два тапи повертають світлу, без «системної» посередині');
});

test('«Картки»: «Знаю» / «Ще раз» / «Важко» мають кольори від --accent-h, не червоний із зеленим', () => {
  assert.match(HTML, /--cue-no: oklch\([^)]*var\(--accent-h\) \+ 160/);
  assert.match(HTML, /--cue-hard: oklch\([^)]*var\(--accent-h\) \+ 80/);
  assert.match(HTML, /\.flash-grades \.grade-again \{ border-bottom-color: var\(--cue-no\)/);
  const swipe = HTML.slice(HTML.indexOf('.flash-card[data-swipe="right"]::after'), HTML.indexOf('.swipe-hint {'));
  assert.equal(/var\(--(success|danger)/.test(swipe), false, 'у свайпі лишились червоний/зелений');
});
