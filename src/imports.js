// Keep versions separate. Punctuation that is useful for search can change a title.
function songKey(track) {
  const canonical = (value) => text(value).normalize('NFKC').toLowerCase();
  return JSON.stringify([canonical(track.title), canonical(track.artist)]);
}

function sourceKey(s) {
  // Telegram exports may include multiple attachments for just one song.
  return JSON.stringify([
    s.name,
    s.name === 'TG' ? s.seq : 0,
    s.title,
    s.artist,
    s.album || '',
    s.url || '',
    s.seconds || 0,
    s.date || '',
  ]);
}

function mergeSources(row, refs) {
  const saved = (row.sources ||= []);
  const seen = new Set(saved.map(sourceKey));
  let added = 0;
  for (const ref of refs) {
    const key = sourceKey(ref);
    if (seen.has(key)) continue;
    if (saved.length >= MAX_REFS) throw Error('同一首歌的来源过多，请先核对重复记录。');
    saved.push(ref);
    seen.add(key);
    added++;
  }
  return added;
}

function readCSV(raw) {
  const rows = [];
  let cells = [],
    cell = '',
    quoted = false,
    endQuote = false;
  const pushField = () => {
    cells.push(cell);
    cell = '';
    endQuote = false;
  };
  function pushRow() {
    pushField();
    if (cells.some((s) => s.trim())) rows.push(cells);
    cells = [];
    if (rows.length > 10001) throw Error('单次最多导入 10,000 条记录。');
  }
  for (let i = 0; i < raw.length; i++) {
    const char = raw[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (raw[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = false;
        endQuote = true;
      }
    } else if (char === ',') pushField();
    else if (char === '\r' || char === '\n') {
      if (char === '\r' && raw[i + 1] === '\n') i++;
      pushRow();
    } else if (char === '"' && !cell && !endQuote) quoted = true;
    else if (endQuote) {
      if (!/\s/.test(char))
        throw Error('CSV 引号后有多余内容，请检查第 ' + (rows.length + 1) + ' 行。');
    } else cell += char;
    if (cells.length > 80 || cell.length > 12000)
      throw Error('某列过长或列数超过 80，请检查 CSV 格式。');
  }
  if (quoted) throw Error('CSV 有未闭合的双引号。');
  if (cell || cells.length || endQuote) pushRow();
  return rows;
}

function parseCSV(raw) {
  const [names, ...rows] = readCSV(raw.replace(/^\uFEFF/, ''));
  const header = (names || []).map((n) => text(n).toLowerCase());
  if (!['歌名', '歌曲', '歌曲名', 'title'].some((h) => header.includes(h)))
    throw Error('CSV 首行需要包含「歌名」或 title 列。');
  return rows.map((line, i) => {
    if (line.length !== header.length) throw Error('CSV 第 ' + (i + 2) + ' 行与表头列数不一致。');
    const field = (...choices) => {
      for (const key of choices) {
        const n = header.indexOf(key);
        if (n !== -1) return text(line[n]).replace(/^'(?=[=+\-@＝＋－＠])/u, '');
      }
      return '';
    };
    const title = field('歌名', '歌曲', '歌曲名', 'title'),
      artist = field('歌手', '艺术家', 'artist');
    const kind = field('来源', 'source').replace(/\s+/g, '');
    const name = sourceNames.includes(kind)
      ? kind
      : kind.toLowerCase() === 'telegram'
        ? 'TG'
        : '本地导入';
    const url = field('原始链接', 'source_url'),
      binding = field('已绑定链接', '链接', 'url');
    if ((url && !tidyUrl(url)) || (binding && !tidyUrl(binding)))
      throw Error('第 ' + (i + 2) + ' 行含无效网页链接，未导入任何记录。');
    const n = Number(field('来源序号'));
    const src = {
      name,
      seq: Number.isSafeInteger(n) && n > 0 ? n : i + 1,
      playlist: kind || name,
      title: field('原歌名') || title,
      artist: field('原歌手') || artist,
      album: field('原专辑', '专辑', 'album'),
      url,
      seconds: Number(field('时长（秒）', '时长(秒)', 'seconds')),
      listed: Number(field('曲目标注时长（秒）')),
      date: field('日期', 'date'),
      reason: field('合并备注'),
      review: field('待核对'),
    };
    return {
      title,
      artist,
      src,
      binding: tidyUrl(binding),
      note: field('版本备注', 'note').slice(0, 120),
    };
  });
}

function parseLines(raw) {
  const lines = raw
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\n|\r/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length > 10000) throw Error('单次最多导入 10,000 条记录。');
  return lines.map((line, index) => {
    const sep = line.includes('\t') ? '\t' : ' - ';
    const pos = line.lastIndexOf(sep);
    const title = text(pos === -1 ? line : line.slice(0, pos));
    const artist = pos === -1 ? '' : text(line.slice(pos + sep.length));
    return { title, artist, src: { name: '本地导入', seq: index + 1, title, artist } };
  });
}

function planList(rows, overwrite = false) {
  const target = decodeState(state);
  const known = new Map(target.added.map((t) => [songKey(t), t]));
  let add = 0,
    refs = 0,
    links = 0,
    collisions = 0;
  for (const [i, row] of rows.entries()) {
    const { title, artist, src, binding, note } = row;
    if (!title || title.length > 220 || artist.length > 180)
      throw Error('第 ' + (i + 1) + ' 条记录缺少歌名，或歌名、歌手信息过长。');
    const key = songKey(row);
    let song = known.get(key);
    if (!song) {
      if (target.added.length >= 5000) throw Error('合并后超出 5,000 首，请拆分歌单。');
      song = { id: 'u-' + makeId(), title, artist, time: Date.now(), sources: [] };
      target.added.push(song);
      known.set(key, song);
      add++;
    }
    refs += mergeSources(song, [validateSource(src, row)]);
    if (binding) {
      const old = target.links[song.id];
      if (old && old.url === binding && old.note === note) continue;
      if (old) {
        collisions++;
        if (!overwrite) continue;
      } else links++;
      target.links[song.id] = { url: binding, note, time: Date.now() };
    }
  }
  return { target, add, refs, links, collisions };
}

function previewList(rows, name) {
  if (!rows.length) throw Error('没有可导入的歌曲。');
  const plan = planList(rows),
    revision = state.changed;
  const body = showModal('预览导入');
  const summary =
    '新增 ' + plan.add + ' 首，补充 ' + plan.refs + ' 条来源，新增 ' + plan.links + ' 个绑定。';
  const count = make('p', 'importSummary', summary);
  count.id = 'planned';
  const sample = make('ol', 'sampleRows');
  for (const row of rows.slice(0, 4))
    sample.append(make('li', '', [row.title, row.artist].filter(Boolean).join(' · ')));
  body.append(make('strong', 'fileName', name + ' · ' + rows.length + ' 条'), count, sample);
  if (rows.length > 4) body.append(help('仅预览前四条。'));
  if (!plan.refs && !plan.links && !plan.collisions) {
    body.append(
      help('这些记录已在歌单中，没有需要添加的内容。'),
      actions(button('返回', null, importList))
    );
    return;
  }
  const choice = picker(
    '有 ' + plan.collisions + ' 处版本冲突',
    { keep: '保留已有链接', replace: '改用导入链接' },
    'keep'
  );
  if (plan.collisions) body.append(choice.wrap);
  const apply = button(
    '确认导入',
    'check',
    () => {
      if (state.changed !== revision) {
        toast('导入期间歌单有变化，请重新读取。');
        return;
      }
      try {
        const next = planList(rows, choice.select.value === 'replace');
        state = decodeState(next.target);
        persist();
        dismiss(true);
        catalog();
        go('all');
        toast('导入完成 · 新增 ' + next.add + ' 首');
      } catch (e) {
        toast(e.message, 4900);
      }
    },
    'btn primary'
  );
  apply.id = 'addList';
  body.append(
    help('仅合并歌名和歌手都相同的条目。外部链接只在你点击时打开。'),
    actions(
      button('取消', null, () => dismiss()),
      apply
    )
  );
}

async function readList(file) {
  try {
    if (file.size > 5 * 1024 * 1024) throw Error('单次文件不能超过 5 MB。');
    if (!/\.(txt|csv)$/i.test(file.name)) throw Error('请选择 UTF-8 的 TXT 或 CSV 歌单。');
    const content = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    previewList(/\.csv$/i.test(file.name) ? parseCSV(content) : parseLines(content), file.name);
  } catch (e) {
    toast(e instanceof TypeError ? '请把文件另存为 UTF-8 后再试。' : e.message, 4800);
  }
}
function importList() {
  const body = showModal('导入歌单');
  const choose = optionRow(
    'upload',
    '选择 TXT 或 CSV 文件',
    'UTF-8 编码，最多 5 MB。读取后可预览。',
    () => $('listInput').click(),
    'chooseSongs'
  );
  const label = make('label', 'field');
  const input = make('textarea', 'textInput lines');
  input.id = 'pasteList';
  input.rows = 5;
  input.maxLength = 300000;
  input.placeholder = '月光奏鸣曲 - 贝多芬\n茉莉花\n小夜曲（现场版） - 莫扎特';
  label.append(make('span', 'fieldName', '也可以粘贴歌单，每行一首'), input);
  const review = button(
    '预览导入',
    'right',
    () => {
      try {
        previewList(parseLines(input.value), '粘贴的歌单');
      } catch (e) {
        toast(e.message, 4200);
      }
    },
    'btn primary'
  );
  review.id = 'previewText';
  body.append(
    choose,
    label,
    help(
      'TXT 每行写「歌名 - 歌手」或只写歌名。CSV 至少要有「歌名」列，也支持歌手、专辑、来源和链接。'
    ),
    actions(button('恢复 JSON 备份', 'archive', openBackup, 'btn quiet'), review)
  );
}
function demo() {
  const examples = [
    ['月光奏鸣曲', '贝多芬'],
    ['春江花月夜（民乐合奏）', '中国传统乐曲'],
    ['Clair de lune (月光)', 'Claude Debussy'],
    ['四季 · 春（Live）', '维瓦尔第'],
    ['茉莉花', '江苏民歌'],
    ['Gymnopédie No. 1', 'Erik Satie'],
    ['夜曲 Op. 9 No. 2', '肖邦'],
    ['G 弦上的咏叹调', '巴赫'],
  ];
  previewList(
    examples.map(([title, artist], i) => ({
      title,
      artist,
      src: { name: '示例歌单', seq: i + 1, title, artist },
    })),
    '示例歌单'
  );
}

function removeDemo() {
  if (!confirm('移除示例来源？已绑定的歌曲和其他来源都会保留。')) return;
  state.added = state.added.filter((row, index) => {
    if (!row.sources?.some((s) => s.name === '示例歌单')) return true;
    row.sources = row.sources.filter((s) => s.name !== '示例歌单');
    if (row.sources.length) return true;
    if (state.links[row.id]) {
      row.sources = [
        {
          name: '手动添加',
          title: row.title,
          artist: row.artist,
          seq: index + 1,
          playlist: '手动添加',
        },
      ];
      return true;
    }
    delete state.recent[row.id];
    return false;
  });
  persist();
  catalog();
  go('all');
  toast('示例已移除，已绑定的歌曲仍在歌单里。');
}
