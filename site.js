'use strict';

// Navigation and appearance adapted from Rongsheng Wang's template.
// https://github.com/w-r-s/w-r-s.github.io/blob/main/assets/academic-glass.js
const root = document.documentElement;
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const navLinks = $$('.glass-nav a');
const sections = navLinks.map(link => $(link.hash));
const papers = $$('.papers article');
const filters = $$('.filters button');
const dialog = $('#citation');
const bib = $('#citation pre');
const statusLine = $('#citation [role=status]');
const viewer = $('#lightbox');
const themeButton = $('#appearance');
const indicator = $('.indicator');
const zh = () => root.lang === 'zh-CN';
const label = (en, cn) => zh() ? cn : en;
const isDark = () => root.dataset.theme === 'dark';
const headerEdge = () => $('.glass-header').getBoundingClientRect().bottom;

function localize() {
  document.title = label('Jingmeng Li 李景萌 | Minzu University of China', '李景萌 Jingmeng Li | 中央民族大学');
  $$('[data-zh-label]').forEach(el => {
    el.dataset.enLabel ??= el.getAttribute('aria-label');
    const description = label(el.dataset.enLabel, el.dataset.zhLabel);
    el.setAttribute('aria-label', description);
    if (el.tagName === 'BUTTON') el.title = description;
  });
  for (const paper of papers) {
    const img = paper.querySelector('.figure img');
    img.dataset.enAlt ??= img.alt;
    img.alt = label(img.dataset.enAlt, img.dataset.zhAlt);
    paper.querySelector('.bib').setAttribute('aria-label',
      label('BibTeX for ', 'BibTeX 引用 · ') + paper.querySelector('h3').textContent);
  }
}

let scheduled = false;
function highlightNavigation() {
  scheduled = false;
  const edge = headerEdge() + 50;
  const distance = root.scrollHeight - innerHeight;
  let current = 0;
  sections.forEach((section,i) => { if (section.getBoundingClientRect().top <= edge) current = i; });
  if (distance > 0 && scrollY >= distance - 3) current = sections.length-1;
  navLinks.forEach((link,i) => {
    if (current === i) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
  const link = navLinks[current];
  indicator.style.width = link.offsetWidth + 'px';
  indicator.style.transform = 'translateX(' + link.offsetLeft + 'px)';
  const ratio = distance > 0 ? Math.min(1,Math.max(0,scrollY / distance)) : 0;
  $('.reading-progress').style.transform = 'scaleX(' + ratio + ')';
}
function scheduleNavigation() {
  if (!scheduled) { scheduled = true; requestAnimationFrame(highlightNavigation); }
}

function updateURL(name, value) {
  const url = new URL(location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  // Some browsers disallow history changes on local files.
  try { history.replaceState(null, '', url.href); } catch {}
}

$('#language').addEventListener('click', () => {
  const edge = headerEdge() + 40;
  const anchor = $$('main > section, .topics article, .papers article:not([hidden]), main ol:not(.visit-list) > li')
    .filter(node => node.getClientRects().length && node.getBoundingClientRect().top <= edge).at(-1) || sections[0];
  const offset = anchor.getBoundingClientRect().top;
  const bottom = innerHeight + scrollY >= root.scrollHeight - 2 && scrollY > 0;
  root.lang = zh() ? 'en' : 'zh-CN';
  localize();
  updateURL('lang', zh() ? 'zh' : '');
  if (bottom) window.scrollTo(0,root.scrollHeight);
  else window.scrollBy(0,anchor.getBoundingClientRect().top - offset);
  highlightNavigation();
});

function filterPapers(type) {
  if (!filters.some(button => button.dataset.filter === type)) type = 'all';
  for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === type));
  for (const paper of papers) paper.hidden = type !== 'all' && type !== paper.dataset.type;
  highlightNavigation();
}
for (const button of filters) {
  button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    filterPapers(filter);
    updateURL('type', filter === 'all' ? '' : filter);
  });
}

function citation(paper) {
  const {type, venue, pages, volume, number, articleno, doi, bibKey} = paper.dataset;
  const journal = type === 'journal';
  const title = paper.querySelector('h3').textContent.trim();
  const authors = paper.querySelector('.authors').textContent.trim().split(', ').join(' and ');
  const year = paper.querySelector('time').textContent;
  const fields = {
    title: '{' + title + '}',
    author: authors,
    [journal ? 'journal' : 'booktitle']: venue.replace('–','--'),
    year, volume, number, articleno, pages, doi,
    url: paper.querySelector('h3 a').href
  };
  const entries = Object.entries(fields).filter(([,value]) => value)
    .map(([name,value]) => '  ' + name + ' = {' + value + '}');
  const key = bibKey || 'li' + year + paper.id.replaceAll('-','');
  return '@' + (journal ? 'article' : 'inproceedings') + '{' + key +
    ',\n' + entries.join(',\n') + '\n}';
}

for (const paper of papers) {
  paper.querySelector('.bib').addEventListener('click', () => {
    bib.textContent = citation(paper);
    statusLine.textContent = '';
    dialog.showModal();
    bib.scrollTop = 0;
  });
}
const labViewer = $('#lab-viewer');
$('.lab-logo').addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !labViewer.showModal) return;
  event.preventDefault();
  labViewer.showModal();
});
for (const modal of [dialog, viewer, labViewer]) {
  modal.addEventListener('click', event => {
    if (event.target !== modal) return;
    const rect = modal.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) modal.close();
  });
}

