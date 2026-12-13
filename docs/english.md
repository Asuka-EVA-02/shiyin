# Shiyin · 拾音

[Try it in your browser](https://asuka-eva-02.github.io/shiyin/) · [Download the standalone HTML](https://github.com/Asuka-EVA-02/shiyin/releases/latest/download/shiyin.html) · [中文首页](../README.md)

You remember the song. Which live recording did you have on repeat?

Shiyin lets you keep a preferred recording next to each song. Search across platforms, paste a share link, and add a note such as “encore, second night.” The next time you click **打开** (Open), you go straight to that page.

[![Shiyin showing the optional sample library, quick search buttons and saved links](preview.png)](https://asuka-eva-02.github.io/shiyin/)

## Try one song

The interface is in Simplified Chinese. No account or installation is required.

1. Select **试用示例歌单** (Try sample playlist), then **确认导入** (Confirm import). The app starts empty in a fresh browser.
2. Choose Bilibili or YouTube next to a song. Click its title for more search providers and alternative queries.
3. Copy the share link for the recording you like. Choose **绑定版本** (Link a version), check the domain, add an optional note and select **保存绑定** (Save).
4. Go to **已绑定** (Linked) and choose **打开** (Open). You can replace a link later without deleting the song.

[See the link editor](binding.png) · [See the mobile layout](mobile.png)

## Bring your own playlist

Open **导入歌单** (Import). Paste one `Title - Artist` per line or choose a UTF-8 TXT or CSV file. Preview changes before confirming. Here is a CSV example.

```csv
title,artist,album,source,url,note
Sea Breeze,The Sample Band,Summer,QQ音乐,,
Sea Breeze,The Sample Band,Summer,网易云音乐,,
Sea Breeze (Live),The Sample Band,The Summer Show,HiFiTi,https://example.org/show,Encore
```

The example URL is a placeholder. The first two rows merge into one song with two sources. The live version stays separate. To keep two performances, put the date or venue in each title.

## Where your library lives

Your songs, links, preferences and recent activity stay in the current browser. Searching sends your query to the selected site. Playback and sign-in are handled there. Shiyin does not host audio or log into music services.

**The hosted page and downloaded file have separate storage.** Before moving the file, changing browsers, or clearing site data, open **备份与恢复** (Backup and restore). Choose **导出备份 · JSON** to export. In the destination copy, choose **导入备份 · JSON** to preview and merge. Portable HTML exports also contain your personal library. Keep them private.

[Release downloads](https://github.com/Asuka-EVA-02/shiyin/releases/latest) · [Detailed guide in Chinese](guide.md) · [Build and test](development.md) · [Report an issue](https://github.com/Asuka-EVA-02/shiyin/issues)
