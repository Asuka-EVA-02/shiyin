let tracks = [],
  idMap,
  view = 'all',
  source = '',
  mode = 'all',
  sort = 'default',
  hideShort = false,
  filtered = [],
  shown = 0;
let dockId = '',
  currentPop = '',
  dlgSong = '',
  dirtyEditor = false;
const PAGE = 80;
const order = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
function cached(t, id, seq) {
  const sourcesSet = new Set(t.sources.map((s) => s.name));
  const fields = [
    t.title,
    t.artist,
    t.album,
    ...(t.keywords || []),
    ...t.sources.flatMap((s) => [
      s.title,
      s.artist,
      s.album,
      s.name,
      s.playlist,
      s.date,
      platforms[s.name]?.name,
    ]),
  ];
  return {
    ...t,
    id,
    seq,
    sourcesSet,
    search: phrases(t),
    haystack: fields.concat(seq).filter(Boolean).map(norm).join(' '),
  };
}
function catalog() {
  tracks = state.added.map((row, i) => {
    const sources = row.sources?.length
      ? row.sources
      : [
          {
            name: '手动添加',
            title: row.title,
            artist: row.artist,
            seq: i + 1,
            playlist: '手动添加',
            date: when(row.time, false),
          },
        ];
    const values = (prop) => [...new Set(sources.map((s) => s[prop]).filter(Boolean))];
    return cached(
      {
        ...row,
        custom: true,
        seconds: Math.max(0, ...values('seconds')),
        album: values('album')[0] || '',
        keywords: values('title').filter((t) => t !== row.title),
        reason: values('reason').join(' '),
        review: values('review').join(' '),
        sources,
      },
      row.id,
      i + 1
    );
  });
  idMap = new Map(tracks.map((t) => [t.id, t]));
  if (source && !tracks.some((t) => t.sourcesSet.has(source))) source = '';
}
function routeMatch(t, key) {
  return (
    key === 'all' ||
    (key === 'bound' && !!state.links[t.id]) ||
    (key === 'waiting' && !state.links[t.id]) ||
    (key === 'recent' && !!state.recent[t.id])
  );
}
function nav() {
  const views = $('views'),
    mobile = $('mobileViews'),
    origins = $('origins');
  views.replaceChildren();
  mobile.replaceChildren();
  origins.replaceChildren();
  for (const [k, label] of Object.entries(routeNames)) {
    const n = tracks.filter((t) => routeMatch(t, k)).length;
    const b = button(label, routeIcons[k], () => go(k), 'sideChoice');
    b.dataset.view = k;
    b.append(make('span', 'navCount', n));
    b.setAttribute('aria-current', String(!source && view === k));
    views.append(b);
    const m = button(k === 'all' ? '全部' : label, null, () => go(k), 'mobileNav');
    m.dataset.view = k;
    m.append(make('span', '', n));
    m.setAttribute('aria-pressed', String(!source && view === k));
    mobile.append(m);
  }
  for (const s of sourceNames) {
    const n = tracks.filter((t) => t.sourcesSet.has(s)).length;
    if (!n) continue;
    const b = button(platforms[s].name, null, () => go('all', s), 'sideChoice');
    b.dataset.source = s;
    b.prepend(avatar(s));
    b.append(make('span', 'navCount', n));
    b.setAttribute('aria-current', String(source === s));
    b.title =
      '去重后 ' +
      n +
      ' 首，原始收藏 ' +
      tracks.reduce((c, t) => c + t.sources.filter((a) => a.name === s).length, 0) +
      ' 条';
    origins.append(b);
  }
  const count = source
    ? tracks.filter((t) => t.sourcesSet.has(source)).length
    : tracks.filter((t) => routeMatch(t, view)).length;
  $('heading').textContent = source ? platforms[source].name : routeNames[view];
  const meta = [];
  meta.push(count + ' 首');
  if (source) {
    const n = tracks.reduce((v, t) => v + t.sources.filter((s) => s.name === source).length, 0);
    meta.push(
      n + ' 条原始记录',
      tracks.filter((t) => t.sourcesSet.has(source) && state.links[t.id]).length + ' 首已绑定'
    );
  } else if (view === 'all') {
    if (count)
      meta.push(
        Object.keys(state.links).length + ' 首已绑定',
        tracks.reduce((n, t) => n + t.sources.length, 0) + ' 条收藏记录'
      );
    else meta.push('搜到喜欢的版本，贴上链接就能留住它');
  } else {
    meta.push(
      {
        bound: '点「打开」直达保存的版本',
        waiting: '在搜索结果中找到喜欢的版本后，复制链接回来绑定',
        recent: '按最近一次打开的时间排列',
      }[view]
    );
  }
  $('summary').replaceChildren(...meta.map((s) => make('span', '', s)));
  $('originNav').hidden = !origins.childElementCount;
  $('random').hidden = !tracks.length;
  $('export').hidden = !tracks.length;
  $('importHero').hidden = view !== 'all' || !!source;
  $('hero').classList.toggle('emptyHero', !tracks.length);
  $('main').classList.toggle('newLibrary', !tracks.length && !globalQuery());
  $('clearHistory').hidden = view !== 'recent' || !count;
  $('clearDemo').hidden = source !== '示例歌单';
  $('listName').textContent = text($('q').value)
    ? '搜索结果'
    : view === 'recent'
      ? '打开记录'
      : '歌曲列表';
  if (dockId && !idMap.has(dockId)) closeDock();
  storageLine();
}
function go(k, s = '', keepQuery = false) {
  closePop();
  toggleNav(false);
  source = s;
  view = k;
  mode = 'all';
  sort = 'default';
  hideShort = false;
  if (!keepQuery) $('q').value = '';
  nav();
  syncGlobal();
  filter();
  window.scrollTo(0, 0);
}
function globalQuery() {
  return text($('q').value);
}
function syncGlobal() {
  const p = providers[state.prefs.provider],
    q = globalQuery(),
    a = $('webSearch');
  a.replaceChildren(
    icon(p.icon),
    make('span', 'wideName', p.name + '搜索'),
    make('span', 'tinyName', p.name)
  );
  described(a, '用' + p.name + '搜索' + (q ? '「' + q + '」' : ''));
  $('q').placeholder = matchMedia('(max-width:420px)').matches
    ? '搜索歌曲、歌手…'
    : '搜索歌曲、歌手、专辑或别名';
  if (q) a.href = p.build(q);
  else a.removeAttribute('href');
  $('clearQ').hidden = !q;
  $('keycap').hidden = !!q;
}
function pickProvider() {
  const pop = $('platformList');
  pop.replaceChildren(
    make('div', 'popTitle', globalQuery() ? '本次用以下平台搜索' : '选择默认搜索平台')
  );
  for (const [key, p] of Object.entries(providers)) {
    const q = globalQuery();
    const item = q
      ? link(p.name, p.build(q), p.icon, 'popItem')
      : button(
          p.name,
          p.icon,
          () => {
            state.prefs.provider = key;
            persist();
            syncGlobal();
            toast('默认搜索已改为' + p.name);
          },
          'popItem'
        );
    item.dataset.platform = key;
    if (q) item.append(icon('external'));
    else if (key === state.prefs.provider) item.append(icon('check'));
    item.addEventListener('click', closePop);
    pop.append(item);
  }
  if (globalQuery())
    pop.append(make('hr'), button('更改默认搜索平台', 'settings', preferences, 'popItem'));
  showPop('platformList', 'platformPick');
}
function shortcut(t, key, full = false, query) {
  const p = providers[key],
    q = query || t.search[state.prefs.query] || t.search.smart;
  const a = link(p.name, p.build(q), p.icon, full ? 'searchCard' : 'quick');
  a.dataset.engine = key;
  described(a, '在' + p.name + '搜索「' + q + '」');
  register(a, t, p.name + '搜索', true);
  return a;
}
function pushRecent(t, label) {
  if (!idMap.has(t.id)) return;
  const time = Date.now();
  state.recent[t.id] = { time, label: text(label).slice(0, 90) };
  persist(false, false);
  const count = Object.keys(state.recent).length;
  document
    .querySelectorAll('[data-view="recent"]')
    .forEach((b) => (b.lastElementChild.textContent = count));
  if (view === 'recent')
    setTimeout(() => {
      nav();
      filter(true);
    }, 30);
}
function register(a, t, label, search = false) {
  const open = () => {
    pushRecent(t, label);
    if (search && state.prefs.dock) {
      openDock(t);
      if ($('dialog').open && $('dialog').classList.contains('wideDialog'))
        setTimeout(() => {
          if (dlgSong === t.id && $('dialog').classList.contains('wideDialog')) dismiss(true);
        }, 0);
    } else if (!search && dockId === t.id) closeDock();
  };
  a.addEventListener('click', open);
  a.addEventListener('auxclick', (e) => {
    if (e.button === 1) open();
  });
  return a;
}
function openDock(t) {
  dockId = t.id;
  $('dockSong').textContent = t.title + (t.artist ? ' · ' + t.artist : '');
  $('dockBind').textContent = state.links[t.id] ? '更换版本' : '绑定版本';
  $('dock').hidden = false;
  document.body.classList.add('docked');
}
function closeDock() {
  dockId = '';
  $('dock').hidden = true;
  document.body.classList.remove('docked');
}
function sourceChip(t, s) {
  const refs = t.sources.filter((a) => a.name === s),
    p = platforms[s],
    url = refs.length === 1 ? tidyUrl(refs[0].url) : '';
  const chip = url
    ? register(link(p.short, url, '', 'sourcePill ' + p.icon), t, p.name + '原页')
    : button(
        p.short + (refs.length > 1 ? ' ×' + refs.length : ''),
        '',
        () => songInfo(t, true),
        'sourcePill ' + p.icon
      );
  described(
    chip,
    (url ? '打开' : '查看') + p.name + (url ? '原链接' : '来源信息') + ' · ' + t.title
  );
  return chip;
}
function bindingLink(t, cls = 'bind saved', caption = '打开') {
  const b = state.links[t.id],
    linkName = host(b.url);
  const a = register(link(caption, b.url, 'play', cls), t, '已绑定 · ' + linkName);
  return described(
    a,
    '打开「' + t.title + '」的已绑定版本 · ' + (b.note ? b.note + ' · ' : '') + linkName
  );
}
function row(t) {
  const b = state.links[t.id],
    r = make('div', 'grid track' + (b ? ' hasBinding' : ''));
  r.setAttribute('role', 'listitem');
  r.dataset.id = t.id;
  r.dataset.n = t.seq;
  const title = button('', null, () => songInfo(t), 'songTitle');
  title.append(make('span', 'entry', t.title));
  described(title, t.title + ' · 查看详情与更多搜索');
  if (t.review) title.append(described(make('span', 'review', '!'), '待核对 · ' + t.review));
  const info = box('songInfo', title);
  const artist = make('div', 'artist', t.artist || '未填歌手');
  artist.title = t.artist || '';
  info.append(artist);
  const rec = state.recent[t.id];
  const desc = view === 'recent' && rec ? rec.label + ' · ' + when(rec.time) : t.album || '—';
  const album = make('div', 'album', desc);
  album.title = desc;
  if (rec && view === 'recent') info.append(make('div', 'recentNote', desc));
  const src = box('sourceCell', ...[...t.sourcesSet].map((s) => sourceChip(t, s)));
  const cur = state.prefs.provider;
  const quicks = box('fast', shortcut(t, 'bili'), shortcut(t, 'yt'));
  if (cur !== 'bili' && cur !== 'yt') {
    const primary = shortcut(t, cur);
    primary.classList.add('extraQuick');
    quicks.append(primary);
  }
  const v = box('myVersion');
  const edit = described(
    button(
      b ? '' : '绑定',
      b ? 'edit' : 'link',
      () => bindEditor(t),
      b ? 'editVersion iconbtn' : 'bind'
    ),
    (b ? '编辑' : '绑定') + '「' + t.title + '」的版本'
  );
  if (b) {
    const sub = make('span', 'versionTag', b.note || host(b.url));
    sub.title = b.note || host(b.url);
    info.append(sub);
    v.append(bindingLink(t), edit);
  } else v.append(edit);
  const extra = described(
    button('', 'more', () => songInfo(t), 'iconbtn extra'),
    '更多操作 · ' + t.title
  );
  r.append(
    make('div', 'num', pad(t.seq)),
    info,
    album,
    src,
    make('div', 'time', duration(t.seconds)),
    quicks,
    v,
    extra
  );
  return r;
}
function more() {
  const end = Math.min(filtered.length, shown + PAGE),
    part = document.createDocumentFragment();
  while (shown < end) part.append(row(filtered[shown++]));
  $('results').append(part);
  $('more').hidden = shown >= filtered.length;
  $('more').textContent = '再显示 ' + Math.min(PAGE, filtered.length - shown) + ' 首';
  $('endLabel').textContent = filtered.length
    ? shown < filtered.length
      ? '已显示 ' + shown + ' / ' + filtered.length + ' 首'
      : '共 ' + filtered.length + ' 首'
    : '';
}
function renderEmpty() {
  const q = globalQuery(),
    filteredMode = mode !== 'all' || hideShort || !!source;
  let h = '没有符合条件的歌曲',
    p = '换一个关键词，或清除筛选后再试。';
  const actions = $('noneActions');
  actions.replaceChildren();
  if (!tracks.length && !q && view === 'all') {
    h = '从第一首歌开始';
    p = '输入歌名，或导入 TXT 和 CSV 歌单。你也可以先试试示例。';
    actions.append(
      button('添加歌曲', 'plus', () => newSong(), 'btn primary'),
      button('试用示例歌单', 'disc', demo)
    );
    $('noneTitle').textContent = h;
    $('noneText').textContent = p;
    return;
  }
  if (q) {
    h = '这里没有找到「' + q + '」';
    p = '可以直接去音乐平台搜索，或把它加入歌单。';
    const prov = providers[state.prefs.provider];
    actions.append(
      link(prov.name + '搜索', prov.build(q), prov.icon, 'btn plain'),
      button('添加歌曲', 'plus', () => newSong(q), 'btn primary')
    );
  } else if (!filteredMode && view === 'bound') {
    h = '还没有绑定版本';
    p = '在歌曲右侧选择「绑定」，粘贴喜欢的分享链接。';
  } else if (!filteredMode && view === 'recent') {
    h = '还没有打开记录';
    p = '从歌单打开原链接、绑定版本或搜索歌曲后，会显示在这里。';
  } else if (!filteredMode && view === 'waiting') {
    h = '所有歌曲都已绑定';
    p = '可以在「已绑定」里打开和管理喜欢的版本。';
  }
  actions.append(
    button(q || filteredMode ? '清除筛选' : '查看全部歌曲', null, () => go('all'), 'btn plain')
  );
  $('noneTitle').textContent = h;
  $('noneText').textContent = p;
}
function filter(keep = false) {
  $('main').classList.toggle('newLibrary', !tracks.length && !globalQuery());
  const q = globalQuery(),
    terms = q.split(/\s+/gu).map(norm).filter(Boolean);
  const seed = tracks.filter(
    (t) =>
      routeMatch(t, view) &&
      (!source || t.sourcesSet.has(source)) &&
      terms.every((s) => t.haystack.includes(s) || norm(state.links[t.id]?.note).includes(s))
  );
  if (mode === 'short') hideShort = false;
  filtered = seed.filter((t) => modeTests[mode](t) && (!hideShort || !modeTests.short(t)));
  const rank = (t) =>
    source
      ? t.sources.find((s) => s.name === source).seq
      : view === 'recent'
        ? -state.recent[t.id].time
        : view === 'bound'
          ? -state.links[t.id].time
          : t.seq;
  const cmp = {
    default: (a, b) => rank(a) - rank(b),
    title: (a, b) => order.compare(a.title, b.title),
    artist: (a, b) => order.compare(a.artist, b.artist),
    seconds: (a, b) => (b.seconds || 0) - (a.seconds || 0),
    bound: (a, b) => (state.links[b.id]?.time || 0) - (state.links[a.id]?.time || 0),
  };
  filtered.sort(cmp[sort]);
  $('main').classList.toggle(
    'noMeta',
    view !== 'recent' && !filtered.some((t) => t.album || t.seconds > 0)
  );
  $('modes').replaceChildren();
  for (const [k, v] of Object.entries(listMode)) {
    const b = button(
      v,
      null,
      () => {
        mode = k;
        closePop();
        filter();
      },
      'popItem'
    );
    b.dataset.mode = k;
    b.setAttribute('aria-pressed', String(mode === k));
    b.append(make('span', 'navCount', seed.filter(modeTests[k]).length));
    $('modes').append(b);
  }
  for (const key of ['hideClips', 'hideShort']) {
    $(key).checked = hideShort;
    $(key).disabled = mode === 'short';
  }
  $('filterText').textContent = mode === 'all' ? '筛选' : listMode[mode];
  $('filterBtn').classList.toggle('applied', mode !== 'all' || hideShort);
  $('sortText').textContent =
    sort === 'default'
      ? view === 'recent'
        ? '最近打开'
        : view === 'bound'
          ? '最近绑定'
          : sorting.default
      : sorting[sort];
  $('resetMini').hidden = !(q || mode !== 'all' || hideShort || sort !== 'default');
  $('listName').textContent = q ? '搜索结果' : view === 'recent' ? '打开记录' : '歌曲列表';
  $('count').textContent = filtered.length + ' 首';
  document.querySelector('.tableHead .album').textContent = view === 'recent' ? '最近操作' : '专辑';
  $('results').classList.toggle('recentList', view === 'recent');
  $('random').disabled = !filtered.length;
  $('empty').hidden = filtered.length > 0;
  $('results').replaceChildren();
  const target = keep ? Math.max(PAGE, shown) : PAGE;
  shown = 0;
  do {
    more();
  } while (shown < filtered.length && shown < target);
  if (!filtered.length) renderEmpty();
}
function refresh() {
  catalog();
  nav();
  syncGlobal();
  filter(true);
}
