function showModal(title, cls = '', song = '') {
  closePop();
  toggleNav(false);
  const d = $('dialog'),
    body = $('dlgBody');
  dlgSong = song;
  dirtyEditor = false;
  $('dlgTitle').textContent = title;
  body.replaceChildren();
  d.className = cls;
  $('toast').hidden = true;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  body.scrollTop = 0;
  return body;
}
function dismiss(force = false) {
  if (!force && dirtyEditor && !confirm('要放弃还没保存的内容吗？')) return;
  dirtyEditor = false;
  dlgSong = '';
  $('dialog').close();
  document.body.append($('toast'));
  $('dlgBody').replaceChildren();
}
const heading = (s) => make('h3', 'sectionTitle', s);
const help = (s) => make('p', 'help', s);
const actions = (...kids) => box('dialogActions', ...kids);
const cancelBtn = () => button('取消', '', () => dismiss(), 'btn plain');
function entryField(caption, value = '', placeholder = '', limit = 220) {
  const field = make('label', 'field'),
    input = make('input', 'textInput');
  input.type = 'text';
  input.value = value;
  input.placeholder = placeholder;
  input.maxLength = limit;
  input.autocomplete = 'off';
  input.spellcheck = false;
  field.append(make('span', 'fieldName', caption), input);
  return { field, input };
}
function picker(caption, options, selected) {
  const wrap = make('label', 'field'),
    select = make('select', 'textInput');
  for (const [k, label] of Object.entries(options))
    select.add(new Option(label, k, false, k === selected));
  wrap.append(make('span', 'fieldName', caption), select);
  return { wrap, select };
}
function songBlock(t) {
  const label = box(
    'songMini',
    box('discSmall', icon('disc')),
    box(
      'songNames',
      make('strong', '', t.title),
      make('div', '', text([t.artist, duration(t.seconds)].filter(Boolean).join(' · ')))
    )
  );
  return label;
}
function flashError(container, s, field) {
  container.hidden = !s;
  container.textContent = s;
  if (s && field) {
    field.focus();
    field.setCustomValidity('');
    field.setAttribute('aria-invalid', 'true');
  }
}
async function copyText(s) {
  try {
    await navigator.clipboard.writeText(s);
    toast('已复制');
  } catch {
    const temp = make('textarea', 'copyBox');
    temp.readOnly = true;
    temp.value = s;
    const parent = $('dialog').open ? $('dlgBody') : document.body;
    parent.append(temp);
    temp.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {}
    if (ok) {
      temp.remove();
      toast('已复制');
    } else {
      temp.className = 'textInput';
      temp.select();
      toast('已选中，可按 Ctrl+C 复制');
    }
  }
}
function addSearch(body, t) {
  const top = box('groupLine', heading('去平台搜索'));
  const k = entryField('搜索关键词', t.search[state.prefs.query], '编辑搜索词', 500);
  k.input.id = 'terms';
  k.field.classList.add('queryField');
  const types = box('switches'),
    links = box('destinations');
  const controls = [];
  let active = state.prefs.query;
  function destinations() {
    const val = text(k.input.value);
    links.replaceChildren();
    for (const id of [
      state.prefs.provider,
      ...providerIds.filter((x) => x !== state.prefs.provider),
    ]) {
      if (val) links.append(shortcut(t, id, true, val));
      else {
        const p = providers[id],
          blank = button(p.name, p.icon, null, 'searchCard');
        blank.disabled = true;
        links.append(blank);
      }
    }
    const fallback = val
      ? register(
          link(
            'HiFiTi 备用',
            'https://www.google.com/search?q=' + encoded('site:hifiti.com ' + val),
            'search',
            'searchCard'
          ),
          t,
          'HiFiTi 站内搜索',
          true
        )
      : button('HiFiTi 备用', 'search', null, 'searchCard');
    if (!val) fallback.disabled = true;
    fallback.title = '通过 Google 搜索 HiFiTi 的公开帖子';
    links.append(fallback);
    controls.forEach(([c, code]) => c.setAttribute('aria-pressed', String(active === code)));
  }
  for (const [key, tag] of Object.entries(searchModes)) {
    const term = t.search[key];
    if (!term) continue;
    const c = button(
      tag,
      '',
      () => {
        active = key;
        k.input.value = term;
        destinations();
      },
      'segment'
    );
    c.title = term;
    controls.push([c, key]);
    types.append(c);
  }
  top.append(types);
  k.input.addEventListener('input', () => {
    active = '';
    destinations();
  });
  destinations();
  k.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      links.querySelector('a')?.click();
    }
  });
  body.append(top, k.field, links);
}
function songInfo(t, jump = false) {
  if (!t) return;
  const body = showModal('歌曲详情', 'wideDialog', t.id);
  const summary = songBlock(t);
  body.append(summary);
  const binds = box('inline');
  if (state.links[t.id]) {
    const b = state.links[t.id];
    binds.append(
      bindingLink(t, 'btn primary', '打开我的版本'),
      button('编辑绑定', 'edit', () => bindEditor(t))
    );
    body.append(help([b.note, host(b.url)].filter(Boolean).join(' · ')));
  } else {
    binds.append(button('绑定版本', 'link', () => bindEditor(t), 'btn primary'));
  }
  binds.append(
    button('复制歌名', 'copy', () => copyText(t.title), 'btn quiet'),
    button(
      '复制歌名和歌手',
      'copy',
      () => copyText([t.title, t.artist].filter(Boolean).join(' - ')),
      'btn quiet'
    )
  );
  body.append(binds);
  addSearch(body, t);
  const sr = heading('原始收藏 · ' + t.sources.length + ' 条');
  body.append(sr);
  if (t.review) body.append(make('div', 'reviewNote', '待核对 · ' + t.review));
  if (t.reason) body.append(help(t.reason));
  for (const [note, url] of t.notes || []) {
    const line = help(note);
    if (tidyUrl(url)) line.append(' ', link('核对出处', url, 'external', 'linkBtn'));
    body.append(line);
  }
  if (t.keywords?.length) body.append(help('别名与说明　' + t.keywords.join(' · ')));
  for (const s of t.sources) {
    const record = box('originRow'),
      desc = box('sourceText');
    const safe = tidyUrl(s.url),
      p = platforms[s.name];
    const label = p.name + ' · ' + s.playlist + ' #' + s.seq;
    desc.append(
      make('div', 'sourceTitle', label),
      make(
        'p',
        '',
        text([s.title, s.artist, s.album, duration(s.seconds), s.date].filter(Boolean).join(' · '))
      )
    );
    if (s.listed)
      desc.append(help('曲目标注 ' + duration(s.listed) + '，附件标注 ' + duration(s.seconds)));
    record.append(avatar(s.name), desc);
    if (safe)
      record.append(register(link('原页', safe, 'external', 'linkBtn'), t, p.name + '原页'));
    body.append(record);
  }
  if (t.custom) {
    body.append(
      actions(
        button(
          '移出歌单',
          'trash',
          () => {
            if (!confirm('移除《' + t.title + '》及其绑定和最近打开记录？')) return;
            state.added = state.added.filter((a) => a.id !== t.id);
            delete state.links[t.id];
            delete state.recent[t.id];
            persist();
            dismiss(true);
            refresh();
            toast('已移除这首歌');
          },
          'btn danger'
        )
      )
    );
  }
  if (jump) sr.scrollIntoView({ block: 'nearest' });
}

