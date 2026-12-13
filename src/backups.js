function download(file, text, type, withBom = false) {
  const blob = new Blob([withBom ? '\ufeff' : '', text], { type: type + ';charset=utf-8' });
  const temp = make('a');
  temp.href = URL.createObjectURL(blob);
  temp.download = file;
  document.body.append(temp);
  temp.click();
  temp.remove();
  setTimeout(() => URL.revokeObjectURL(temp.href), 45000);
}
function cell(v) {
  const s = text(v);
  return '"' + (/^[=+\-@＝＋－＠]/u.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
}
const csvFile = (name, rows) =>
  download(
    name,
    rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n',
    'text/csv',
    true
  );
function txt() {
  download(
    '收藏总歌单_' + filtered.length + '首.txt',
    filtered.map((t) => [t.title, t.artist].filter(Boolean).join(' - ')).join('\r\n') + '\r\n',
    'text/plain',
    true
  );
}
function csv() {
  const lines = [
    [
      '总歌单序号',
      '歌名',
      '歌手',
      '来源',
      '来源序号',
      '原歌名',
      '原歌手',
      '原专辑',
      '时长（秒）',
      '曲目标注时长（秒）',
      '原始链接',
      '日期',
      '合并备注',
      '待核对',
    ],
  ];
  for (const t of filtered)
    for (const s of t.sources)
      lines.push([
        t.seq,
        t.title,
        t.artist,
        s.name,
        s.seq,
        s.title,
        s.artist,
        s.album,
        s.seconds || '',
        s.listed || '',
        s.url,
        s.date || '',
        [t.reason, ...(t.notes || []).map((z) => z[0])].filter(Boolean).join(' '),
        t.review,
      ]);
  csvFile('收藏来源_' + (lines.length - 1) + '条.csv', lines);
}
function linkCsv() {
  const lines = [['总歌单序号', '歌名', '歌手', '版本备注', '已绑定链接', '绑定时间', '原始来源']];
  for (const t of filtered) {
    let b = state.links[t.id];
    lines.push([
      t.seq,
      t.title,
      t.artist,
      b?.note,
      b?.url,
      b ? when(b.time) : '',
      [...t.sourcesSet].join(' / '),
    ]);
  }
  csvFile('歌曲与绑定_' + (lines.length - 1) + '首.csv', lines);
}
function optionRow(name, title, sub, fn, id) {
  const b = button('', null, fn, 'fileChoice');
  b.id = id;
  b.append(
    box('fileIcon', icon(name)),
    box('fileWords', make('strong', '', title), make('span', '', sub)),
    icon('right')
  );
  return b;
}
function showExport() {
  const body = showModal('导出歌单');
  body.append(heading('当前列表 · ' + filtered.length + ' 首'));
  const choices = [
    optionRow('music', '纯文本歌单 · TXT', '歌名和歌手，按当前排序导出', txt, 'download'),
    optionRow('link', '歌曲与绑定 · CSV', '包含保存的链接和版本备注', linkCsv, 'linksCSV'),
    optionRow(
      'album',
      '原始来源明细 · CSV',
      '保留原平台链接、来源顺序和合并备注',
      csv,
      'detailExport'
    ),
  ];
  choices.forEach((b) => {
    b.disabled = !filtered.length;
    body.append(b);
  });
  body.append(
    heading('完整音乐库 · ' + tracks.length + ' 首'),
    optionRow(
      'archive',
      '导出便携歌单 · HTML',
      '可独立打开，包含所有收藏、绑定、最近记录和偏好',
      portable,
      'portable'
    ),
    button('备份与恢复', 'archive', openBackup, 'btn quiet marginTop')
  );
}
const fileStamp = () => when(Date.now()).replace(/[-:]/g, '').replace(' ', '-');
function snapshotState() {
  return { ...state, exported: Math.max(Date.now(), state.changed) };
}
function bundle() {
  return JSON.stringify(
    {
      format: 'shiyin-favorites',
      version: 2,
      createdAt: new Date().toISOString(),
      baseSize: 0,
      state: snapshotState(),
    },
    null,
    2
  );
}
function recordDownload() {
  state.exported = Math.max(Date.now(), state.changed);
  persist(false, false);
  toast('已发起下载，请保管好文件');
}
function exportJSON() {
  download('拾音备份-' + fileStamp() + '.json', bundle(), 'application/json');
  recordDownload();
}
function portable() {
  const seed = JSON.stringify({ slot: makeId(), state: snapshotState() })
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
  const page = pristine.replace(
    /(<script type="application\/json" id="snapshot">)[^<]*(<\/script>)/,
    (m, b, e) => b + seed + e
  );
  if (page === pristine) {
    toast('生成失败，请改用 JSON 备份。');
    return;
  }
  download('拾音便携歌单-' + fileStamp() + '.html', page, 'text/html');
  recordDownload();
}
function readBundle(str) {
  let b;
  try {
    b = JSON.parse(str.replace(/^\ufeff/, ''));
  } catch {
    throw Error('无法读取此文件，请选择拾音导出的 JSON 备份。');
  }
  if (b?.format !== 'shiyin-favorites' || b.version !== 2 || b.baseSize !== 0)
    throw Error('这不是当前歌单的拾音备份。');
  return decodeState(b.state);
}
const maxBackup = 48 * 1024 * 1024;
function openBackup() {
  const body = showModal('备份与恢复', 'backupDialog');
  const count = Object.keys(state.links).length;
  body.append(
    box(
      'backupLabel',
      icon('archive'),
      box(
        '',
        make('strong', '', tracks.length + ' 首歌曲 · ' + count + ' 个绑定'),
        help(
          '当前浏览器保存 ' +
            state.added.length +
            ' 首歌曲和 ' +
            Object.keys(state.recent).length +
            ' 条最近记录。'
        )
      )
    )
  );
  body.append(
    help('原始歌单文件不会随操作自动改写。清除浏览器数据、换路径或换设备前，请先保存一份备份。')
  );
  body.append(
    optionRow(
      'album',
      '保存便携歌单 · HTML',
      '包含整套歌单和当前绑定。复制到其他设备后直接打开。',
      portable,
      'portableCopy'
    ),
    optionRow(
      'download',
      '导出备份 · JSON',
      '保存所有歌曲、来源、绑定、最近记录和偏好，适合日后合并。',
      exportJSON,
      'exportJSON'
    ),
    optionRow(
      'upload',
      '导入备份 · JSON',
      '先预览差异，默认保留本机已有绑定。',
      () => {
        $('backupInput').value = '';
        $('backupInput').click();
      },
      'importJSON'
    )
  );
  if (typeof window.showSaveFilePicker === 'function' && window.isSecureContext) {
    body.append(heading('自动备份到本机文件'));
    const subtitle = activeSave
      ? '正在保存到「' + activeSave.name + '」，关闭网页后自动停止。'
      : '选择一个专用 JSON 文件，之后每次绑定或修改都会更新。仅本次打开有效。';
    body.append(
      optionRow(
        'archive',
        activeSave ? '停止自动备份' : '选择自动备份文件',
        subtitle,
        () => {
          if (activeSave) {
            activeSave = null;
            saveAgain = false;
            storageLine();
            openBackup();
          } else chooseAuto();
        },
        'autoFile'
      )
    );
  }
  body.append(
    help('备份可能含私人链接，只分享给你信任的人。外部网页失效后，可在原歌曲上重新绑定。')
  );
}
async function chooseAuto() {
  if (saveBusy) return;
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: '拾音自动备份-' + fileStamp() + '.json',
      types: [{ description: '拾音备份', accept: { 'application/json': ['.json'] } }],
      excludeAcceptAllOption: true,
    });
    const file = await handle.getFile();
    if (!file.name.toLowerCase().endsWith('.json') || file.size > maxBackup)
      throw Error('请选择新的 JSON 文件。');
    if (file.size > 0) {
      let previous;
      try {
        previous = readBundle(await file.text());
      } catch {
        throw Error('原文件不是拾音备份。为保留其内容，请选择新文件。');
      }
      if (
        !confirm(
          '原备份含 ' +
            Object.keys(previous.links).length +
            ' 个绑定，确定用当前 ' +
            Object.keys(state.links).length +
            ' 个绑定覆盖该备份？'
        )
      )
        return;
    }
    activeSave = handle;
    saveError = '';
    storageLine();
    await writeToDisk();
    if (activeSave) {
      openBackup();
      toast('自动备份已开启');
    }
  } catch (e) {
    if (e.name !== 'AbortError')
      toast(e.name === 'Error' ? e.message : '当前环境无法写入，请使用手动导出。', 4600);
  }
}
async function writeToDisk() {
  if (!activeSave) return;
  if (saveBusy) {
    saveAgain = true;
    return;
  }
  saveBusy = true;
  storageLine();
  try {
    do {
      saveAgain = false;
      const revision = state.changed,
        content = bundle(),
        writer = await activeSave.createWritable();
      try {
        await writer.write(content);
        await writer.close();
      } catch (e) {
        try {
          await writer.abort();
        } catch {}
        throw e;
      }
      state.exported = Math.max(state.exported, revision);
      persist(false, false);
    } while (saveAgain && activeSave);
  } catch {
    activeSave = null;
    saveAgain = false;
    saveError = '自动备份失败，已暂停。请重新选择文件，或手动导出备份。';
    toast(saveError, 5200);
  } finally {
    saveBusy = false;
    storageLine();
  }
}

