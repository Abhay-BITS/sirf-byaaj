function face(p){const C={happy:[24,11,'M98 132 Q125 158 152 132','open'],cheer:[25,12,'M96 128 Q125 172 154 128 Z','fill'],think:[24,11,'M104 140 Q125 134 146 140','open'],scared:[30,7,'M94 144 Q104 130 114 144 T134 144 T154 144','open'],push:[24,10,'M100 142 H150','open'],off:[0,0,'M104 140 H146','open']}[p],off=p==='off';
 const arm={happy:'M22 150 Q-6 168 4 196 M228 150 Q256 168 246 196',cheer:'M22 140 Q-14 108 -4 66 M228 140 Q264 108 254 66',think:'M22 150 Q-6 168 4 196 M228 160 Q262 150 214 128',scared:'M22 130 Q-12 92 20 60 M228 130 Q262 92 230 60',push:'M22 128 Q-10 120 -34 112 M28 164 Q-8 164 -34 154',off:'M22 160 Q8 190 12 222 M228 160 Q242 190 238 222'}[p];
 const eye=x=>off?`<path d="M${x-18} 92 l36 18 M${x+18} 92 l-36 18" stroke="#14246B" stroke-width="8" stroke-linecap="round"/>`:`<circle cx="${x}" cy="96" r="${C[0]}" fill="#fff"/><circle class="pu" cx="${x+(p==='push'?-9:0)}" cy="${96+(p==='think'?-9:0)}" r="${C[1]}" fill="#14246B"/>`;
 return `<g class="bod"><path d="M88 214 V252 M162 214 V252" stroke="#008EC0" stroke-width="18" stroke-linecap="round"/><path d="${arm}" fill="none" stroke="#008EC0" stroke-width="17" stroke-linecap="round"/><rect x="22" y="24" width="206" height="198" rx="50" fill="#14246B" stroke="#fff" stroke-width="7"/><rect x="42" y="44" width="166" height="122" rx="36" fill="${off?'#A9B2CC':'#00B9F1'}"/>${eye(88)}${eye(162)}<path class="mouth" d="${C[2]}" fill="${C[3]==='fill'?'#E4204C':'none'}" stroke="#14246B" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M92 186 H158 M104 202 H146" stroke="${off?'#A9B2CC':'#00B9F1'}" stroke-width="8" stroke-linecap="round"/></g>`}
const $ = id => document.getElementById(id);
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const S = { month: 1, lastPercent: 0, now: null, history: [], messages: [], game: 'none', marketFell: false, busy: false, crash: null };

const fd = () => Number($('fd').value.replace(/[^\d]/g, '')) || 0;
const rate = () => Number($('rate').value) || 0;
const interest = () => Math.round(fd() * rate() / 1200);
const mood = p => { $('him').innerHTML = face(p); };

function show() {
  const n = S.now;
  $('mtitle').textContent = 'Month ' + S.month;
  $('amt').textContent = inr(n ? n.amount : 0);
  $('of').textContent = 'to invest from ' + inr(n ? n.interest : interest()) + ' interest';
  $('fill').style.width = (n ? n.percent : 0) + '%';
  $('why').textContent = n ? n.why + (n.limited ? ' (Safety rule: the AI wanted ' + n.aiWanted + '%, the limit was ' + n.percent + '%.)' : '') : 'Talk to Himmat. He will pick how much.';
  $('next').disabled = !n || S.busy;
  $('fell').disabled = S.busy || !S.history.length || S.marketFell;
  $('hist').hidden = !S.history.length;
  $('hist').replaceChildren(...S.history.map(p => { const i = document.createElement('i'); i.style.height = p + '%'; i.title = p + '% of the interest'; return i; }));
  $('fd').disabled = $('rate').disabled = S.messages.length > 0;
}
function say(text, who) {
  const d = document.createElement('div'); d.className = 'm ' + (who || ''); d.textContent = text;
  $('log').append(d); $('log').scrollTop = 1e9; return d;
}
function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text), hi = /[ऀ-ॿ]/.test(text);
  u.lang = hi ? 'hi-IN' : 'en-IN';
  const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === u.lang); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function setBusy(b) { S.busy = b; ['send', 'mic', 'text', 'play'].forEach(i => { $(i).disabled = b; }); show(); }

