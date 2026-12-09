// Слова додає лише викладач; масового видалення теми немає.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./harness');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('Учень не може додати слова навіть прямим викликом', async () => {
  const app = await loadApp();
  app.api.currentUser = { email: 'student@gmail.com' };
  await assert.rejects(() => app.fn('insertWordsBatchForEmail')('student@gmail.com', [{ term: 'x', uk: 'ікс' }]), /лише викладач/);
  assert.equal(app.db.rows.length, 0);
});

test('Викладач додає слова як і раніше', async () => {
  const app = await loadApp();
  app.api.currentUser = { email: 'AndreyAntonov2@gmail.com' };
  await app.fn('insertWordsBatchForEmail')('student@gmail.com', [{ term: 'x', uk: 'ікс' }]);
  assert.equal(app.db.rows.length, 1);
});

test('Масового видалення теми в інтерфейсі більше немає', () => {
  assert.equal(/btnAskDeleteTopic|btnConfirmDeleteTopic|confirmingTopicDelete/.test(HTML), false);
});

test('SQL 007 прибирає політику вставки для учнів', () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', '007_teacher_only_inserts.sql'), 'utf8');
  assert.match(sql, /drop policy if exists "Users can insert own cards"/);
});

test('Видалення теми в учня є в кабінеті викладача, але лише для викладача', async () => {
  const app = await loadApp();
  assert.match(HTML, /id="btnTDelTopic"/);
  assert.match(HTML, /async function teacherDeleteTopic\(email, topic\) \{\s*if \(!isTeacherUser\(\)/);
});
