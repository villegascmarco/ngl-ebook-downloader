# NGL Ebook Downloader

A browser script that downloads National Geographic Learning (NGL) ebooks from **learn.eltngl.com** as PDF files.

> **For personal use only.** Only download ebooks you have a valid subscription to access. Respect your institution's terms of service.

---

## Features

- Works on any NGL ebook (Life, Evolve, Navigate, etc.)
- Auto-detects the ebook ID from the current page or iframes
- Downloads pages in 20-page PDF chunks to avoid memory issues
- Shows a progress overlay with live status
- Fixes a PDF header corruption bug caused by some browser extensions
- Output files are automatically named after the book title

---

## Usage

### Method 1 — Paste in Console (always works)

1. Open the ebook at [learn.eltngl.com](https://learn.eltngl.com) (must be logged in)
2. Click the book cover to open the ebook reader — wait for it to fully load
3. Open DevTools Console: `F12` → **Console** tab  (Mac: `Cmd+Option+J`)
4. Copy the contents of [`downloader.js`](./downloader.js) and paste it into the console
5. Press `Enter` and wait ~10 minutes — PDF parts download automatically

### Method 2 — Bookmarklet (one-click, after setup)

1. Create a new bookmark in your browser
2. Set the **URL** to:
   ```
   javascript:(function(){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/YOUR_GITHUB_USERNAME/ngl-ebook-downloader@main/downloader.js?'+Date.now();document.head.appendChild(s);})();
   ```
   > Replace `YOUR_GITHUB_USERNAME` with your actual GitHub username after pushing this repo.
3. Navigate to the ebook reader tab and click the bookmark

---

## Output

Files are saved to your **Downloads** folder, named after the book:

```
BookTitle_part01_p1-20.pdf
BookTitle_part02_p21-40.pdf
BookTitle_part03_p41-60.pdf
...
```

### Merging the parts

| Tool | How |
|------|-----|
| **Preview (Mac)** | Open all parts → View > Thumbnails → drag to reorder → File > Export as PDF |
| **ilovepdf.com** | [ilovepdf.com/merge_pdf](https://www.ilovepdf.com/merge_pdf) — free, no install |
| **Adobe Acrobat** | Tools > Combine Files |

---

## Troubleshooting

**"Could not find the ebook ID"**
- Make sure you clicked the book cover so the ebook reader is open (not just the dashboard)
- The URL should contain `/api/interactives/` or `/cdn_proxy/` followed by a UUID

**PDF downloads but pages look corrupted**
- The script auto-fixes a known issue where some browser extensions mangle PDF headers
- If you see garbled pages, try running in an incognito window with extensions disabled

**Bookmarklet does nothing**
- The script is loaded from jsDelivr CDN — changes take up to 24 h to propagate
- For instant updates, use the console method with the latest `downloader.js`

---

## License

[MIT](./LICENSE)
