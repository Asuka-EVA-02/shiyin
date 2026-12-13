function closePop() {
  if (!currentPop) return;
  $(currentPop).hidden = true;
  document
    .querySelectorAll('[aria-haspopup][aria-expanded="true"]')
    .forEach((x) => x.setAttribute('aria-expanded', 'false'));
  currentPop = '';
}
function showPop(key, anchor) {
  const same = currentPop === key;
  closePop();
  if (same) return;
  currentPop = key;
  $(key).hidden = false;
  $(anchor).setAttribute('aria-expanded', 'true');
}
function toggleNav(open) {
  document.body.classList.toggle('navOpen', open);
  $('shade').hidden = !open;
  $('menu').setAttribute('aria-expanded', String(open));
  $('main').inert = open;
  $('dock').inert = open;
  if (open) {
    closePop();
    $('closeNav').focus();
  } else if ($('side').contains(document.activeElement) && matchMedia('(max-width: 960px)').matches)
    $('menu').focus();
}
function sortOptions() {
  const panel = $('sortPanel');
  panel.replaceChildren();
  for (const [key, name] of Object.entries(sorting)) {
    if (key === 'bound' && view === 'bound') continue;
    const b = button(
      key === 'default' && view === 'recent'
        ? '最近打开'
        : key === 'default' && view === 'bound'
          ? '最近绑定'
          : name,
      '',
      () => {
        sort = key;
        closePop();
        filter();
      },
      'popItem'
    );
    b.dataset.sort = key;
    b.setAttribute('aria-pressed', String(key === sort));
    if (key === sort) b.append(icon('check'));
    panel.append(b);
  }
  showPop('sortPanel', 'sortBtn');
}
function begin() {
  for (const n of document.querySelectorAll('[data-i]')) n.append(icon(n.dataset.i));
  for (let i = 0; i < 26; i++) {
    const p = document.createElementNS(svgNS, 'path');
    p.setAttribute(
      'd',
      'M-10 ' +
        (149 + i * 2) +
        ' C155 ' +
        (199 - i * 4.4) +
        ' 224 ' +
        (-27 + i * 9.4) +
        ' 475 ' +
        (103 - i * 4.8)
    );
    $('waves').append(p);
  }
  $('menu').onclick = () => toggleNav(true);
  $('closeNav').onclick = $('shade').onclick = () => toggleNav(false);
  window.addEventListener('resize', () => {
    syncGlobal();
    if (innerWidth > 960 && !$('shade').hidden) toggleNav(false);
  });
  $('dlgClose').onclick = () => dismiss();
  $('dialog').addEventListener('cancel', (e) => {
    e.preventDefault();
    dismiss();
  });
  $('dialog').addEventListener('click', (e) => {
    if (e.target !== $('dialog')) return;
    const d = $('dialog').getBoundingClientRect();
    if (e.clientY < d.top || e.clientY > d.bottom || e.clientX < d.left || e.clientX > d.right)
      dismiss();
  });
  $('filterBtn').onclick = () => showPop('filterPanel', 'filterBtn');
  $('sortBtn').onclick = sortOptions;
  $('platformPick').onclick = pickProvider;
  $('q').oninput = () => {
    closePop();
    syncGlobal();
    filter();
    if (window.scrollY > 2) window.scrollTo(0, 0);
  };
  $('clearQ').onclick = () => {
    $('q').value = '';
    $('q').oninput();
    $('q').focus();
  };
  $('webSearch').addEventListener('click', (e) => {
    if (!globalQuery()) {
      e.preventDefault();
      $('q').focus();
      toast('先输入歌名或歌手，再选择搜索平台。');
    }
    closePop();
  });
  $('webSearch').onkeydown = (e) => {
    if (e.key === ' ' || (!globalQuery() && e.key === 'Enter')) {
      e.preventDefault();
      $('webSearch').click();
    }
  };
  $('q').addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      $('webSearch').click();
    }
  });
  $('resetMini').onclick = () => go(view, source);
  $('hideClips').onchange = $('hideShort').onchange = (e) => {
    hideShort = e.target.checked;
    filter();
  };
  $('sync').onclick = $('warning').onclick = $('saveState').onclick = openBackup;
  $('preferences').onclick = preferences;
  $('importHero').onclick = $('loadSongs').onclick = importList;
  $('clearDemo').onclick = removeDemo;
  $('listInput').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) readList(file);
  });
  $('newTrack').onclick = () => newSong(globalQuery());
  $('export').onclick = showExport;
  $('more').onclick = more;
  $('backupInput').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    importPreview(file);
  });
  $('random').onclick = () => {
    if (filtered.length) songInfo(filtered[Math.floor(Math.random() * filtered.length)]);
  };
  $('dockBind').onclick = () => bindEditor(idMap.get(dockId));
  $('dockClose').onclick = closeDock;
  $('clearHistory').onclick = () => {
    if (!confirm('要清除全部最近打开记录吗？绑定和收藏会保留。')) return;
    state.recent = {};
    persist(false);
    nav();
    filter();
  };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.pop,[aria-haspopup]')) closePop();
  });
  document.addEventListener('keydown', (e) => {
    if ($('dialog').open || e.isComposing) return;
    if (e.key === 'Escape') {
      if (currentPop) {
        e.preventDefault();
        document.querySelector('[aria-haspopup][aria-expanded="true"]')?.focus();
        closePop();
      } else if (!$('shade').hidden) toggleNav(false);
      else if (e.target === $('q')) {
        $('clearQ').click();
        e.preventDefault();
      } else if (dockId) closeDock();
    }
    const typing = e.target.closest('input,textarea,select,[contenteditable]');
    if (
      ((!typing && e.key === '/') || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) &&
      !e.altKey
    ) {
      e.preventDefault();
      toggleNav(false);
      closePop();
      $('q').focus();
      $('q').select();
    }
  });
  document.addEventListener('paste', (e) => {
    if (
      $('dialog').open ||
      !dockId ||
      !$('shade').hidden ||
      e.target.closest('input,textarea,select,[contenteditable]')
    )
      return;
    const url = parseShare(e.clipboardData?.getData('text/plain'));
    if (url) {
      e.preventDefault();
      bindEditor(idMap.get(dockId), url);
    }
  });
  window.addEventListener('storage', (e) => {
    if (e.key !== storeKey && e.key !== null) return;
    if (!e.newValue) {
      canStore = false;
      readFailed = true;
      storageLine();
      return;
    }
    try {
      const raw = localStorage.getItem(storeKey);
      if (!raw || raw === oldRaw) return;
      const latest = decodeState(JSON.parse(raw));
      oldRaw = raw;
      state = latest;
      canStore = true;
      readFailed = false;
      refresh();
      if (activeSave) writeToDisk();
    } catch {
      canStore = false;
      readFailed = true;
      storageLine();
    }
  });
  window.addEventListener('beforeunload', (e) => {
    if (saveBusy || dirtyEditor || (!canStore && state.changed > state.exported)) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  catalog();
  nav();
  syncGlobal();
  filter();
}
begin();