// Every message goes to the AI. If the AI is off, nothing here works. That is the point.
async function talk(text, visible = true) {
  if (S.busy || !text.trim()) return;
  if (visible) say(text, 'me');
  S.messages.push({ role: 'user', content: text });
  setBusy(true); const wait = say('…');
  try {
    const r = await fetch('/api/talk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      fd: fd(), rate: rate(), month: S.month, lastPercent: S.lastPercent, game: S.game, marketFell: S.marketFell, lang: $('lang').value, messages: S.messages }) });
    const d = await r.json(); if (!r.ok) throw new Error(d.error);
    wait.remove(); say(d.reply); S.messages.push({ role: 'assistant', content: d.reply }); S.now = d;
    $('mood').textContent = d.fear ? 'You are worried about: ' + d.fear : { scared: 'You sound scared', unsure: 'You sound unsure', calm: 'You sound calm' }[d.calm];
    mood({ scared: 'think', unsure: 'happy', calm: 'cheer' }[d.calm]); speak(d.reply);
    if (d.playGame) { const b = document.createElement('button'); b.textContent = 'Play the crash game'; b.style.alignSelf = 'flex-start'; b.onclick = () => { if (!S.busy) { b.remove(); play(); } }; $('log').append(b); $('log').scrollTop = 1e9; }
  } catch (e) {
    wait.remove(); S.messages.pop(); say(e.message || 'Something went wrong. Please try again.', 'err'); mood('off');
    if (visible) $('text').value = text;
  } finally { setBusy(false); $('text').focus(); }
}

$('form').onsubmit = e => { e.preventDefault(); const t = $('text').value; $('text').value = ''; talk(t); };
$('next').onclick = () => {
  S.history.push(S.now.percent); S.lastPercent = S.now.percent; S.month++; S.now = null; S.marketFell = false; show();
  talk('(A new month has started. Ask me how I feel now.)', false);
};
$('fell').onclick = () => { S.marketFell = true; talk('(The market fell a lot today. Call me first and ask how I feel.)', false); };

/* voice in */
let rec = null, starting = false;
$('mic').onclick = async () => {
  if (rec) { rec.stop(); return; }
  if (starting || S.busy) return;
  starting = true; setBusy(true); $('mic').textContent = 'Wait…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), parts = [];
    const r = rec = new MediaRecorder(stream);
    r.ondataavailable = e => parts.push(e.data);
    r.onstop = async () => {
      rec = null; stream.getTracks().forEach(t => t.stop()); $('mic').className = ''; $('mic').textContent = 'Speak';
      setBusy(true); const wait = say('Listening…'); let text = '';
      try {
        const res = await fetch('/api/listen', { method: 'POST', headers: { 'Content-Type': r.mimeType || 'audio/webm', 'X-Lang': $('lang').value }, body: new Blob(parts) });
        const d = await res.json(); if (!res.ok) throw new Error(d.error); text = d.text;
        if (!text) throw new Error('I could not hear you. Please try again.');
      } catch (e) { say(e.message, 'err'); } finally { wait.remove(); setBusy(false); }
      if (text) talk(text);
    };
    if (window.speechSynthesis) speechSynthesis.cancel();
    r.start(); $('mic').disabled = false; $('mic').className = 'on'; $('mic').textContent = 'Stop';
  } catch { rec = null; $('mic').textContent = 'Speak'; setBusy(false); say('I need your permission to use the microphone. You can also type.', 'err'); }
  finally { starting = false; }
};

