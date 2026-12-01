// Вибір кількох тем для вивчення: чипи на головній, пул слів, міграція старого налаштування.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

const w = (i, src) => ({ id: 'w' + i, term: 'word' + i, uk: 'слово' + i, def: '', ex: '', pos: '', src, r: 0, iv: 0, ef: 2.5, l: 0, due: 0, t: 0, added: '2026-11-01' });
const WORDS = [w(1, 'A'), w(2, 'A'), w(3, 'B'), w(4, 'C'), w(5, 'C'), w(6, 'C')];
const mk = async () => { const app = await loadApp(); app.api.state.words = WORDS.map(x => Object.assign({}, x)); app.api.state.settings.focusTopics = []; return app; };
const pool = (app) => app.fn('getActiveWordsPool')().map(x => x.id).sort();

test('Без обраних тем у пулі всі слова', async () => {
  const app = await mk();
  assert.equal(pool(app).length, 6);
});

test('Можна ввімкнути кілька тем одразу, вимкнення повертає слова', async () => {
  const app = await mk();
  const toggle = app.fn('toggleFocusTopic');
  toggle('A'); toggle('B');
  assert.deepEqual(pool(app), ['w1', 'w2', 'w3']);
  toggle('A');
  assert.deepEqual(pool(app), ['w3']);
  toggle('B');
  assert.equal(pool(app).length, 6, 'знято всі — знову всі теми');
});

test('Обрано всі теми — це те саме, що «Усі»; null скидає вибір', async () => {
  const app = await mk();
  const toggle = app.fn('toggleFocusTopic');
  toggle('A'); toggle('B'); toggle('C');
  assert.deepEqual(app.api.state.settings.focusTopics, []);
  toggle('A');
  toggle(null);
  assert.deepEqual(app.api.state.settings.focusTopics, []);
});

test('Старе налаштування focusTopic переходить у список; зниклі теми прибираються', async () => {
  const app = await mk();
  delete app.api.state.settings.focusTopics;
  app.api.state.settings.focusTopic = 'C';
  assert.deepEqual(app.fn('focusTopicList')(), ['C']);
  assert.equal(pool(app).length, 3);
  app.api.state.settings.focusTopics = ['C', 'Видалена'];
  assert.deepEqual(app.fn('focusTopicList')(), ['C']);
});
