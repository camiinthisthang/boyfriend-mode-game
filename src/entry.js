import './style.css';
import '@fontsource/anton/400.css';
import '@fontsource/bowlby-one/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/inter/600-italic.css';
import { readGame } from './game.js';
import { showSetup } from './setup.js';

const g = readGame();
if (g) {
  const k = document.querySelector('#splash .kicker');
  if (k) k.textContent = `${g.her} left ${g.him} missions${g.city ? ` in ${g.city.n}` : ''}. Do them in real life.`;
  import('./minicity.js').catch(() => { document.getElementById('loading').textContent = 'The city could not load. Check your connection and refresh.'; });
} else showSetup();
