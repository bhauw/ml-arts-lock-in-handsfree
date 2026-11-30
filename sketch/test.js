// lock in · model test: run a Teachable Machine model on folders of saved photos
// (from ?collect) and count how often it calls them right.
// Scored the way the sketch acts: a guess under minConf (70%) is "unsure" and ignored.
// The saved photos are already mirrored like the live camera, so they are not flipped here.
const MIN_CONF = HandsFree.DEFAULTS.minConf;
const CLASSES = ['working', 'phone'];
const CALLS = ['working', 'phone', 'away', 'unsure'];
const MAX_MISSES = 60; // thumbnails shown per folder
const $ = id => document.getElementById(id);
const isPhoto = f => /\.(jpe?g|png|webp)$/i.test(f.name);
const photos = cls => [...$(cls).files].filter(isPhoto);
const status = msg => { $('status').textContent = msg; };
const pct = (n, of) => `${Math.round((100 * n) / of)}%`;

for (const cls of CLASSES) {
  $(cls).addEventListener('change', () => {
    const n = photos(cls).length;
    $(cls + 'Count').textContent = n ? `${n} photos` : 'no photos in that folder';
  });
}
$('run').addEventListener('click', run);

async function run() {
  const sets = CLASSES.map(cls => ({ cls, files: photos(cls) })).filter(s => s.files.length);
  if (!sets.length) return status('Pick a folder of working or phone photos first.');
  let url = $('modelUrl').value.trim() || 'model/';
  if (url.endsWith('model.json')) url = url.slice(0, -'model.json'.length);
  if (!url.endsWith('/')) url += '/';
  url = new URL(url, location.href).href; // ml5 needs a full link, like the sketch uses

  $('run').disabled = true;
  status('Loading model…');
  let classifier;
  try {
    // ml5 can report "ready" even for a link that isn't there, so check it exists first
    const res = await fetch(url + 'metadata.json');
    if (!res.ok) throw new Error(`metadata ${res.status}`);
    classifier = await loadClassifier(url + 'model.json');
  } catch (e) { $('run').disabled = false; return status("Couldn't load that model. Check the link (it should end in /)."); }

  const card = el('div', 'card');
  card.append(el('div', 'model', `model: ${url}`));
  const score = el('div', 'score', '…');
  card.append(score);
  $('results').prepend(card);

  const right = [];
  for (const set of sets) {
    const tally = Object.fromEntries(CALLS.map(c => [c, 0]));
    const misses = [];
    for (let i = 0; i < set.files.length; i++) {
      status(`Testing ${set.cls} photos: ${i + 1} of ${set.files.length}`);
      let img, top;
      try {
        img = await loadImage(set.files[i]);
        top = (await classify(classifier, img))[0];
      } catch (e) {
        if (img) URL.revokeObjectURL(img.src);
        tally.unsure++; // an unreadable photo or a stuck model counts against it
        continue;
      }
      const label = HandsFree.normalizeLabel(top.label) || top.label;
      const call = top.confidence >= MIN_CONF ? label : 'unsure';
      tally[call] = (tally[call] || 0) + 1;
      if (call !== set.cls && misses.length < MAX_MISSES) misses.push({ img, text: `${label} ${Math.round(top.confidence * 100)}%` });
      else URL.revokeObjectURL(img.src);
    }
    right.push(tally[set.cls] / set.files.length);
    card.append(setRow(set, tally, misses));
  }
  // balanced: each class counts the same, however many photos it has
  const avg = right.reduce((a, b) => a + b, 0) / right.length;
  score.textContent = `${Math.round(avg * 100)}% right` + (right.length > 1 ? ' (average of both)' : '');
  status('Done. Test another model and its card stacks on top of this one.');
  $('run').disabled = false;
}

function setRow(set, tally, misses) {
  const n = set.files.length;
  const row = el('div', 'set');
  row.append(el('b', '', `${set.cls} photos · ${n}`));
  const bar = el('div', 'bar');
  for (const c of CALLS) {
    if (!tally[c]) continue;
    const seg = el('span', c);
    seg.style.width = pct(tally[c], n);
    seg.title = `${c}: ${tally[c]}`;
    bar.append(seg);
  }
  row.append(bar);
  row.append(el('p', 'small', CALLS.filter(c => tally[c]).map(c => `${pct(tally[c], n)} ${c}`).join(' · ')));
  if (misses.length) {
    const wrong = n - tally[set.cls];
    row.append(el('p', 'small', `Wrong or unsure${wrong > misses.length ? ` (first ${misses.length} of ${wrong})` : ''}:`));
    const grid = el('div', 'misses');
    for (const m of misses) {
      const fig = el('figure');
      m.img.alt = m.text;
      fig.append(m.img, el('figcaption', '', m.text));
      grid.append(fig);
    }
    row.append(grid);
  }
  return row;
}

function loadClassifier(modelJson) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 30000);
    const c = ml5.imageClassifier(modelJson, () => { clearTimeout(timer); resolve(c); });
  });
}
function classify(classifier, img) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no answer')), 20000);
    classifier.classify(img, results => { clearTimeout(timer); resolve(results); });
  });
}
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
