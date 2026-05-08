/**
 * NGL Ebook Downloader — National Geographic Learning
 * =====================================================
 * HOW TO USE (Console method):
 *   1. Open the ebook at learn.eltngl.com (must be logged in)
 *   2. Click the book cover to open it — wait for the ebook reader to load
 *   3. Open DevTools Console: F12 → Console tab  (or Cmd+Option+J on Mac)
 *   4. Paste this entire script and press Enter
 *   5. Wait ~10 minutes — PDF files will download automatically one by one
 *   6. Merge the parts with Preview on Mac or ilovepdf.com/merge_pdf
 *
 * HOW TO USE (Bookmarklet method):
 *   See README.md for the one-click bookmarklet setup.
 *
 * WORKS FROM:
 *   - The ebook reader tab directly (/api/interactives/...)
 *   - The dashboard tab (/dashboard/resources/ebook) — checks iframes too
 *
 * OUTPUT FILES:  BookTitle_part01_p1-20.pdf, BookTitle_part02_p21-40.pdf, etc.
 */

(async function () {

  // ─── STEP 1: Load pdf-lib ─────────────────────────────────────────────────
  if (typeof PDFLib === 'undefined') {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('Failed to load pdf-lib from CDN'));
      document.head.appendChild(s);
    });
    console.log('✅ pdf-lib loaded');
  }

  // ─── STEP 2: Find the interactive ID ──────────────────────────────────────
  // It's a UUID in the URL: /api/interactives/{UUID} or /cdn_proxy/{UUID}
  // Check: current page URL, all iframe srcs, all iframe content window hrefs
  const UUID_RE = /(?:interactives|cdn_proxy)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

  function extractId(str) {
    return str && str.match(UUID_RE)?.[1];
  }

  let interactiveId =
    extractId(location.href) ||
    extractId(location.pathname);

  if (!interactiveId) {
    for (const iframe of document.querySelectorAll('iframe')) {
      interactiveId = extractId(iframe.src) || extractId(iframe.id);
      if (interactiveId) break;
      try {
        interactiveId = extractId(iframe.contentWindow?.location?.href);
        if (interactiveId) break;
      } catch (e) { /* cross-origin, skip */ }
    }
  }

  if (!interactiveId) {
    const allText = document.documentElement.innerHTML;
    interactiveId = extractId(allText);
  }

  if (!interactiveId) {
    alert(
      '❌ Could not find the ebook ID.\n\n' +
      'Make sure you:\n' +
      '1. Clicked the book to open the ebook reader (not just the dashboard)\n' +
      '2. Waited for the ebook to fully load\n' +
      '3. Are running the script in the ebook reader tab (the one with the book cover visible)\n\n' +
      'The URL should contain something like:\n' +
      '/api/interactives/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'
    );
    return;
  }

  console.log('📖 Interactive ID found:', interactiveId);

  // Use page title as the base filename, falling back to "NGL_Ebook"
  const bookTitle = (document.title || '')
    .replace(/\s*[-|—].*$/, '')   // strip trailing " — Site Name" suffixes
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'NGL_Ebook';

  const CDN_BASE    = `https://learn.eltngl.com/cdn_proxy/${interactiveId}/media/`;
  const DATA_JS_URL = `https://learn.eltngl.com/cdn_proxy/${interactiveId}/data.js`;

  // ─── STEP 3: Fetch data.js and extract page PDF filenames in order ─────────
  console.log('📥 Fetching page manifest (data.js)...');
  let dataJs;
  try {
    dataJs = await fetch(DATA_JS_URL, { credentials: 'include' }).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    });
  } catch (e) {
    alert(`❌ Could not fetch data.js: ${e.message}\n\nMake sure you are logged in and the ebook is open.`);
    return;
  }

  const allMatches = dataJs.match(/page-[a-f0-9]{32}\.pdf/g) || [];
  const seen = new Set();
  const pageFiles = [];
  for (const m of allMatches) {
    if (!seen.has(m)) { seen.add(m); pageFiles.push(m); }
  }

  if (pageFiles.length === 0) {
    alert('❌ No pages found in data.js. The ebook format may have changed.');
    return;
  }

  console.log(`✅ Found ${pageFiles.length} pages`);
  const PAGE_URLS = pageFiles.map(f => CDN_BASE + f);

  // ─── STEP 4: Protected Shadow DOM overlay ─────────────────────────────────
  // Shadow DOM prevents the ebook app's JS from destroying our UI elements
  const oldHost = document.getElementById('__ngl-pdf-host');
  if (oldHost) oldHost.remove();

  const host = document.createElement('div');
  host.id = '__ngl-pdf-host';
  host.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:2147483647;pointer-events:none;';
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      * { box-sizing: border-box; }
      #box {
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.88);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        color: white; font-family: -apple-system, BlinkMacSystemFont, sans-serif;
        font-size: 16px; gap: 12px; pointer-events: all;
      }
      h2  { margin: 0; font-size: 22px; }
      #bar-wrap { width: 520px; background: #333; border-radius: 8px; overflow: hidden; height: 20px; }
      #bar { height: 100%; background: #f5a623; width: 0%; transition: width 0.3s; border-radius: 8px; }
      #msg    { font-size: 14px; color: #ccc; }
      #detail { font-size: 12px; color: #8f8; max-width: 600px; text-align: center; min-height: 18px; }
      #btn {
        margin-top: 8px; padding: 8px 22px; background: #555; border: none;
        color: white; border-radius: 6px; cursor: pointer; font-size: 14px; display: none;
      }
      #btn:hover { background: #888; }
    </style>
    <div id="box">
      <h2>📚 NGL Ebook Downloader</h2>
      <div id="status">Initializing…</div>
      <div id="bar-wrap"><div id="bar"></div></div>
      <div id="msg"></div>
      <div id="detail"></div>
      <button id="btn">✕ Close</button>
    </div>`;
  shadow.getElementById('btn').onclick = () => host.remove();

  function upd(status, pct, msg, detail) {
    try { shadow.getElementById('status').textContent = status; } catch(e){}
    try { shadow.getElementById('bar').style.width = Math.min(pct, 100) + '%'; } catch(e){}
    if (msg    !== undefined) try { shadow.getElementById('msg').textContent    = msg;    } catch(e){}
    if (detail !== undefined) try { shadow.getElementById('detail').textContent = detail; } catch(e){}
  }

  // ─── STEP 5: Fetch + patch helper ─────────────────────────────────────────
  // Some browser extensions mangle %PDF headers → %ADF.
  // Fix: patch byte [1]: 0x41 → 0x50 on a mutable copy of the buffer.
  // This patch is harmless when the header is already correct.
  async function fetchPatched(url) {
    const resp = await fetch(url, { credentials: 'include' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const orig = await resp.arrayBuffer();
    const copy = orig.slice(0);
    const b = new Uint8Array(copy);
    if (b[0] === 0x25 && b[1] === 0x41) b[1] = 0x50; // %ADF → %PDF
    return copy;
  }

  // ─── STEP 6: Download in chunks of 20 pages ───────────────────────────────
  const CHUNK_SIZE  = 20;
  const totalChunks = Math.ceil(PAGE_URLS.length / CHUNK_SIZE);

  upd(`Downloading ${PAGE_URLS.length} pages in ${totalChunks} parts…`, 2,
      `Each part = up to ${CHUNK_SIZE} pages. Do NOT close this tab.`);

  for (let c = 0; c < totalChunks; c++) {
    const chunkUrls = PAGE_URLS.slice(c * CHUNK_SIZE, (c + 1) * CHUNK_SIZE);
    const { PDFDocument } = PDFLib;
    const merged = await PDFDocument.create();
    let ok = 0;

    for (let i = 0; i < chunkUrls.length; i++) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          if (attempt > 0) await new Promise(r => setTimeout(r, 1500));
          const buf = await fetchPatched(chunkUrls[i]);
          const src = await PDFDocument.load(buf, { ignoreEncryption: true });
          const [page] = await merged.copyPages(src, [0]);
          merged.addPage(page);
          ok++;
          break;
        } catch (e) { /* retry silently */ }
      }

      const globalPage = c * CHUNK_SIZE + i + 1;
      const pct = Math.round((globalPage / PAGE_URLS.length) * 85);
      upd(
        `Part ${c + 1} / ${totalChunks}`, pct,
        `Page ${globalPage} / ${PAGE_URLS.length}   ✅ ${ok} / ${i + 1} in this part`,
        `Part ${c + 1}: ${merged.getPageCount()} pages built`
      );
      await new Promise(r => setTimeout(r, 80));
    }

    upd(`Saving part ${c + 1}…`, Math.round(((c + 0.9) / totalChunks) * 88));
    const pdfBytes  = await merged.save();
    const blob      = new Blob([pdfBytes], { type: 'application/pdf' });
    const dlUrl     = URL.createObjectURL(blob);
    const a         = document.createElement('a');
    const startPage = c * CHUNK_SIZE + 1;
    const endPage   = Math.min((c + 1) * CHUNK_SIZE, PAGE_URLS.length);
    a.href          = dlUrl;
    a.download      = `${bookTitle}_part${String(c + 1).padStart(2, '0')}_p${startPage}-${endPage}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(dlUrl);

    const mb = Math.round(pdfBytes.length / 1024 / 1024 * 10) / 10;
    upd(
      `✅ Part ${c + 1} / ${totalChunks} saved`,
      Math.round(((c + 1) / totalChunks) * 88),
      `${c + 1} of ${totalChunks} files downloaded`,
      `${a.download} — ${ok} pages, ${mb} MB`
    );
    console.log(`✅ Part ${c + 1}/${totalChunks}: ${ok} pages, ${mb} MB`);
    await new Promise(r => setTimeout(r, 500));
  }

  // ─── Done ──────────────────────────────────────────────────────────────────
  upd(
    '🎉 All done!', 100,
    `${totalChunks} PDF files saved to your Downloads folder`,
    'Merge with: Preview on Mac (drag thumbnails) · ilovepdf.com/merge_pdf · Adobe Acrobat'
  );
  try { shadow.getElementById('btn').style.display = 'inline-block'; } catch(e){}
  console.log(`🎉 Done! ${totalChunks} PDF parts downloaded.`);

})();
