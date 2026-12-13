const $ = (id) => document.getElementById(id);
const pristine = '<!doctype html>\n' + document.documentElement.outerHTML;
const snap = JSON.parse($('snapshot').textContent);
const makeId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) =>
    x.toString(16).padStart(2, '0')
  ).join('');
const storeKey = 'shiyin.public.v1.' + (snap.slot || 'collection');
const capped = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');
const text = (s) =>
  String(s ?? '')
    .replace(/[\x00-\x1f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
const fold = (s) =>
  text(s)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '');
const norm = (s) =>
  fold(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .normalize('NFC');
const pad = (x) => String(x).padStart(2, '0');
function duration(x) {
  if (!Number.isFinite(x) || x <= 0) return '—';
  let n = Math.round(x);
  return (
    (n >= 3600 ? Math.floor(n / 3600) + ':' : '') + pad(Math.floor(n / 60) % 60) + ':' + pad(n % 60)
  );
}
function when(x, withTime = true) {
  const d = new Date(x);
  return (
    d.getFullYear() +
    '-' +
    pad(d.getMonth() + 1) +
    '-' +
    pad(d.getDate()) +
    (withTime ? ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '')
  );
}
const make = (tag, cls, str) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (str != null) e.textContent = str;
  return e;
};
const svgNS = 'http://www.w3.org/2000/svg';
function icon(name) {
  const svg = document.createElementNS(svgNS, 'svg'),
    use = document.createElementNS(svgNS, 'use');
  svg.setAttribute('class', 'ic i-' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 24 24');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}
function labelIcon(node, label, name) {
  if (name) node.append(icon(name));
  if (label) node.append(make('span', '', label));
  return node;
}
function button(label, name, fn, cls = 'btn plain') {
  const b = make('button', cls);
  b.type = 'button';
  labelIcon(b, label, name);
  if (fn) b.addEventListener('click', fn);
  return b;
}
function described(e, desc) {
  e.setAttribute('aria-label', desc);
  e.title = desc;
  return e;
}
function box(cls, ...children) {
  const el = make('div', cls);
  el.append(...children.filter(Boolean));
  return el;
}
function link(label, url, name, cls = '') {
  const a = labelIcon(make('a', cls), label, name);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.referrerPolicy = 'no-referrer';
  return a;
}
function tidyUrl(value) {
  if (
    typeof value !== 'string' ||
    value.length > 4096 ||
    !/^(https?):\/\/[^\s<>"\x00-\x1f\\]+$/i.test(value)
  )
    return '';
  try {
    const u = new URL(value);
    if (
      u.username ||
      u.password ||
      u.port ||
      !u.hostname.includes('.') ||
      !u.hostname.match(/^[a-z0-9.-]+$/i) ||
      u.hostname.startsWith('.') ||
      u.hostname.endsWith('.')
    )
      return '';
    if (u.protocol === 'http:') u.protocol = 'https:';
    return u.protocol === 'https:' && u.href.length <= 4096 ? u.href : '';
  } catch {
    return '';
  }
}
function parseShare(input) {
  const raw = String(input || '').trim();
  const urls = raw.match(/https?:\/\/[^\s<>"\u3000\u3001\u3002，！【】《》「」“”]+/gi) || [];
  if (urls.length !== 1) return '';
  let s = urls[0].replace(/[、。，；！）》」’”】]+$/gu, '');
  if (raw !== s) s = s.replace(/[.,;!]+$/, '');
  while (s.endsWith(')') && s.split(')').length > s.split('(').length) s = s.slice(0, -1);
  return tidyUrl(s);
}
const host = (u) => new URL(u).hostname.replace(/^www\./, '');
function encoded(s) {
  return encodeURIComponent(s.toWellFormed ? s.toWellFormed() : s.replace(/[\ud800-\udfff]/g, ' '));
}
const providers = {
  bili: {
    name: 'B 站',
    icon: 'bili',
    build: (q) => 'https://search.bilibili.com/all?keyword=' + encoded(q),
  },
  yt: {
    name: 'YouTube',
    icon: 'yt',
    build: (q) => 'https://www.youtube.com/results?search_query=' + encoded(q),
  },
  cloud: {
    name: '网易云音乐',
    icon: 'cloud',
    build: (q) => 'https://music.163.com/#/search/m/?s=' + encoded(q) + '&type=1',
  },
  qq: {
    name: 'QQ 音乐',
    icon: 'qq',
    build: (q) => 'https://y.qq.com/n/ryqq_v2/search?w=' + encoded(q) + '&t=song',
  },
  hifi: {
    name: 'HiFiTi',
    icon: 'hifi',
    build: (q) => 'https://www.hifiti.com/search.htm?keyword=' + encoded(q),
  },
  google: {
    name: 'Google',
    icon: 'search',
    build: (q) => 'https://www.google.com/search?q=' + encoded(q),
  },
  baidu: { name: '百度', icon: 'search', build: (q) => 'https://www.baidu.com/s?wd=' + encoded(q) },
};
const providerIds = Object.keys(providers);
const platforms = {
  QQ音乐: { name: 'QQ 音乐', short: 'QQ', icon: 'qq' },
  网易云音乐: { name: '网易云音乐', short: '网易云', icon: 'cloud' },
  TG: { name: 'Telegram', short: 'TG', icon: 'tg' },
  HiFiTi: { name: 'HiFiTi', short: 'HiFiTi', icon: 'hifi' },
  本地导入: { name: '本地导入', short: '本地', icon: 'download' },
  示例歌单: { name: '示例歌单', short: '示例', icon: 'disc' },
  手动添加: { name: '手动添加', short: '手动', icon: 'music' },
};
const sourceNames = Object.keys(platforms);
const routeNames = { all: '收藏总歌单', bound: '已绑定', waiting: '待绑定', recent: '最近打开' };
const routeIcons = { all: 'album', bound: 'link', waiting: 'unlink', recent: 'history' };
const searchModes = { smart: '智能', exact: '完整', simple: '仅歌名', alias: '别名' };
const sorting = {
  default: '默认排序',
  title: '按歌名',
  artist: '按歌手',
  seconds: '时长从长到短',
  bound: '最近绑定',
};
const listMode = {
  all: '全部曲目',
  shared: '多平台收藏',
  duplicates: '含重复记录',
  unique: '单平台收藏',
  short: '不足 1 分钟',
  review: '待核对',
};
const modeTests = {
  all: () => true,
  shared: (t) => t.sourcesSet.size > 1,
  duplicates: (t) => t.sources.length > 1,
  unique: (t) => t.sourcesSet.size === 1,
  short: (t) => t.seconds > 0 && t.seconds < 60,
  review: (t) => !!t.review,
};
const avatar = (s, small = false) => {
  let p = platforms[s];
  return box('brandIcon brand-' + p.icon + (small ? ' mini' : ''), icon(p.icon));
};
const isRecord = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const validStamp = (n) => Number.isSafeInteger(n) && n > 0 && n < 8640000000000000;
const MAX_REFS = 64;
function validateSource(s, row) {
  if (!isRecord(s) || !sourceNames.includes(s.name) || !Number.isSafeInteger(s.seq) || s.seq < 1)
    throw Error('来源或序号不正确。');
  if (s.url && !tidyUrl(s.url)) throw Error('原始链接格式不正确。');
  const take = (v, n = 220) => text(capped(v, n));
  const seconds = (n) => (Number.isFinite(n) && n >= 0 && n < 864000 ? n : 0);
  return {
    name: s.name,
    seq: s.seq,
    title: take(s.title) || row.title,
    artist: take(s.artist, 180) || row.artist,
    album: take(s.album),
    playlist: take(s.playlist, 90) || s.name,
    date: take(s.date, 32),
    seconds: seconds(s.seconds),
    listed: seconds(s.listed),
    url: tidyUrl(s.url),
    reason: take(s.reason, 700),
    review: take(s.review, 400),
  };
}
const buildBase = () => ({
  added: [],
  links: {},
  recent: {},
  prefs: { provider: 'bili', query: 'smart', dock: true },
  changed: 0,
  exported: 0,
});
function decodeState(s) {
  if (
    !isRecord(s) ||
    !Array.isArray(s.added) ||
    s.added.length > 5000 ||
    !isRecord(s.links) ||
    !isRecord(s.recent) ||
    !isRecord(s.prefs)
  )
    throw Error('无法识别此备份的内容。');
  const st = buildBase(),
    valid = new Set();
  for (const a of s.added) {
    if (
      !isRecord(a) ||
      typeof a.id !== 'string' ||
      !/^u-[0-9a-f]{24}$/.test(a.id) ||
      valid.has(a.id) ||
      !validStamp(a.time) ||
      !text(a.title) ||
      typeof a.title !== 'string' ||
      a.title.length > 220 ||
      typeof a.artist !== 'string' ||
      a.artist.length > 180
    )
      throw Error('新增歌曲的记录不完整。');
    valid.add(a.id);
    const row = { id: a.id, title: text(a.title), artist: text(a.artist), time: a.time };
    if (a.sources !== undefined) {
      if (!Array.isArray(a.sources) || a.sources.length > MAX_REFS)
        throw Error('来源明细格式错误。');
      row.sources = a.sources.map((s) => validateSource(s, row));
    }
    st.added.push(row);
  }
  for (const [id, b] of Object.entries(s.links)) {
    if (
      !valid.has(id) ||
      !isRecord(b) ||
      !tidyUrl(b.url) ||
      !validStamp(b.time) ||
      typeof b.note !== 'string' ||
      b.note.length > 120
    )
      throw Error('有无法匹配的歌曲或无效链接，已停止导入。');
    st.links[id] = { url: tidyUrl(b.url), note: text(b.note), time: b.time };
  }
  for (const [id, r] of Object.entries(s.recent)) {
    if (
      !valid.has(id) ||
      !isRecord(r) ||
      !validStamp(r.time) ||
      typeof r.label !== 'string' ||
      r.label.length > 90
    )
      throw Error('最近打开的记录有误。');
    st.recent[id] = { time: r.time, label: text(r.label) };
  }
  if (providerIds.includes(s.prefs.provider)) st.prefs.provider = s.prefs.provider;
  if (['smart', 'exact', 'simple'].includes(s.prefs.query)) st.prefs.query = s.prefs.query;
  st.prefs.dock = s.prefs.dock !== false;
  st.changed = validStamp(s.changed) ? s.changed : 0;
  st.exported = validStamp(s.exported) ? s.exported : 0;
  return st;
}
let state = buildBase(),
  canStore = true,
  readFailed = false,
  oldRaw = null,
  activeSave = null,
  saveBusy = false,
  saveAgain = false,
  saveError = '';
try {
  oldRaw = localStorage.getItem(storeKey);
} catch {
  canStore = false;
}
if (snap.state) state = decodeState(snap.state);
if (oldRaw !== null)
  try {
    state = decodeState(JSON.parse(oldRaw));
  } catch {
    readFailed = true;
    canStore = false;
  }
let toastTimer;
function toast(msg, delay = 2600) {
  const el = $('toast');
  if ($('dialog').open) $('dialog').append(el);
  else document.body.append(el);
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), delay);
}
function storageLine() {
  const dirty = state.changed > state.exported;
  $('dirty').hidden = !dirty;
  $('dirty').title = '有新改动，建议备份';
  $('saveState').classList.toggle('problem', !canStore || !!saveError);
  $('storageLabel').textContent = saveBusy
    ? '正在备份…'
    : saveError
      ? '自动备份暂停'
      : activeSave
        ? '自动备份已开启'
        : !canStore
          ? '仅本次有效'
          : dirty
            ? '本机已保存 · 待备份'
            : '本机保存';
  $('warning').hidden = canStore && !saveError;
  $('warning').textContent =
    saveError ||
    (!canStore
      ? (readFailed ? '原有记录读取异常，已保留原数据。' : '浏览器无法保存改动。') +
        '关闭前请导出备份。'
      : '');
}
function persist(change = true, writeBackup = true) {
  if (change) state.changed = Math.max(Date.now(), state.changed + 1, state.exported + 1);
  if (!readFailed) {
    try {
      const raw = JSON.stringify(state);
      localStorage.setItem(storeKey, raw);
      oldRaw = raw;
      canStore = true;
    } catch {
      canStore = false;
    }
  }
  storageLine();
  if (writeBackup && activeSave) writeToDisk();
}
const cleanV = (s) =>
  text(s)
    .normalize('NFKC')
    .replace(/[’‘]/g, "'")
    .replace(/[「」【】《》]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const versionRe =
  /\b(?:live|remix|ver(?:sion)?|acoustic|edit|mix|instrumental|inst|nightcore|cover|demo|sp[ae]d|slowed|reverb|ost|feat|piano|extended|radio|vip|vipmix|original|tv size|mashup|bootleg|bass boosted|ea7|phonk|variations?|explicit|ringtone|too)\b|dj|原唱|西皮|综艺|版|伴奏|现场|翻唱|片段|混音|间奏|变速|弹唱|钢琴|合唱|純音|纯音|倍速|演唱会|串烧|独唱|慢速|铃声|翻自|女声|男声|合奏|变调|大合唱|[0-9.]+x/i;
function phrases(t) {
  let title = cleanV(t.title),
    artist = cleanV(t.artist);
  const exact = text(title + ' ' + artist.replace(/\s+\/\s+/g, ' '));
  const primary = title.split(/[\[(]/u)[0];
  let alternate = '';
  let simple = title.replace(/\(([^()]*)\)|\[([^\]]*)\]/gu, (m, a, b, offset) => {
    const v = text(a || b || '');
    if (!v) return ' ';
    if (/^sic\.?$/i.test(v) || v.includes('^') || !offset) return m;
    if (versionRe.test(v)) return ' ' + v + ' ';
    if (/^合作音乐人/i.test(v)) return ' ';
    const crossScript =
      (/[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u.test(primary) &&
        !/[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u.test(v)) ||
      (/[\p{sc=Latin}]/u.test(primary) && /[\p{sc=Han}]/u.test(v)) ||
      (/[\p{sc=Han}]/u.test(primary) && /^[a-z ]+$/i.test(v));
    if (crossScript && !alternate) {
      alternate = v;
      return ' ';
    }
    return ' ' + v + ' ';
  });
  if (simple.includes(' / ')) {
    const [front, ...rest] = simple.split(' / ');
    simple = [
      front,
      ...rest.map((p) => p.match(/(?:M-\d+|DJ\b|Director's|remix|Live\b|ver\.).*/i)?.[0] || ''),
    ].join(' ');
  }
  simple = text(simple.replace(/[，,]/gu, ' ')) || title;
  const aliases = (t.keywords || [])
    .map(cleanV)
    .filter(
      (a) =>
        a.length > 0 &&
        a.length <= 42 &&
        !/插曲|动画|片头曲|片尾曲|主题曲|收录于|曲目|原声|OST|电视|游戏|电影/.test(a)
    );
  let first = artist
    .split(/\s+\/\s+|[&、]/)[0]
    .replace(/\s*\([^()]*\)/g, '')
    .trim();
  if (/^(未知|佚名|群星|unknown|various artists|不详|暂无|未知歌手)$/i.test(first)) first = '';
  let smart = text(
    simple + ' ' + (norm(first) && !norm(simple).includes(norm(first)) ? first : '')
  );
  const alternative = aliases.find((a) => norm(a) !== norm(title)) || alternate;
  let alias = alternative ? text(alternative + ' ' + first) : '';
  return { smart, exact, simple, alias };
}
