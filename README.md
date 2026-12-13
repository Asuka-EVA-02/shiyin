<p align="center">
  <a href="https://asuka-eva-02.github.io/shiyin/"><img src="docs/banner.png" width="100%" alt="拾音 Shiyin · 把喜欢的那一版，留在歌名旁边。"></a>
</p>

<p align="center">
  <a href="https://asuka-eva-02.github.io/shiyin/"><strong>在线试用</strong></a>　·　
  <a href="https://github.com/Asuka-EVA-02/shiyin/releases/latest/download/shiyin.html"><strong>下载单文件 HTML</strong></a>　·　
  <a href="https://github.com/Asuka-EVA-02/shiyin/releases/latest">最新版本</a>　·　
  <a href="docs/guide.md">使用指南</a>　·　
  <a href="docs/english.md">English</a>
</p>

**拾音是一个保存在浏览器里的跨平台歌单。** 如果你反复听的是某一场 Live、某个翻唱，甚至是视频里的第二段返场，可以把那条分享链接和备注存到歌名旁边。下次点「打开」，就回到你选的版本。

[![拾音示例歌单。未绑定的歌曲可以去 B 站或 YouTube 搜索，选定版本后可直接打开。](docs/preview.png)](https://asuka-eva-02.github.io/shiyin/)

## 先试一首歌

1. **加到歌单。** [打开拾音](https://asuka-eva-02.github.io/shiyin/)，点「试用示例歌单」并确认导入。也可以直接粘贴自己的歌单。
2. **找到那一版。** 点歌名旁的 **B 站** 或 **YouTube**。想换平台、换译名或保留完整曲名，点歌名展开搜索选项。
3. **贴回链接。** 复制喜欢的分享链接，回到拾音点「绑定版本」。写下“钢琴独奏”或“第二场返场”并保存。以后在「已绑定」里点「打开」即可。

每首歌保留一个首选链接。换链接不会丢掉歌曲。想同时收藏两个现场，可以在歌名里注明场次。

## 把分散的收藏收回来

| 你想做什么 | 拾音怎么帮忙 |
| --- | --- |
| 合并几份歌单 | 粘贴文本或导入 TXT、CSV。先预览再合并，保留不同来源。 |
| 找到具体版本 | 保留 Live、DJ、Remix 等标记，可按完整歌名、主要歌手或别名搜索。 |
| 继续上次的整理 | 从「待绑定」开始，或在「最近打开」找回刚访问的歌曲。 |
| 换浏览器或换设备 | 用 JSON 合并恢复，或导出一份带歌单的便携 HTML。 |

**可以复制下面三行，直接试试导入。** 同一首歌的普通版和现场版会分别保留。

```text
月光奏鸣曲 - 贝多芬
海边的风 - 声音小组
海边的风（Live） - 声音小组
```

[查看导入格式与去重规则](docs/guide.md#导入歌单) · [查看手机界面](docs/mobile.png) · [查看版本绑定示例](docs/binding.png)

## 在线使用还是下载

- **想先试一试**，直接用[网页版](https://asuka-eva-02.github.io/shiyin/)。新歌单默认为空，无需注册。
- **想长期保存在本机**，下载 [shiyin.html](https://github.com/Asuka-EVA-02/shiyin/releases/latest/download/shiyin.html)，放在固定文件夹，用浏览器打开。查找、编辑和备份歌单均可离线完成。

**网页版和下载版各自保存数据，不会自动同步。** 换设备、移动文件或清理浏览器数据前，请先导出 [JSON 备份](docs/guide.md#备份和迁移)。个人备份可能包含私人链接，请妥善保管。

拾音保存的是链接和歌单信息。搜索时会把关键词交给所选网站，播放、登录和访问权限由原站处理。拾音不托管音频，也不会登录音乐账号抓取收藏。

---

[常见问题](docs/guide.md#常见问题) · [构建与测试](docs/development.md) · [反馈问题](https://github.com/Asuka-EVA-02/shiyin/issues)
