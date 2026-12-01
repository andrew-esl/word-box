// Перемикач «Вивчені / Вивчені + нові» і режими «Склади речення», «Зайве слово».
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

const w = (i, src, r, ex) => ({ id: 'w' + i, term: 'word' + i, uk: 'слово' + i, def: '', ex: ex || '', pos: '', src, r, iv: 0, ef: 2.5, l: 0, due: 0, t: 0, added: '2026-11-01' });
const mk = async (words) => { const app = await loadApp(); app.api.state.words = words; app.api.state.settings.focusTopics = []; app.api.state.settings.modePool = 'all'; return app; };

test('modePoolWords: «Вивчені» лишає лише слова з r > 0', async () => {
  const app = await mk([w(1, 'A', 2), w(2, 'A', 0), w(3, 'B', 1)]);
  assert.equal(app.fn('modePoolWords')().length, 3);
  app.api.state.settings.modePool = 'learned';
  assert.deepEqual(app.fn('modePoolWords')().map(x => x.id).sort(), ['w1', 'w3']);
});

test('Режими додано до MODES_META', async () => {
  const app = await loadApp();
  const ids = app.api.MODES_META.map(m => m.id);
  assert.ok(ids.includes('sentence') && ids.includes('oddword'));
});

test('sentenceTokens: приймає 3–14 слів, відкидає решту', async () => {
  const app = await loadApp();
  const t = app.fn('sentenceTokens');
  assert.deepEqual(t('I [missed] the bus'), ['I', 'missed', 'the', 'bus']);
  assert.equal(t('Too short'), null);
  assert.equal(t(''), null);
  assert.equal(t(Array(15).fill('a').join(' ')), null);
});

test('buildOddQuestions: зайве слово з іншої теми, решта три з однієї', async () => {
  const words = [w(1, 'A', 0), w(2, 'A', 0), w(3, 'B', 0), w(4, 'B', 0), w(5, 'B', 0), w(6, 'B', 0)];
  const app = await mk(words);
  const qs = app.fn('buildOddQuestions')([words[0]], words, 3);
  assert.equal(qs.length, 1);
  const q = qs[0];
  assert.equal(q.topic, 'B');
  assert.equal(q.options.length, 4);
  assert.equal(q.group.length, 3);
  assert.ok(q.group.every(g => g.src === 'B'));
  assert.equal(q.options.filter(o => o.src === 'A').length, 1);
});

test('buildOddQuestions: без іншої теми з 3 словами питань немає', async () => {
  const words = [w(1, 'A', 0), w(2, 'A', 0), w(3, 'B', 0)];
  const app = await mk(words);
  assert.equal(app.fn('buildOddQuestions')(words, words, 3).length, 0);
});

// ───────────── «Знайди помилку» ─────────────
const cw = (i, src, coll, ex) => Object.assign(w(i, src, 0, ex || ''), { term: 'term' + i, coll });
const COLL = [
  cw(1, 'A', ['make a [decision]', 'reach a [decision]'], 'We had to make a decision quickly.'),
  cw(2, 'A', ['take a [risk]', 'run a [risk]']),
  cw(3, 'A', ['pay [attention] to', 'draw [attention] to']),
  cw(4, 'B', ['do [homework]', 'finish [homework]']),
  cw(5, 'B', ['catch a [cold]', 'have a [cold]']),
  cw(6, 'B', ['depend [on]', 'rely [on]'])
];

test('buildFixQuestions: помилка — підмінений партнер, слово картки лишається, а правильна відповідь серед варіантів', async () => {
  const app = await mk(COLL);
  for (let k = 0; k < 20; k++) {
    const qs = app.fn('buildFixQuestions')(COLL, COLL, 6);
    assert.ok(qs.length > 0);
    for (const q of qs) {
      assert.equal(q.options.length, 3);
      assert.ok(q.options.includes(q.correct));
      assert.notEqual(q.wrong, q.correct);
      assert.equal(q.tokens.length, q.fixed.length);
      assert.equal(q.tokens[q.wrongIdx].replace(/[.,;!?]+$/, '').toLowerCase(), q.wrong);
      assert.equal(q.fixed[q.wrongIdx].replace(/[.,;!?]+$/, '').toLowerCase(), q.correct.toLowerCase());
      // хибне сполучення не збігається з жодною відомою колокацією
      const known = new Set(COLL.flatMap(x => x.coll.map(p => p.replace(/[\[\]]/g, '').toLowerCase())));
      const plainWrong = q.tokens.join(' ').toLowerCase().replace(/[.,;!?]/g, '');
      assert.equal([...known].some(p => plainWrong.includes(p)), false, plainWrong);
    }
  }
});

test('buildFixQuestions: без достатнього запасу хибних слів питань немає', async () => {
  const few = [cw(1, 'A', ['make a [decision]'])];
  const app = await mk(few);
  assert.equal(app.fn('buildFixQuestions')(few, few, 3).length, 0);
});

test('Режим «Знайди помилку» є в MODES_META', async () => {
  const app = await loadApp();
  assert.ok(app.api.MODES_META.some(m => m.id === 'collfix'));
});