function bindEditor(t, preset = '') {
  if (!t) return;
  const b = state.links[t.id];
  const body = showModal(b ? '编辑绑定' : '绑定版本', 'editDialog', t.id);
  body.append(songBlock(t));
  const form = make('form', 'editForm');
  form.noValidate = true;
  body.append(form);
  const loc = entryField('分享链接', preset || b?.url || '', '粘贴链接或含链接的分享文字', 8192);
  loc.input.id = 'bindingURL';
  loc.input.inputMode = 'url';
  loc.input.autocapitalize = 'off';
  const paste = button(
    '粘贴',
    'copy',
    async () => {
      try {
        const s = await navigator.clipboard.readText();
        if (!s) throw Error();
        loc.input.value = s;
        dirtyEditor = true;
        validate();
      } catch {
        loc.input.focus();
        loc.input.select();
        toast('请用 Ctrl+V 或长按输入框粘贴');
      }
    },
    'btn plain paste'
  );
  const msg = make('div', 'validation');
  msg.setAttribute('aria-live', 'polite');
  const error = make('div', 'err');
  error.setAttribute('role', 'alert');
  error.hidden = true;
  const note = entryField('版本备注（选填）', b?.note || '', '例如 2019 现场版、原版 MV', 120);
  note.input.id = 'bindingNote';
  const save = button(b ? '保存更改' : '保存绑定', 'check', null, 'btn primary');
  save.type = 'submit';
  save.id = 'saveBinding';
  const quick = box('useSource');
  const seen = new Set();
  for (const s of t.sources) {
    const url = tidyUrl(s.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const btn = button(
      platforms[s.name].name +
        (t.sources.filter((x) => x.name === s.name).length > 1 ? ' #' + s.seq : ''),
      platforms[s.name].icon,
      () => {
        loc.input.value = url;
        dirtyEditor = true;
        validate();
        note.input.focus();
      },
      'miniBtn'
    );
    btn.title = '填入原始链接 · ' + url;
    quick.append(btn);
  }
  const action = actions(cancelBtn(), save);
  if (b) {
    const del = button(
      '解除绑定',
      'unlink',
      () => {
        if (!confirm('解除《' + t.title + '》的版本绑定？歌曲和原始收藏会保留。')) return;
        delete state.links[t.id];
        persist();
        dismiss(true);
        if (dockId === t.id) closeDock();
        refresh();
        toast('已解除绑定，原始收藏已保留');
      },
      'btn danger'
    );
    del.id = 'unbind';
    action.prepend(del);
  }
  function validate() {
    error.hidden = true;
    loc.input.removeAttribute('aria-invalid');
    msg.replaceChildren();
    const raw = loc.input.value.trim(),
      safe = parseShare(raw);
    if (safe) {
      msg.append(
        make('span', 'validHost', '链接指向 ' + host(safe)),
        register(link('先打开看看', safe, 'external', 'linkBtn'), t, '预览链接')
      );
    } else
      msg.append(
        help(
          raw
            ? '请检查分享文字，保留一个完整的网址即可。'
            : '支持 B 站短链接、YouTube 和其他 HTTPS 网页。'
        )
      );
    msg.classList.toggle('bad', !!raw && !safe);
  }
  loc.field.append(box('inputLine', loc.input, paste));
  form.append(loc.field, msg);
  if (seen.size) {
    quick.prepend(make('span', '', '用原收藏链接'));
    form.append(quick);
  }
  form.append(
    note.field,
    error,
    help(
      canStore
        ? '绑定保存在本机浏览器。换设备或清除浏览器数据前，请导出备份。'
        : '浏览器存储不可用。保存后请导出便携歌单或 JSON 备份。'
    ),
    action
  );
  form.addEventListener('input', () => {
    dirtyEditor = true;
    validate();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const u = parseShare(loc.input.value);
    if (!u) {
      flashError(error, '请粘贴一个有效的 HTTPS 分享链接。', loc.input);
      return;
    }
    if (!idMap.has(t.id)) {
      toast('这首歌已被移除，请重新打开歌单');
      return;
    }
    const now = state.links[t.id];
    if (
      (now?.time || 0) !== (b?.time || 0) &&
      !confirm('这首歌的绑定已在其他页面修改，要用当前链接替换吗？')
    )
      return;
    state.links[t.id] = { url: u, note: text(note.input.value), time: Date.now() };
    persist();
    dismiss(true);
    if (dockId === t.id) closeDock();
    refresh();
    toast((b ? '已更新' : '已绑定') + '《' + t.title + '》' + (!canStore ? '，请立即备份' : ''));
  });
  validate();
  loc.input.focus();
  if (!preset) loc.input.select();
  else dirtyEditor = true;
}
function newSong(value = '') {
  const body = showModal('添加歌曲', 'editDialog');
  const form = make('form', 'editForm');
  form.noValidate = true;
  body.append(form);
  const title = entryField('歌名', value.slice(0, 220), '输入歌曲名称');
  const artist = entryField('歌手（选填）', '', '不同歌手的同名曲会分别保留', 180);
  const location = entryField('分享链接（选填）', '', '可直接绑定喜欢的版本', 8192);
  const error = make('div', 'err');
  error.setAttribute('role', 'alert');
  error.hidden = true;
  const save = button('加入歌单', 'plus', null, 'btn primary');
  save.type = 'submit';
  form.append(title.field, artist.field, location.field, error, actions(cancelBtn(), save));
  form.addEventListener('input', () => {
    dirtyEditor = true;
    error.hidden = true;
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = text(title.input.value),
      performer = text(artist.input.value),
      url = parseShare(location.input.value);
    if (!name) {
      flashError(error, '请填写歌名。', title.input);
      return;
    }
    if (location.input.value.trim() && !url) {
      flashError(error, '链接不完整，请检查或留空。', location.input);
      return;
    }
    const found = tracks.find((t) => songKey(t) === songKey({ title: name, artist: performer }));
    if (found) {
      error.hidden = false;
      error.replaceChildren(
        '歌单里已有这首歌。 ',
        button(
          url ? '绑定到已有歌曲' : '打开已有歌曲',
          '',
          () => (url ? bindEditor(found, url) : songInfo(found)),
          'linkBtn'
        )
      );
      return;
    }
    if (state.added.length >= 5000) {
      flashError(error, '当前音乐库最多容纳 5,000 首歌曲。');
      return;
    }
    const id = 'u-' + makeId(),
      time = Date.now();
    state.added.push({
      id,
      title: name,
      artist: performer,
      time,
      sources: [
        {
          name: '手动添加',
          title: name,
          artist: performer,
          seq: state.added.length + 1,
          playlist: '手动添加',
          date: when(time, false),
        },
      ],
    });
    if (url) state.links[id] = { url, note: '', time };
    persist();
    dismiss(true);
    catalog();
    go('all', '手动添加');
    $('q').value = name;
    syncGlobal();
    filter();
    toast('已加入「手动添加」');
  });
  title.input.focus();
  title.input.select();
}
function preferences() {
  const body = showModal('偏好设置', 'editDialog');
  const a = picker(
    '默认搜索平台',
    Object.fromEntries(providerIds.map((id) => [id, providers[id].name])),
    state.prefs.provider
  );
  const b = picker(
    '一键搜索时使用的关键词',
    {
      smart: '智能 · 歌名、主要歌手和版本',
      exact: '完整 · 原歌名和全部歌手',
      simple: '仅歌名 · 保留版本信息',
    },
    state.prefs.query
  );
  a.select.id = 'providerPref';
  b.select.id = 'keywordPref';
  const label = make('label', 'check optionCheck'),
    check = make('input');
  check.type = 'checkbox';
  check.checked = state.prefs.dock;
  label.append(check, '搜索后保留当前歌曲的快速绑定栏');
  const save = button(
    '保存设置',
    'check',
    () => {
      state.prefs = { provider: a.select.value, query: b.select.value, dock: check.checked };
      if (!check.checked) closeDock();
      persist();
      dismiss(true);
      refresh();
      toast('偏好已保存');
    },
    'btn primary'
  );
  body.append(
    a.wrap,
    help('搜索框内按回车，直接去默认平台搜索。按 / 可快速定位到搜索框。'),
    b.wrap,
    help('点歌名可编辑本次关键词，也能使用别名或复制歌手信息。'),
    label,
    help('只在主动打开外部页面时发出请求。粘贴的链接会在确认后保存。'),
    actions(cancelBtn(), save)
  );
  body.addEventListener('change', () => (dirtyEditor = true));
}
