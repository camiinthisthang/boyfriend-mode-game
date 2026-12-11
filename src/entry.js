import './style.css';
import '@fontsource/anton/400.css';
import '@fontsource/bowlby-one/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/inter/600-italic.css';
import { readGame, parseGame, setGame } from './game.js';
import { showSetup } from './setup.js';
import { loadGame } from './neon.js';

const q = new URLSearchParams(location.search);
const fail = (t) => { const l = document.getElementById('loading'); if (l) l.textContent = t; };
function startCity(g) {
  const k = document.querySelector('#splash .kicker');
  if (k) k.textContent = `${g.her} left ${g.him} missions${g.city ? ` in ${g.city.n}` : ''}. Do them in real life.`;
  import('./minicity.js').catch(() => fail('The city could not load. Check your connection and refresh.'));
}

if (q.get('watch')) import('./watch.js').then((w) => w.showWatch(q.get('watch')));
else if (q.get('m')) {
  const id = q.get('m');
  loadGame(id).then(({ cfg, progress }) => {
    const g = parseGame(cfg); if (!g) throw new Error('bad game');
    setGame({ ...g, id, key: `n-${id}`, progress }); startCity(readGame());
  }).catch(() => fail('These missions could not load. Check the link and refresh.'));
} else {
  const g = readGame();
  if (g) startCity(g); else showSetup();
}
