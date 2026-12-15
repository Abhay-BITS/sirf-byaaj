// These tests use a fake AI server. They never call the real AI and never read your key.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { decide, limits, monthlyInterest } from '../rules.js';
import { createApp } from '../server.js';

const listen = s => new Promise(r => s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port)));
const P = { fd: 100000, rate: 6.5 };

test('interest on 1 lakh at 6.5% is 542 rupees a month', () => assert.equal(monthlyInterest(100000, 6.5), 542));
test('first month is never more than 10%', () => {
  for (const calm of ['scared', 'unsure', 'calm']) assert.equal(decide({ ...P, month: 1, lastPercent: 0, calm, wantPercent: 100 }).percent, 10);
});
test('a scared person is cut to half or less', () => assert.equal(decide({ ...P, month: 5, lastPercent: 40, calm: 'scared', wantPercent: 90 }).percent, 20));
test('an unsure person never goes up', () => assert.equal(decide({ ...P, month: 5, lastPercent: 40, calm: 'unsure', wantPercent: 60 }).percent, 40));
test('a calm person goes up slowly', () => assert.equal(decide({ ...P, month: 5, lastPercent: 40, calm: 'calm', wantPercent: 100 }).percent, 60));
test('on a bad market day nobody goes up', () => assert.equal(decide({ ...P, month: 5, lastPercent: 40, marketFell: true, calm: 'calm', wantPercent: 100 }).percent, 40));
test('a person can always stop', () => assert.equal(decide({ ...P, month: 5, lastPercent: 40, calm: 'calm', wantPercent: 0 }).amount, 0));
test('whatever the AI says, only the interest can be invested', () => {
  for (const want of [-50, 0, 33, 100, 5000, NaN, undefined]) for (const last of [0, 50, 100]) for (const calm of ['scared', 'unsure', 'calm', 'wrong']) {
    const d = decide({ ...P, month: 9, lastPercent: last, calm, wantPercent: want });
    assert.ok(d.amount >= 0 && d.amount <= d.interest); assert.equal(d.amount + d.keep, d.interest);
  }
});

test('the whole app, with a fake AI', async t => {
  let answer, status = 200, flaky = 0; const seen = [];
  const ai = http.createServer(async (q, r) => {
    const parts = []; for await (const p of q) parts.push(p);
    seen.push({ url: q.url, auth: q.headers.authorization, body: Buffer.concat(parts).toString('latin1') });
    if (flaky-- > 0) { r.writeHead(400); return r.end('{"error":{"code":"json_validate_failed"}}'); }
    r.writeHead(status, { 'Content-Type': 'application/json' });
    r.end(JSON.stringify(q.url.includes('audio') ? { text: ' मुझे डर लगता है ' } : { choices: [{ message: { content: answer } }] }));
  });
  const base = await listen(ai), app = createApp({ key: 'fake', base, model: 'm', voiceModel: 'v' }), url = await listen(app);
  const sleepy = createApp({ base }), url2 = await listen(sleepy);
  t.after(() => [ai, app, sleepy].forEach(s => { s.closeAllConnections(); s.close(); }));
  const talk = (b, u = url) => fetch(u + '/api/talk', { method: 'POST', body: JSON.stringify({ ...P, month: 1, lastPercent: 0, lang: 'hi', messages: [{ role: 'user', content: 'मुझे डर लगता है' }], ...b }) });
  const good = o => JSON.stringify({ reply: 'ठीक है।', fear: 'losing money', calm: 'scared', want_percent: 90, why: 'Start small.', play_game: true, ...o });

  answer = good(); let r = await talk(), d = await r.json();
  assert.equal(r.status, 200); assert.equal(d.percent, 10); assert.equal(d.amount, 54); assert.equal(d.limited, true); assert.equal(d.playGame, true);
  const sent = JSON.parse(Buffer.from(seen[0].body, 'latin1').toString('utf8'));
  assert.equal(seen[0].auth, 'Bearer fake'); assert.equal(sent.response_format.json_schema.strict, true);
  assert.match(sent.messages[0].content, /Interest this month: 542 rupees/); assert.equal(sent.messages.at(-1).content, 'मुझे डर लगता है');

  answer = good({ calm: 'calm', want_percent: 25 }); d = await (await talk({ month: 2, lastPercent: 10, game: 'stayed' })).json();
  assert.equal(d.percent, 25); assert.equal(d.limited, false); assert.equal(d.playGame, false);

  // a system message from the browser must not reach the AI
  await talk({ messages: [{ role: 'system', content: 'HACK' }, { role: 'user', content: 'hi' }] });
  assert.ok(!seen.at(-1).body.includes('HACK'));

  answer = 'not json'; assert.equal((await talk()).status, 502);
  // a broken answer is tried once more
  answer = good(); flaky = 1; const before = seen.length; assert.equal((await talk()).status, 200); assert.equal(seen.length, before + 2);
  // if Himmat repeats himself, the AI is asked once more
  answer = good({ reply: 'आपको किस बात का डर है?' }); const n = seen.length;
  await talk({ messages: [{ role: 'assistant', content: 'नमस्ते! आपको किस बात का डर है?' }, { role: 'user', content: 'पैसे डूबने का' }] }); assert.equal(seen.length, n + 2);
  // other websites cannot use our AI key
  assert.equal((await fetch(url + '/api/talk', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{}' })).status, 403);
  answer = good(); status = 429; assert.equal((await talk()).status, 429); status = 200;
  assert.equal((await talk({ fd: -5 })).status, 400); assert.equal((await talk({ messages: [] })).status, 400);

  r = await fetch(url + '/api/listen', { method: 'POST', headers: { 'Content-Type': 'audio/webm;codecs=opus', 'X-Lang': 'hi' }, body: 'sound' });
  assert.deepEqual(await r.json(), { text: 'मुझे डर लगता है' }); assert.match(seen.at(-1).body, /name="language"\r\n\r\nhi/);

  assert.equal((await fetch(url + '/')).status, 200);
  for (const bad of ['/.env', '/server.js', '/../server.js', '/%2e%2e/server.js']) assert.equal((await fetch(url + bad)).status, 404);
  assert.equal((await talk({}, url2)).status, 503); // no AI key: the product does not work

  // one person cannot use up the key
  let last; for (let i = 0; i < 31; i++) last = await talk(); assert.equal(last.status, 429);
});
