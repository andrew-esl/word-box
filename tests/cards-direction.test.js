// «Картки»: напрямок EN → UK (за замовчуванням), UK → EN, мікс.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

const word = () => ({ id: 'w1', term: 'long-term viability', uk: 'довгострокова життєздатність', def: '', ex: '', syn: [], pos: 'noun', src: 'T', r: 0, iv: 0, ef: 2.5, l: 0, due: 0, t: 0 });
function openCards(app) {
  const handlers = {};
  const container = {
    innerHTML: '',
    querySelector(sel) { return { addEventListener(ev, fn) { handlers[sel + ':' + ev] = fn; } }; },
    querySelectorAll: () => []
  };
  app.fn('runCardsMode')(container);
  return { container, handlers };
}
const setup = async (dir) => {
  const app = await loadApp();
  app.api.state.words = [word()];
  app.api.state.settings.cardDir = dir;
  return app;
};
const front = (html) => html.slice(html.indexOf('<section class="flash-card'));

test('За замовчуванням спершу англійське слово', async () => {
  const app = await loadApp();
  assert.equal(app.api.state.settings.cardDir, 'en_uk');
  app.api.state.words = [word()];
  const { container } = openCards(app);
  assert.match(front(container.innerHTML), /flash-word">long-term viability/);
  assert.equal(front(container.innerHTML).includes('довгострокова'), false);
});

test('UK → EN: спереду значення, слова ще не видно, після відкриття слово з’являється', async () => {
  const app = await setup('uk_en');
  const { container, handlers } = openCards(app);
  const f = front(container.innerHTML);
  assert.match(f, /flash-word flash-word-uk">довгострокова життєздатність/);
  assert.equal(f.includes('long-term viability'), false, 'слово не має бути видно до відкриття');
  assert.match(f, /Торкніться картки, щоб побачити слово/);
  handlers['#btnRev:click']();
  assert.match(front(container.innerHTML), /flash-word">long-term viability/);
});

test('Мікс: напрямок обирається випадково для кожної картки', async () => {
  const real = Math.random;
  try {
    Math.random = () => 0.2;
    const a = await setup('random');
    assert.ok(front(openCards(a).container.innerHTML).includes('flash-word-uk'), 'випало «значення → слово»');
    Math.random = () => 0.9;
    const b = await setup('random');
    assert.equal(front(openCards(b).container.innerHTML).includes('flash-word-uk'), false, 'випало «слово → значення»');
  } finally { Math.random = real; }
});
