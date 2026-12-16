/* Design lab: switch the title font and the emphasis style live (shown with ?design, remembered) */
const FONTS = [
  ['inter', 'Inter', 'actuelle', null],
  ['instrument', 'Instrument Serif', 'ancienne', 'Instrument+Serif'],
  ['bodoni', 'Bodoni Moda', 'style July 01', 'Bodoni+Moda:opsz,wght@6..96,400;6..96,500'],
  ['gloock', 'Gloock', 'affiche', 'Gloock'],
  ['fraunces', 'Fraunces', 'doux, rétro', 'Fraunces:opsz,wght@9..144,300;9..144,400'],
  ['young', 'Young Serif', 'atelier', 'Young+Serif'],
  ['dmserif', 'DM Serif Display', 'classique', 'DM+Serif+Display'],
  ['caslon', 'Libre Caslon Display', 'raffiné', 'Libre+Caslon+Display'],
  ['isans', 'Instrument Sans', 'sans chaleureux', 'Instrument+Sans:wght@400;500'],
  ['grotesk', 'Space Grotesk', 'sans technique', 'Space+Grotesk:wght@400;500'],
];
const EMPH = [['color', 'Couleur'], ['italic', 'Italique'], ['mark', 'Surligné']];
const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

function load(f) {
  if (!f[3] || document.getElementById('fl-' + f[0])) return;
  const l = document.createElement('link'); l.id = 'fl-' + f[0]; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=' + f[3] + '&display=swap'; document.head.appendChild(l);
}
export function applyDesign() {
  const f = FONTS.find((x) => x[0] === get('twc-font', 'inter')) || FONTS[0];
  load(f);
  const st = document.documentElement.style;
  if (f[0] === 'inter') st.removeProperty('--serif'); else st.setProperty('--serif', "'" + f[1] + "'," + (f[0] === 'isans' || f[0] === 'grotesk' ? 'Inter,sans-serif' : 'Georgia,serif'));
  document.documentElement.dataset.font = f[0];
  document.documentElement.dataset.emph = get('twc-emph', 'color');
}
export function designLab() {
  try { const q = new URLSearchParams(location.search); if (q.has('design')) set('twc-design', q.get('design') === '0' ? '' : '1'); } catch (e) {}
  if (get('twc-design', '') !== '1' || document.getElementById('dlab')) return;
  const w = document.createElement('div'); w.id = 'dlab'; w.className = 'dlab';
  const chips = (list, key, cur) => list.map((x) => '<button type="button" data-k="' + key + '" data-v="' + x[0] + '" class="dlc' + (x[0] === cur ? ' on' : '') + '">' + x[1] + (x[2] ? '<small>' + x[2] + '</small>' : '') + '</button>').join('');
  const draw = () => {
    w.innerHTML = '<button type="button" class="dlt" aria-expanded="' + w.classList.contains('open') + '" aria-label="Typographie">Aa</button>'
      + '<div class="dlp"><div class="dlh">Police des titres</div><div class="dlg">' + chips(FONTS, 'twc-font', get('twc-font', 'inter')) + '</div>'
      + '<div class="dlh">Mise en avant</div><div class="dlg dlg3">' + chips(EMPH, 'twc-emph', get('twc-emph', 'color')) + '</div>'
      + '<a class="dlx" href="?design=0">Masquer ce panneau</a></div>';
  };
  draw(); document.body.appendChild(w);
  w.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.classList.contains('dlt')) { w.classList.toggle('open'); draw(); return; }
    set(t.dataset.k, t.dataset.v); applyDesign(); draw();
  });
}