/* crash game, on real prices, scaled to this person's interest */
async function play() {
  S.crash ??= await (await fetch('/crash-2020.json')).json();
  const { crash, oneYearLater } = S.crash, k = interest() / 542, N = crash.length; // the prices file uses 542 rupees a month
  const o = document.createElement('div'); o.className = 'over';
  o.innerHTML = '<div class="game"><h2>Don’t press SELL for 10 seconds</h2><div class="v"></div><svg viewBox="0 0 860 210"></svg><p>This is your invested interest in March 2020. Prices are real. Messages are made up.</p><button id="sell">SELL</button><div class="fdsafe"></div></div>';
  document.body.append(o); const g = o.firstChild, q = s => g.querySelector(s); q('.fdsafe').textContent = 'Your FD: ' + inr(fd()) + '. Still the same.';
  const msg = ['Everyone is selling!', 'Papa: Beta, paisa nikaal lo!', 'MARKET DOWN 8%', 'Friend: Bhai, sell kar de!', 'MARKET DOWN 13% TODAY'];
  const val = u => { const f = u * (N - 1), i = Math.min(N - 2, Math.floor(f)); return (crash[i][1] + (crash[i + 1][1] - crash[i][1]) * (f - i)) * k; };
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, t0 = performance.now(); let done = false, shown = 0;
  const end = (sold, v) => {
    done = true; S.game = sold ? 'sold' : 'stayed'; o.querySelectorAll('.pop').forEach(e => e.remove()); g.style.transform = '';
    g.innerHTML = '<h2></h2><p></p><button>Tell Himmat</button><div class="fdsafe"></div>';
    q('h2').textContent = sold ? 'You sold at ' + inr(v) + '. That’s okay.' : 'You stayed! You have himmat.';
    q('p').textContent = 'One year later, still adding every month, it was ' + inr(oneYearLater[1] * k) + ' from ' + inr(oneYearLater[2] * k) + ' put in. Not every crash comes back this fast.';
    q('.fdsafe').textContent = 'Your FD the whole time: ' + inr(fd());
    q('button').onclick = () => { o.remove(); if ($('form').hidden) return; talk(sold ? '(I played the crash game. I got scared and pressed SELL.)' : '(I played the crash game. I stayed calm and did not sell.)', false); };
    q('button').focus();
  };
  q('#sell').onclick = () => end(true, val(Math.min(1, (performance.now() - t0) / 10000)));
  (function f(now) {
    if (done) return; const t = Math.max(0, (now - t0) / 1000), u = Math.min(1, t / 10), n = Math.floor(u * (N - 1)) + 1;
    q('.v').textContent = inr(val(u));
    q('svg').innerHTML = '<path d="M' + crash.slice(0, n).map((c, i) => (i / (N - 1) * 860).toFixed(1) + ' ' + (195 - (c[1] - 5000) / 4000 * 180).toFixed(1)).join('L') + '" fill="none" stroke="#FF5C7F" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>';
    if (!calm) g.style.transform = `translate(${Math.sin(t * 61) * u * 14}px,${Math.cos(t * 47) * u * 9}px)`;
    if (shown < msg.length && t > 1.2 + shown * 1.7) { const p = document.createElement('div'); p.className = 'pop'; p.textContent = msg[shown]; p.style.left = [6, 62, 10, 66, 34][shown] + '%'; p.style.top = [18, 26, 60, 64, 8][shown] + '%'; o.append(p); shown++; }
    if (t >= 10) return end(false); requestAnimationFrame(f);
  })(t0);
}
$('play').onclick = play;
['fd', 'rate'].forEach(i => { $(i).oninput = show; });
$('fd').onblur = () => { $('fd').value = fd().toLocaleString('en-IN'); };

$('yes').onclick = () => {
  if (fd() < 1000 || rate() < 1 || rate() > 15) return say('Please check your FD amount (₹1,000 or more) and interest rate (1 to 15%).', 'err');
  $('consent').hidden = true; $('form').hidden = false;
  const hi = { hi: 'नमस्ते! मैं हिम्मत हूँ। निवेश के बारे में सोचकर आपको किस बात का डर लगता है?', en: 'Namaste! I am Himmat. What scares you about investing?' };
  const t = hi[$('lang').value] || hi.en; say(t); S.messages.push({ role: 'assistant', content: t }); speak(t); show(); $('text').focus();
};
fetch('/api/health').then(r => r.json()).then(h => {
  mood(h.ai ? 'happy' : 'off');
  if (!h.ai) { $('mood').textContent = 'Asleep: no AI key'; $('yes').disabled = true; say('Himmat is asleep. He is an AI and needs an AI key. Without AI, this product does not work. See README.md.', 'err'); }
});
show();
