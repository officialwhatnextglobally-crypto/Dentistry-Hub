// The list of modules on the front page, in order. To add one:
// 1. Give it its own folder beside lower-first-molar/ with index.html, content.js, questions.js and its model.
// 2. In its entry below, add  folder: 'folder-name'  and it opens. Without a folder it shows "Coming soon".
window.MODULES = [
  { name: 'Dental anatomy', folder: 'lower-first-molar', open: 'Open the molar', image: 'molar-apart.webp', size: [472, 1437], alt: '3D lower first molar with its layers lifted apart: enamel, dentin, pulp, roots, gum and bone',
    text: 'Lower first molar in six layers, from the gum to the nerves.', parts: ['Enamel', 'Dentin', 'Pulp chamber', 'Roots', 'Root canals'] },
  { name: 'Skull', text: 'The bones of the skull, in colour, and how they fit together.', icon: '<path d="M60 12C32 12 18 31 18 54c0 12 4 19 10 24 3 3 4 7 5 12l7 4v12c5 5 35 5 40 0V94l7-4c1-5 2-9 5-12 6-5 10-12 10-24 0-23-14-42-42-42Z"/><path class="f" d="M31 55c3-7 20-7 22 1 1 9-5 15-12 15-8 0-12-8-10-16Zm58 0c-3-7-20-7-22 1-1 9 5 15 12 15 8 0 12-8 10-16Z"/><path class="f" d="M60 69c-3 4-6 9-5 12 2 2 4 0 5-1 1 1 3 3 5 1 1-3-2-8-5-12Z"/><path d="M40 94c13 4 27 4 40 0M46 90v14M53 91v16M60 92v15M67 91v16M74 90v14"/>' },
  { name: 'Head and neck', text: 'Muscles, vessels and nerves, from the surface inwards.', icon: '<path d="M44 110c2-10 1-16-4-23-11-8-16-20-14-35C29 28 45 14 65 14c22 0 34 15 34 32 0 6 6 13 9 19 1 3-1 4-6 5 1 4 0 6-2 8 1 5 0 8-3 10-5 3-12 1-17 2-2 7-1 13 3 20"/><path d="M56 60c5 14 6 32 4 50M49 82c5 9 7 18 7 28M70 88c-2 7-2 14 0 22"/><path class="a" d="M62 108c2-20-1-31 5-41 4-7 11-9 17-9M66 72c-7-3-11-9-12-17"/>' },
  { name: 'Temporomandibular joint', text: 'The jaw joint and its disc, open and closed.', icon: '<path d="M12 34c14-3 23-4 30-3 5-9 17-10 23-1 3 4 7 5 12 3 9-3 19-4 31-2"/><path d="M42 58c-1-9 4-16 12-16s13 7 11 15c-1 5 0 9 5 13 7 1 11-4 14-13 3 4 5 9 5 16 0 6 6 9 14 11 6 2 7 6 6 12-2 8-9 11-19 11-18 0-33-6-41-17-6-8-7-19-7-32Z"/><path class="a" d="M39 40c7-8 24-9 30 0"/>' },
  { name: 'Brain', text: 'Main parts, deeper structures, then the blood supply.', icon: '<path d="M20 66c-8-10-5-23 5-27 1-12 14-19 24-14 8-9 24-8 30 1 12-2 22 6 22 17 9 6 10 19 2 26-3 9-12 13-21 10-6 6-17 7-24 2-9 6-20 3-23-5-7 0-13-4-15-10Z"/><path d="M76 81c4 5 4 14 3 25M66 82c3 7 4 14 4 24M83 80c8 7 18 5 21-4"/><path d="M27 41c8-2 14 2 15 9M49 25c-3 8 1 14 9 15M57 40c1 10-6 17-16 17M79 27c-7 4-8 11-3 17 6 5 14 3 17-3M35 71c5-8 15-9 23-4 7 4 15 3 20-3M78 64c6 5 14 6 20 3"/>' },
  { name: 'Nervous system', text: 'The nerves of the face and jaws, and where they run.', icon: '<path class="f" d="M60 10c-13 0-21 8-21 18 0 9 7 15 21 15s21-6 21-15c0-10-8-18-21-18Z"/><path d="M60 10v33M48 19c5 2 6 7 3 11M72 19c-5 2-6 7-3 11"/><path class="a" d="M60 43v67"/><path d="M60 56c-12 0-22 5-30 15M60 56c12 0 22 5 30 15M60 69c-10 1-17 6-22 14M60 69c10 1 17 6 22 14M60 84c-7 3-11 11-13 25M60 84c7 3 11 11 13 25M30 71c-5 4-8 9-10 15M90 71c5 4 8 9 10 15"/>' },
  { name: 'Blood vessels', text: 'The arteries and veins of the head, neck and brain.', icon: '<path class="a" d="M52 112c1-17-1-27 0-38 1-12 8-18 8-32 0-11-5-18-13-26"/><path class="a" d="M53 72c-9-6-19-9-31-8M60 44c9-5 17-7 26-18"/><path d="M66 112c-1-16 1-25 1-36 0-10 7-17 17-19 7-1 12-4 17-9M68 78c9 2 17 7 25 17M33 64c-4-4-7-8-8-14M76 34c6 0 12 2 17 6M80 82c2 7 2 13-1 20M49 24c-7-1-13 1-18 6"/>' }];

const showModules = () => { document.getElementById('modules').innerHTML = window.MODULES.map(m => {
  let best = null; try { best = JSON.parse(localStorage.getItem('dentistryhub-quiz-' + m.folder))?.best; } catch {}
  const score = best?.all || best?.short;
  const art = m.image ? `<img src="./assets/${m.image}" alt="${m.alt}" width="${m.size[0]}" height="${m.size[1]}">` : `<svg viewBox="0 0 120 120" aria-hidden="true">${m.icon}</svg>`;
  return `<section class="mod${m.image ? ' open' : ''}">${art}<div><span class="state">${m.folder ? 'Open now' : 'Coming soon'}</span><h2>${m.name}</h2><p>${m.text}</p>`
    + (m.parts ? `<ul>${m.parts.map(p => `<li>${p}</li>`).join('')}</ul>` : '')
    + (m.folder ? `<div class="links"><a href="./${m.folder}/">${m.open || 'Open'}</a><a href="./${m.folder}/#quiz">Take the quiz</a></div>${score ? `<p class="best">Your best ${best.all ? 'full' : 'quick'} quiz score: ${score[0]} of ${score[1]}</p>` : ''}` : '') + '</div></section>';
}).join(''); };
showModules();
addEventListener('pageshow', e => { if (e.persisted) showModules(); }); // a new quiz score shows after the Back button
