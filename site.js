'use strict';
const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const getPref = key => { try { return localStorage.getItem('shiyuki.' + key); } catch { return null; } };
const setPref = (key, value) => { try { localStorage.setItem('shiyuki.' + key, value); } catch {} };
const translated = all('[data-en]').map(el => [el, el.textContent, el.dataset.en]);
const labels = all('[data-label]').map(el => [el, el.getAttribute('aria-label'), el.dataset.label]);
const defaultTitle = document.title;
const description = one('meta[name="description"]');
const defaultDescription = description.content;
const motion = one('#motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let animated = !reduced.matches && getPref('petals') !== 'off';
function motionLabel() {
  const en = document.documentElement.lang === 'en';
  motion.setAttribute('aria-pressed', String(animated));
  motion.title = animated ? (en ? 'Pause petals' : 'Остановить лепестки') : (en ? 'Start petals' : 'Включить лепестки');
  motion.querySelector('use').setAttribute('href', animated ? '#pause' : '#play');
}
function translate(lang) {
  document.documentElement.lang = lang;
  const en = lang === 'en';
  document.title = en ? 'Shiyuki — Older Genshin Impact builds and closed betas' : defaultTitle;
  description.content = en
    ? 'Launch older Genshin Impact builds and closed beta versions on a local server with Shiyuki. Download for Windows or Ubuntu, choose a build and follow the installation guide.'
    : defaultDescription;
  for (const [el, ru, english] of translated) el.textContent = en ? english : ru;
  for (const [el, ru, english] of labels) el.setAttribute('aria-label', en ? english : ru);
  for (const button of all('[data-lang]')) button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  motionLabel();
}
translate(getPref('lang') === 'en' ? 'en' : 'ru');
for (const button of all('[data-lang]')) button.onclick = () => {
  translate(button.dataset.lang);
  setPref('lang', button.dataset.lang);
};

const nav = one('nav');
const menu = one('#navButton');
function showMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
  nav.classList.toggle('visible', open);
}
menu.onclick = () => showMenu(!nav.classList.contains('visible'));
document.addEventListener('click', event => { if (!menu.contains(event.target)) showMenu(false); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('visible')) {
    showMenu(false);
    menu.focus();
  }
});
one('.verify').onclick = () => { one('#checks').open = true; };
if (location.hash === '#checks') one('#checks').open = true;

const tabs = all('.choose button');
function guide(current) {
  for (const tab of tabs) {
    tab.setAttribute('aria-pressed', String(tab === current));
    document.getElementById(tab.getAttribute('aria-controls')).hidden = tab !== current;
  }
}
tabs.forEach(tab => { tab.onclick = () => guide(tab); });
all('.platform').forEach((a, i) => { a.addEventListener('click', () => guide(tabs[i])); });
guide(tabs[0]);

const dialog = one('dialog');
const gallery = all('.shots a');
let slide = 0;
function view(index) {
  slide = (index + gallery.length) % gallery.length;
  const item = gallery[slide];
  one('#photo').src = item.href;
  one('#photo').alt = item.querySelector('b').textContent;
  one('#caption').textContent = one('#photo').alt + '  ·  ' + (slide + 1) + ' / ' + gallery.length;
}
if (dialog.showModal) gallery.forEach((item, index) => {
  item.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    view(index);
    dialog.showModal();
  };
});
one('#prev').onclick = () => view(slide - 1);
one('#next').onclick = () => view(slide + 1);
one('#dismiss').onclick = () => dialog.close();
dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
dialog.onkeydown = event => {
  if (event.key === 'ArrowRight') view(slide + 1);
  if (event.key === 'ArrowLeft') view(slide - 1);
};
let touchStart;
dialog.addEventListener('touchstart', event => { touchStart = event.changedTouches[0].clientX; }, {passive:true});
dialog.addEventListener('touchend', event => {
  const shift = touchStart - event.changedTouches[0].clientX;
  if (Math.abs(shift) > 50) view(slide + Math.sign(shift));
}, {passive:true});

// Draw each petal on its own tilted plane. The projected width changes as it turns.
const canvas = one('canvas');
const ctx = canvas.getContext('2d');
const petal = new Path2D('M0 1.12 C-.12 .68 -1.03 -.1 -.46 -.88 Q-.31 -1.06 -.05 -.74 Q.17 -1.14 .41 -.92 C.97 -.44 .38 .71 0 1.12Z');
const fold = new Path2D('M0 1.12 Q.12 -.04 -.05 -.74 Q.17 -1.14 .41 -.92 C.97 -.44 .38 .71 0 1.12Z');
const tint = ctx.createLinearGradient(-.5,-1,.45,1.1);
tint.addColorStop(0,'#fff2fd');
tint.addColorStop(.47,'#ffa8e6');
tint.addColorStop(1,'#c781fa');
const rand = (low, high) => low + Math.random() * (high - low);
let width, height, petals, frame, last, visible = true, time = 0;
function newPetal(initial) {
  const depth = Math.random() ** 1.5;
  return {x:initial ? rand(0,width) : rand(0,width*1.22), y:initial ? rand(0,height) : -18,
    size:(3.3 + 9.5 * depth) * (width < 660 ? .74 : 1), fall:rand(20,34)+22*depth,
    drift:rand(8,30), phase:rand(0,6.28), spin:rand(.8,2.1), sway:rand(13,28),
    alpha:rand(.46,.79)+.18*depth};
}
function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  petals = Array.from({length:Math.min(69,Math.max(17,Math.round(width/29)))}, () => newPetal(true));
  paint(0);
}
function paint(dt) {
  ctx.clearRect(0,0,width,height);
  if (reduced.matches && !animated) return;
  for (let i=0;i<petals.length;i++) {
    const p = petals[i];
    const t = p.phase + p.spin * time;
    p.y += dt * (p.fall + 9*Math.sin(t*1.8));
    p.x += dt * (p.sway*Math.sin(t) - p.drift - 12*Math.sin(time*.52));
    if (p.y > height+20 || p.x < -30) { petals[i] = newPetal(false); continue; }
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.rotate(.77 + .8*Math.cos(t*.74) + .38*Math.sin(t*1.3));
    ctx.scale(p.size*(.13+.87*Math.abs(Math.cos(t))),p.size);
    ctx.globalAlpha = p.alpha * (p.x < Math.min(width*.6,680) && p.y>height*.26 ? .45 : 1);
    ctx.fillStyle = tint;
    ctx.fill(petal);
    ctx.fillStyle = '#fffaff66';
    ctx.fill(fold);
    ctx.restore();
  }
}
function tick(now) {
  if (!last) last = now;
  const diff = now-last;
  if (diff >= (width<660 ? 32 : 16)) {
    const dt = Math.min(.055,diff/1000);
    time += dt;
    paint(dt);
    last = now;
  }
  frame = requestAnimationFrame(tick);
}
function syncMotion() {
  cancelAnimationFrame(frame);
  last = 0;
  if (visible && !document.hidden && animated) frame = requestAnimationFrame(tick);
  else paint(0);
  motionLabel();
}
motion.onclick = () => {
  animated = !animated;
  setPref('petals', animated ? 'on' : 'off');
  syncMotion();
};
reduced.addEventListener('change', () => { animated = !reduced.matches && getPref('petals') !== 'off'; syncMotion(); });
document.addEventListener('visibilitychange',syncMotion);
new ResizeObserver(resize).observe(canvas);
resize();
new IntersectionObserver(entries => { visible = entries[0].isIntersecting; syncMotion(); }).observe(canvas);
syncMotion();
