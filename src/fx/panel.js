// Small "Graphics" panel: quality level, tone mapping, effect switches and tree seed.
import { QUALITY_NAME, saveQuality } from './quality.js';

export function createPanel({ toggles, toneMappings, onTone, onSeed }) {
  const wrap = document.createElement('div');
  wrap.id = 'gfx';
  wrap.innerHTML = `
    <button type="button" class="pill" id="gfxBtn" aria-expanded="false">Graphics</button>
    <div id="gfxMenu" hidden>
      <label>Quality <select id="gfxQuality"><option>low</option><option>medium</option><option>high</option></select></label>
      <label>Tone mapping <select id="gfxTone">${Object.keys(toneMappings).map((n) => `<option>${n}</option>`).join('')}</select></label>
      <div id="gfxToggles"></div>
      <label>Tree shape <input type="range" id="gfxSeed" min="1" max="40" value="31"></label>
      <div id="gfxFps"></div>
    </div>`;
  document.body.appendChild(wrap);
  const $ = (id) => wrap.querySelector('#' + id);
  $('gfxBtn').addEventListener('click', () => {
    const menu = $('gfxMenu');
    menu.hidden = !menu.hidden;
    $('gfxBtn').setAttribute('aria-expanded', String(!menu.hidden));
  });
  $('gfxQuality').value = QUALITY_NAME;
  $('gfxQuality').addEventListener('change', (e) => saveQuality(e.target.value));
  $('gfxTone').addEventListener('change', (e) => onTone(toneMappings[e.target.value]));
  $('gfxSeed').addEventListener('input', (e) => onSeed(Number(e.target.value)));
  for (const [label, set] of toggles) {
    const l = document.createElement('label');
    l.innerHTML = `${label} <input type="checkbox" checked>`;
    l.querySelector('input').addEventListener('change', (e) => set(e.target.checked));
    $('gfxToggles').appendChild(l);
  }
  return {
    fps: (text) => { $('gfxFps').textContent = text; },
    uncheck: (label) => {
      for (const l of $('gfxToggles').children) if (l.textContent.trim() === label) l.querySelector('input').checked = false;
    },
  };
}
