// Quiz for any module: needs window.QUESTIONS, window.TOPICS and window.PARTS from the module's folder, and the viewer (window.lab).
{
const Q = window.QUESTIONS, TOPICS = window.TOPICS, box = document.getElementById('quizbox'), $ = id => document.getElementById(id), lab = window.lab;
const KEY = 'dentistryhub-quiz' + location.pathname.replace(/index\.html$/, '').replace(/.*\/([^/]+)\/$/, '-$1');
let saved = { best: {}, right: {}, tries: 0 }; try { saved = { ...saved, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const part = id => id === 'mRoot' || id === 'dRoot' ? window.PARTS[id].n : window.PARTS[id]?.n || id, low = t => t[0].toLowerCase() + t.slice(1);
let list = [], at = 0, results = [], touched = null, kind = 'short';

// how many questions of each topic the student has answered correctly at least once
const learned = t => Q.filter(q => q.topic === t && saved.right[q.q + (q.part || '')]).length, size = t => Q.filter(q => q.topic === t).length;
const bars = f => `<ul class="bars">${Object.entries(TOPICS).map(([t, n]) => { const [a, b] = f(t); return b ? `<li><span>${n}</span><i><b style="width:${a / b * 100}%"></b></i><em>${a} of ${b}</em></li>` : ''; }).join('')}</ul>`;

function open() {
  document.body.classList.add('testing'); $('toQuiz').setAttribute('aria-pressed', true); $('toExplore').setAttribute('aria-pressed', false);
  lab.s.quiz = () => {}; lab.scene({}); start();
}
function close() { document.body.classList.remove('testing'); $('toQuiz').setAttribute('aria-pressed', false); $('toExplore').setAttribute('aria-pressed', true); lab.again(); }
function start() {
  lab.s.quiz = () => {};
  const best = [['short', 'Quick quiz'], ['all', 'Full quiz']].filter(([k]) => saved.best[k]).map(([k, n]) => `${n}: best ${saved.best[k][0]} of ${saved.best[k][1]}`).join('. ');
  box.innerHTML = `<h2>Test yourself</h2><p>Answer questions and find structures on the model. You see the answer and a short explanation each time.</p>
    <button class="go" id="short">Quick quiz, 10 questions</button><button id="full">Full quiz, ${Q.length} questions</button>
    <h3>Your progress</h3>${best ? `<p>${best}.</p>` : ''}${bars(t => [learned(t), size(t)])}<p class="small">Questions you have answered correctly at least once. Saved on this device only.</p>${saved.tries ? '<button class="quiet" id="wipe">Clear my progress</button>' : ''}`;
  $('short').onclick = () => begin('short', mix(Object.keys(TOPICS).flatMap(t => { const all = mix(Q.filter(q => q.topic === t)), act = all.find(q => q.find || q.mark); return [act, all.find(q => q !== act && !q.find && !q.mark)]; })));
  $('full').onclick = () => begin('all', mix(Q)); if ($('wipe')) $('wipe').onclick = () => { saved = { best: {}, right: {}, tries: 0 }; keep(); start(); };
}
const toModel = () => { if (innerWidth <= 760) document.querySelector('main').scrollIntoView({ block: 'start' }); }; // on a phone the model is above the question
function begin(k, qs) { kind = k; list = qs; at = 0; results = []; ask(); }
const score = () => results.filter(Boolean).length;
function ask() {
  const q = list[at]; touched = null; lab.scene({ ...q.scene, mark: q.mark });
  box.innerHTML = `<div class="top"><span>Question ${at + 1} of ${list.length}</span><b>Score ${score()}</b></div><div class="track" aria-hidden="true">${list.map((_, i) => `<i class="${i < at ? results[i] ? 'yes' : 'no' : i === at ? 'now' : ''}"></i>`).join('')}</div>
    <p class="topic">${TOPICS[q.topic]}</p><h2 tabindex="-1" id="ask">${q.q}</h2>${q.hint ? `<p>${q.hint}</p>` : ''}<div id="body"></div><div id="said" role="status"></div>`;
  if (q.find) {
    $('body').innerHTML = '<p class="pickline" id="picked">Touch it on the model. You can turn and zoom first.</p><button class="go" id="check" disabled>Check my answer</button><button class="quiet" id="skip">I don’t know, show me</button>';
    lab.s.quiz = id => { touched = id; lab.paint(/^(mRoot|dRoot|trunk|horn|canal|chamber)$/.test(id) || window.PARTS[id] ? id : null); $('picked').textContent = 'You have selected a part of the model. Check it, or touch another part.'; $('check').disabled = false; };
    $('check').onclick = () => answer([].concat(q.find).includes(touched), touched); $('skip').onclick = () => answer(false, null);
  } else {
    lab.s.quiz = () => {};
    $('body').innerHTML = `<div class="answers">${mix(q.a).map(a => `<button type="button">${a}</button>`).join('')}</div>`;
    $('body').querySelectorAll('button').forEach(b => b.onclick = () => { $('body').querySelectorAll('button').forEach(o => { o.disabled = true; if (o.textContent === q.a[0]) o.className = 'yes'; else if (o === b) o.className = 'no'; }); answer(b.textContent === q.a[0]); });
  }
  box.scrollTop = 0; $('ask').focus({ preventScroll: true }); toModel();
}
function answer(ok, id) {
  const q = list[at]; results[at] = ok; lab.s.quiz = () => {}; if (q.find) $('body').innerHTML = '';
  if (ok) saved.right[q.q + (q.part || '')] = 1; saved.tries++; keep();
  const miss = q.find ? id ? `You touched the ${low(part(id))}.` : 'Here it is on the model.' : `The answer is: ${q.a[0]}.`;
  $('said').className = ok ? 'yes' : 'no'; $('said').innerHTML = `<b>${ok ? 'Correct' : q.find && !id ? 'No problem' : 'Not quite'}</b><p>${ok ? '' : miss + ' '}${q.why}</p>${q.mark || !q.part ? '' : '<p class="small">It is now coloured teal on the model.</p>'}<button class="go" id="on">${at + 1 < list.length ? 'Next question' : 'See my result'}</button>`;
  box.querySelector('.top b').textContent = 'Score ' + score(); box.querySelectorAll('.track i')[at].className = ok ? 'yes' : 'no'; if (q.part) lab.paint(q.part);
  $('on').onclick = () => { at++; at < list.length ? ask() : end(); }; $('on').focus({ preventScroll: true }); $('on').scrollIntoView({ block: 'nearest' });
}
function end() {
  const n = score(), total = list.length, wrong = list.filter((_, i) => !results[i]), old = saved.best[kind]; if (kind !== 'again' && (!old || n > old[0])) { saved.best[kind] = [n, total]; keep(); } lab.scene({});
  box.innerHTML = `<h2 tabindex="-1" id="ask">You scored ${n} of ${total}</h2><p>${n === total ? 'Every answer was correct.' : n / total >= .7 ? 'Good work. Look again at the ones you missed.' : 'Explore the model again, then try once more.'}</p>${bars(t => [list.filter((q, i) => q.topic === t && results[i]).length, list.filter(q => q.topic === t).length])}
    ${wrong.length ? `<button class="go" id="again">Practise the ${wrong.length} I missed</button>` : ''}<button id="new">New quiz</button><button id="back2">Back to exploring</button>${wrong.length ? `<h3>To review</h3><ul class="review">${wrong.map(q => `<li><b>${q.mark || q.find ? TOPICS[q.topic] + ': ' : ''}${q.q}</b> ${q.why}</li>`).join('')}</ul>` : ''}`;
  if ($('again')) $('again').onclick = () => begin('again', mix(wrong)); $('new').onclick = start; $('back2').onclick = close; box.scrollTop = 0; $('ask').focus({ preventScroll: true });
}
$('toQuiz').onclick = () => { if (!document.body.classList.contains('testing')) open(); }; $('toExplore').onclick = () => { if (document.body.classList.contains('testing')) close(); };
if (location.hash === '#quiz') open();
window.quizTest = { get q() { return list[at]; }, get results() { return results; } };
}