let noticeTimer;
async function copyText(node, feedback) {
  try {
    await navigator.clipboard.writeText(node.textContent.trim());
    feedback.textContent = label('Copied', '已复制');
  } catch {
    const selection = document.getSelection();
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
    feedback.textContent = label('Text selected. Please copy it manually.', '已选中文字，请手动复制');
  }
  if (feedback.id === 'notice') {
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { feedback.textContent = ''; }, 2400);
  }
}
for (const row of $$('.email-pair')) {
  row.querySelector('.copy-mail').addEventListener('click', () => copyText(row.querySelector('a'), $('#notice')));
}
$('#copy-bib').addEventListener('click', () => copyText(bib, statusLine));


// The figure viewer follows the active publication filter.
let shown = 0;
let collection = [];
function showFigure(position) {
  shown = (position + collection.length) % collection.length;
  const paper = collection[shown];
  const img = paper.querySelector('.figure img');
  const preview = $('.image-area img');
  preview.src = img.src;
  $('#original').href = img.src;
  preview.alt = img.alt;
  $('#figure-title').textContent = paper.querySelector('.venue span').textContent + ' ' + paper.querySelector('time').textContent;
  $('#figure-caption').textContent = img.alt;
  $('#figure-index').textContent = (shown + 1) + ' / ' + collection.length;
  viewer.scrollTop = 0;
}
for (const paper of papers) {
  const figure = paper.querySelector('.figure');
  figure.setAttribute('aria-haspopup','dialog');
  figure.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    collection = papers.filter(item => !item.hidden);
    showFigure(collection.indexOf(paper));
    viewer.showModal();
  });
}
$('#previous').addEventListener('click', () => showFigure(shown - 1));
$('#next').addEventListener('click', () => showFigure(shown + 1));
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight') showFigure(shown + 1);
  if (event.key === 'ArrowLeft') showFigure(shown - 1);
});

// Draw the marginal dot fields and the landscape only when their size or theme changes.
function draw(canvas, paint) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h || getComputedStyle(canvas).visibility === 'hidden') return;
  const scale = Math.min(2,window.devicePixelRatio || 1);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale,scale);
  paint(ctx,w,h);
}
function marginContours(ctx,w,h) {
  const reach = Math.min(385,(w - 900) / 2);
  if (reach < 45) return;
  ctx.fillStyle = isDark() ? '#78c7ee' : '#2b7fa0';
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < 38; i++) {
      const t = i / 37;
      for (let x = 1; x < reach; x += 6) {
        const u = x / reach;
        const curve = Math.sin(u * 4.2 + 2.5*t) * (41 + 36*t);
        const y = 202 + 268*t + curve - 116*u;
        ctx.globalAlpha = (1-u)**1.35 * (.08 + .32*Math.sin(Math.PI*t));
        ctx.beginPath();
        ctx.arc(side ? w-x : x,side ? h-155-y : y, .7 + .55*t,0,Math.PI*2);
        ctx.fill();
      }
    }
  }
}
function landscape(ctx,w,h) {
  const dark = isDark(), sky = ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0, dark ? '#0c151e' : '#ffffff');
  sky.addColorStop(.27, dark ? '#162d43' : '#cfdfeb');
  sky.addColorStop(.65, '#3a6b89');
  sky.addColorStop(1, '#102f48');
  ctx.fillStyle = sky;
  ctx.fillRect(0,0,w,h);
  const layers = dark ? ['#203c54','#1a374e','#142f47','#0e2439','#091928'] :
    ['#95b8cf','#5e91b1','#346989','#1c4c6c','#10354f'];
  layers.forEach((color,k) => {
    const height = u => {
      const ridge = Math.sin(u*8.5 + k*1.84)*.063 + Math.sin(u*17 + k*.9)*.022 + Math.sin(35*u+k)*.009;
      return h*(.158 + k*.093 + ridge*Math.min(1,w/700) - .085*Math.cos(Math.PI*2*u));
    };
    const fill = ctx.createLinearGradient(0,h*k*.09,0,h);
    fill.addColorStop(0,color);
    fill.addColorStop(1,dark ? '#06111f' : '#071d32');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0,h);
    for (let x=0; x<=w; x+=1) ctx.lineTo(x,height(x/w));
    ctx.lineTo(w,h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d2f1ff';
    for(let j=0;j<17;j++){
      for(let x=0;x<=w;x+=5){
        const u=x/w, y=height(u)+4+j*(3.8+Math.cos(8*u+k+j*.08));
        ctx.globalAlpha=(.04+.27*(1-j/17))*(.2+.8*Math.cos(Math.PI*u)**2);
        ctx.fillRect(x,y,1.1,1.1);
      }
    }
    ctx.globalAlpha=1;
  });
  const shade = ctx.createLinearGradient(0,0,0,h);
  shade.addColorStop(.04,'rgba(5,22,40,0)');
  shade.addColorStop(.36,'rgba(5,22,40,.48)');
  shade.addColorStop(.8,'rgba(5,22,40,.16)');
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,w,h);
}
function renderContours() {
  draw($('#field'),marginContours);
  draw($('#landscape'),landscape);
}
themeButton.addEventListener('click', () => {
  root.dataset.theme = isDark() ? 'light' : 'dark';
  themeButton.setAttribute('aria-pressed',String(isDark()));
  try {localStorage.setItem('jingmeng-appearance',root.dataset.theme);} catch {}
  renderContours();
});

root.classList.add('js');
themeButton.setAttribute('aria-pressed',String(isDark()));
localize();
filterPapers(new URLSearchParams(location.search).get('type'));
window.addEventListener('scroll',scheduleNavigation,{passive:true});
window.addEventListener('resize',scheduleNavigation);
window.addEventListener('load',scheduleNavigation);
document.fonts.ready.then(scheduleNavigation);
if ('ResizeObserver' in window) {
  const sizes = new ResizeObserver(() => {renderContours(); scheduleNavigation()});
  sizes.observe($('footer'));
  sizes.observe($('#field'));
} else {
  window.addEventListener('resize',renderContours);
}
renderContours();