function planImport(incoming, preferIncoming, keepPrefs) {
  const target = decodeState(state);
  const bySong = new Map(tracks.map((t) => [songKey(t), t.id]));
  const byId = new Map(target.added.map((t) => [t.id, t]));
  const remap = new Map();
  let add = 0,
    fresh = 0,
    collisions = 0,
    identical = 0;
  for (const extra of incoming.added) {
    const pair = songKey(extra);
    if (bySong.has(pair)) {
      const id = bySong.get(pair);
      remap.set(extra.id, id);
      if (extra.sources?.length) mergeSources(byId.get(id), extra.sources);
      continue;
    }
    if (byId.has(extra.id)) throw Error('发现编号冲突的歌曲，已停止合并。');
    target.added.push(extra);
    byId.set(extra.id, extra);
    remap.set(extra.id, extra.id);
    bySong.set(pair, extra.id);
    add++;
  }
  for (const [id, b] of Object.entries(incoming.links)) {
    const k = remap.get(id),
      old = target.links[k];
    if (!old) {
      target.links[k] = b;
      fresh++;
    } else if (old.url === b.url && old.note === b.note) identical++;
    else {
      collisions++;
      if (preferIncoming) target.links[k] = b;
    }
  }
  for (const [id, r] of Object.entries(incoming.recent)) {
    const k = remap.get(id);
    if (!target.recent[k] || target.recent[k].time < r.time) target.recent[k] = r;
  }
  if (!keepPrefs) target.prefs = incoming.prefs;
  return { target: decodeState(target), add, fresh, collisions, identical };
}
async function importPreview(file) {
  if (!file) return;
  try {
    if (file.size > maxBackup) throw Error('备份文件过大。');
    const incoming = readBundle(await file.text()),
      p = planImport(incoming, false, true);
    const token = state.changed;
    const body = showModal('合并备份');
    body.append(
      make('strong', 'fileName', file.name),
      help(
        '将新增 ' +
          p.add +
          ' 首歌、' +
          p.fresh +
          ' 个绑定。另有 ' +
          p.identical +
          ' 个相同绑定和 ' +
          p.collisions +
          ' 个冲突。现有收藏不会被移除。'
      )
    );
    const resolution = picker(
      '同一首歌有不同绑定时',
      { keep: '保留本机版本', replace: '改用备份版本' },
      'keep'
    );
    resolution.select.id = 'conflicts';
    if (p.collisions) body.append(resolution.wrap);
    const label = make('label', 'check optionCheck'),
      prefs = make('input');
    prefs.type = 'checkbox';
    prefs.checked = !state.changed;
    label.append(prefs, '同时恢复搜索偏好');
    body.append(label, help('最近打开的记录按时间合并。导入的链接不会自动打开。'));
    const submit = button(
      '确认合并',
      'check',
      () => {
        if (token !== state.changed) {
          toast('本机数据已变化，请重新导入。');
          return;
        }
        try {
          state = planImport(
            incoming,
            resolution.select.value === 'replace',
            !prefs.checked
          ).target;
          persist();
          dismiss(true);
          catalog();
          go('all');
          closeDock();
          toast('合并完成 · 共 ' + Object.keys(state.links).length + ' 个绑定');
        } catch (e) {
          toast(e.message, 4800);
        }
      },
      'btn primary'
    );
    submit.id = 'applyImport';
    body.append(actions(button('返回', null, openBackup), submit));
  } catch (e) {
    toast(e.message || '备份格式不正确，原有数据未变。', 5200);
  }
}
