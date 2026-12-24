function formatTime12(raw){var c=String(raw||"--:--").split(" ")[0].split(":"),h=Number(c[0]);if(isNaN(h)||!c[1])return String(raw||"--:--").split(" ")[0];return (h%12||12)+":"+c[1]+" "+(h>=12?"م":"ص");}

/* =================== UTILITIES & STATE =================== */
let currentAiMode = 'شامل';
let currentSiteCat = 'الكل';
let currentCatalogCat = 'الكل';
let catalogPage = 1;
let readerFontSize = 20;
let allHadiths = [];
let filteredHadiths = [];
let hadithPage = 1;
let currentSurahNum = null;
let currentSurahAyahs = [];
let currentSurahTafsir = [];

function normalizeAr(str = '') {
  return String(str)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
    .toLowerCase();
}

function smartQuery(q) {
  if (/[():"]| OR | AND /.test(q)) return q;
  const w = q.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[^\u0600-\u06FF\w\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  return w.map(x => {
    const v = new Set([x, x.replace(/[أإآ]/g, 'ا'), x.replace(/ة$/, 'ه'), x.replace(/ى$/, 'ي')]);
    return '(' + [...v].join(' OR ') + ')';
  }).join(' AND ') || q;
}

function escapeJs(str = '') {
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/`/g, '\\`').replace(/\n/g, '\\n');
}

function toggleTheme() {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  localStorage.setItem('manarah_theme', isDark ? 'dark' : 'light');
  document.getElementById('themeBtn').innerHTML = isDark ? '<span class="tb-ico">☀️</span><span>نهاري</span>' : '<span class="tb-ico">🌙</span><span>ليلي</span>';
}
if (localStorage.getItem('manarah_theme') === 'dark') toggleTheme();

function switchTab(tab) {
  document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('tab-' + tab);
  if (target) target.classList.add('active');
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'books' && !document.getElementById('booksResults').innerHTML) searchArchiveBooks();
  if (tab === 'quran') { if (!document.getElementById('surahList').innerHTML) renderSurahList(); if (!window.__keepQuranSubOnSwitch && typeof window.closeQuranSubScreen === 'function') window.closeQuranSubScreen(); window.__keepQuranSubOnSwitch = false; }
  if (tab === 'hadith' && !allHadiths.length) loadHadithBook();
  if (tab === 'saved') renderSaved();
  if (tab === 'mizan' && typeof window.renderMizanPage === 'function') window.renderMizanPage();
  if (tab === 'courses' && typeof window.initCoursesAcademy === 'function') window.initCoursesAcademy();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
function openSettingsModal() {
  if (typeof window.refreshOtaStatusUI === 'function') window.refreshOtaStatusUI();
  openModal('settingsModal');
}
function copyText(txt) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(txt).then(() => alert('✅ تم النسخ بنجاح')).catch(() => fallbackCopy(txt));
  } else {
    fallbackCopy(txt);
  }
}
function fallbackCopy(txt) {
  const ta = document.createElement('textarea');
  ta.value = txt; document.body.appendChild(ta); ta.select();
  document.execCommand('copy'); document.body.removeChild(ta);
  alert('✅ تم النسخ بنجاح');
}
function saveItem(type, title, content) {
  const list = JSON.parse(localStorage.getItem('manarah_saved') || '[]');
  list.unshift({ id: Date.now(), type, title, content, date: new Date().toLocaleDateString('ar-EG') });
  localStorage.setItem('manarah_saved', JSON.stringify(list));
  alert('🔖 تم الحفظ في المحفوظات');
}

/* =================== 1. IN-APP FIQH & FATWA ENCYCLOPEDIA (ZERO EXTERNAL REDIRECTS) =================== */
let fiqhPage = 1;

function quickFedSearch(q) {
  const inp = document.getElementById('federatedQueryInput');
  if (inp) inp.value = q;
  currentSiteCat = 'الكل';
  document.querySelectorAll('#siteCatChips .chip').forEach((c, i) => c.classList.toggle('active', i === 0));
  fiqhPage = 1;
  renderSitesDirectory();
}

function runFederatedSearch() {
  fiqhPage = 1;
  renderSitesDirectory();
}

function expandColloquialWords(rawQuery) {
  const norm = normalizeAr(rawQuery);
  const words = norm.split(/\s+/).filter(Boolean);
  const expanded = new Set(words);
  words.forEach(w => {
    if (typeof COLLOQUIAL_SYNONYMS !== 'undefined' && COLLOQUIAL_SYNONYMS[w]) {
      normalizeAr(COLLOQUIAL_SYNONYMS[w]).split(/\s+/).forEach(syn => expanded.add(syn));
    }
  });
  return Array.from(expanded);
}

function setSiteCategory(cat, btn) {
  currentSiteCat = cat;
  fiqhPage = 1;
  document.querySelectorAll('#siteCatChips .chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderSitesDirectory();
}

function openFatwaDetailModal(idx) {
  const db = (typeof LOCAL_FATWA_ENC_DB !== 'undefined') ? LOCAL_FATWA_ENC_DB : [];
  const item = db[idx];
  if (!item) return;
  document.getElementById('modalTitle').textContent = '⚖️ ' + item.title;
  document.getElementById('modalToolbar').style.display = 'none';
  document.getElementById('modalBody').innerHTML = `
    <div style="margin-bottom:10px;"><span class="badge">${item.cat} • ${item.source}</span></div>
    <div class="fatwa-hit" style="margin-bottom:12px;">
      <h4 style="color:var(--gold);margin-bottom:6px;">📌 الخلاصة والحكم الشرعي:</h4>
      <p style="font-size:0.98rem;line-height:1.9;">${item.summary}</p>
    </div>
    <div class="fatwa-hit" style="border-right-color:#1E7E4A;margin-bottom:12px;">
      <h4 style="color:#1E7E4A;margin-bottom:6px;">📖 الدليل من الكتاب والسنة:</h4>
      <p style="font-family:'Amiri',serif;font-size:1.18rem;line-height:2;">${item.evidence}</p>
    </div>
    <div class="tool-box" style="box-shadow:none;margin-bottom:12px;">
      <h4 style="font-size:0.95rem;color:var(--gold);">🔎 التفصيل الفقهي وأقوال أهل العلم:</h4>
      <p style="font-size:0.94rem;line-height:1.85;">${item.details}</p>
    </div>
    <div class="card-actions">
      <button class="btn btn-sm btn-gold" onclick="saveItem('مسألة فقهية', '${escapeJs(item.title)}', '${escapeJs(item.summary + '\\n\\nالدليل: ' + item.evidence + '\\n\\nالتفصيل: ' + item.details + '\\nالمصدر: ' + item.source)}')">🔖 حفظ في المحفوظات</button>
      <button class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(item.title + '\\n\\nالخلاصة: ' + item.summary + '\\nالدليل: ' + item.evidence + '\\nالتفصيل: ' + item.details)}')">📋 نسخ كامل المسألة</button>
      <button class="btn btn-sm btn-outline" onclick="closeModal('readerModal');openCardWithText('${escapeJs(item.title + '\\n' + item.summary.slice(0, 210))}', '${escapeJs(item.cat + ' — تطبيق منارة')}')">🎨 تصميم بطاقة</button>
    </div>
  `;
  openModal('readerModal');
}

function renderSitesDirectory() {
  const db = (typeof LOCAL_FATWA_ENC_DB !== 'undefined') ? LOCAL_FATWA_ENC_DB : [];
  const countBadge = document.getElementById('sitesCountBadge');
  if (countBadge) countBadge.textContent = db.length;
  const statFatwas = document.getElementById('statFatwas');
  if (statFatwas) statFatwas.textContent = db.length;

  const inp = document.getElementById('federatedQueryInput');
  const raw = inp ? inp.value.trim() : '';
  const terms = raw ? extractSmartTokens(raw) : [];

  let rows = db.map((item, idx) => {
    const matchCat = currentSiteCat === 'الكل' || item.cat === currentSiteCat;
    if (!matchCat) return null;
    if (!terms.length) return { item, idx, score: 1 };
    const score = scoreTextMatch(`${item.cat} ${item.keywords} ${item.summary} ${item.evidence} ${item.details}`, `${item.title} ${item.keywords}`, terms);
    return score > 0 ? { item, idx, score } : null;
  }).filter(Boolean);

  if (terms.length) rows.sort((a, b) => b.score - a.score);

  const perPage = 18;
  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
  if (fiqhPage > totalPages) fiqhPage = 1;
  const slice = rows.slice((fiqhPage - 1) * perPage, fiqhPage * perPage);

  const statusEl = document.getElementById('fiqhStatusLine');
  if (statusEl) {
    statusEl.textContent = `عرض ${slice.length} من أصل ${rows.length} مسألة موثّقة (${currentSiteCat}) — جميع النتائج تُقرأ داخل التطبيق بدون نت`;
  }

  const grid = document.getElementById('sitesDirectoryGrid');
  if (!grid) return;
  if (!slice.length) {
    grid.innerHTML = `<div class="fed-box" style="grid-column:1/-1;text-align:center;">
      <p class="meta" style="margin-bottom:10px;">لم تُطابق الكلمة مسألة فقهية مباشرة في هذا القسم — جرّب البحث الشامل داخل القرآن والحديث والكتب والسير:</p>
      <button class="btn btn-gold btn-sm" onclick="switchTab('ai');fillAndAsk('${escapeJs(raw)}')">🔎 ابحث في الباحث الشامل داخل التطبيق</button>
    </div>`;
  } else {
    grid.innerHTML = slice.map(({ item, idx }) => `
      <div class="item-card">
        <div>
          <span class="badge">${item.cat}</span>
          <h3 style="margin-top:6px;">${item.title}</h3>
          <p class="meta" style="margin-top:5px;">${item.summary.slice(0, 155)}${item.summary.length > 155 ? '...' : ''}</p>
          <div class="meta" style="font-size:0.76rem;margin-top:6px;color:var(--gold);font-weight:700;">📚 ${item.source}</div>
        </div>
        <div class="card-actions">
          <button class="btn btn-sm btn-gold" onclick="openFatwaDetailModal(${idx})">📖 اقرأ الحكم والدليل</button>
          <button class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(item.title + '\\n' + item.summary + '\\nالدليل: ' + item.evidence)}')">📋 نسخ</button>
          <button class="btn btn-sm btn-outline" onclick="saveItem('مسألة فقهية', '${escapeJs(item.title)}', '${escapeJs(item.summary + '\\n\\nالدليل: ' + item.evidence)}')">🔖</button>
        </div>
      </div>
    `).join('');
  }

  const pager = document.getElementById('fiqhPager');
  if (pager) {
    pager.innerHTML = totalPages > 1 ? `
      <button class="btn btn-sm btn-outline" ${fiqhPage <= 1 ? 'disabled' : ''} onclick="fiqhPage--;renderSitesDirectory();window.scrollTo(0,220)">السابق</button>
      <span class="meta" style="align-self:center;">صفحة ${fiqhPage} من ${totalPages}</span>
      <button class="btn btn-sm btn-outline" ${fiqhPage >= totalPages ? 'disabled' : ''} onclick="fiqhPage++;renderSitesDirectory();window.scrollTo(0,220)">التالي</button>
    ` : '';
  }
}

/* =================== 2. MASSIVE BOOKS CATALOG + ARCHIVE.ORG =================== */
function initBooksCatalogUI() {
  const cats = (typeof BOOKS_CATEGORIES !== 'undefined') ? BOOKS_CATEGORIES : [];
  const meta = (typeof BOOKS_SECTIONS_META !== 'undefined') ? BOOKS_SECTIONS_META : [];
  const allBooks = (typeof BOOKS_CATALOG_DB !== 'undefined') ? BOOKS_CATALOG_DB : [];
  const cBadge = document.getElementById('catalogCountBadge');
  if (cBadge) cBadge.textContent = allBooks.length;
  const sBadge = document.getElementById('statBooks');
  if (sBadge) sBadge.textContent = allBooks.length;

  // Render visual Section Cards (سكاشن المكتبة)
  const secGrid = document.getElementById('bookSectionsGrid');
  if (secGrid && meta.length) {
    secGrid.innerHTML = meta.map(s => {
      const cnt = allBooks.filter(b => b.c === s.cat).length;
      return `
        <div class="book-sec-card ${currentCatalogCat === s.cat ? 'active' : ''}" data-sec="${s.cat}" onclick="openBookSection('${escapeJs(s.cat)}')">
          <div class="sec-top">
            <span class="sec-ico">${s.ico}</span>
            <span class="badge">${cnt} كتاباً</span>
          </div>
          <div class="sec-title">${s.cat}</div>
          <div class="sec-sub">${s.sub}</div>
        </div>`;
    }).join('');
  }

  document.getElementById('catalogCatChips').innerHTML =
    `<button class="chip ${currentCatalogCat === 'الكل' ? 'active' : ''}" data-cat="الكل" onclick="setCatalogCat('الكل', this)">الكل (${allBooks.length})</button>` +
    cats.map(c => {
      const cnt = allBooks.filter(b => b.c === c).length;
      return `<button class="chip ${currentCatalogCat === c ? 'active' : ''}" data-cat="${c}" onclick="setCatalogCat('${escapeJs(c)}', this)">${c} (${cnt})</button>`;
    }).join('');
  renderBooksCatalog();
}

function openBookSection(cat) {
  setCatalogCat(cat, null);
  const card = document.getElementById('booksCatalogCard');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setCatalogCat(cat, btn) {
  currentCatalogCat = cat;
  catalogPage = 1;
  document.querySelectorAll('#catalogCatChips .chip').forEach(c => {
    c.classList.toggle('active', c.dataset.cat === cat);
  });
  document.querySelectorAll('#bookSectionsGrid .book-sec-card').forEach(c => {
    c.classList.toggle('active', c.dataset.sec === cat);
  });
  const h = document.getElementById('activeBookSectionHeading');
  if (h) h.textContent = cat === 'الكل' ? '🏛️ جميع أمهات الكتب المصنّفة' : `📚 قسم: ${cat}`;
  renderBooksCatalog();
}

function renderBooksCatalog() {
  const allBooks = (typeof BOOKS_CATALOG_DB !== 'undefined') ? BOOKS_CATALOG_DB : [];
  const q = normalizeAr(document.getElementById('catalogFilterInput').value);
  const filtered = allBooks.filter(b => {
    const mCat = currentCatalogCat === 'الكل' || b.c === currentCatalogCat;
    const mTxt = !q || normalizeAr(`${b.t} ${b.a} ${b.c} ${b.d}`).includes(q);
    return mCat && mTxt;
  });

  const perPage = 24;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  if (catalogPage > totalPages) catalogPage = 1;
  const slice = filtered.slice((catalogPage - 1) * perPage, catalogPage * perPage);

  document.getElementById('booksCatalogStatus').textContent = `عرض ${slice.length} من أصل ${filtered.length} كتاباً مطابقاً`;
  document.getElementById('booksCatalogGrid').innerHTML = slice.map(b => `
    <div class="item-card">
      <div>
        <span class="badge">${b.c}</span>
        <h3 style="margin-top:5px;">${b.t}</h3>
        <div class="meta" style="font-weight:700;margin:2px 0;">✍️ ${b.a}</div>
        <p class="meta">${b.d}</p>
      </div>
      <div class="card-actions">
        <button class="btn btn-sm btn-gold" onclick="openBookDirectPdf('${escapeJs(b.t)}', '${escapeJs(b.a)}')">📄 اقرأ PDF الآن</button>
        <button class="btn btn-sm btn-gold" onclick="summarizeBookAI('${escapeJs(b.t)}', '${escapeJs(b.a)}')">📋 بطاقة الكتاب</button>
        <button class="btn btn-sm btn-outline" onclick="saveItem('كتاب مرجعي', '${escapeJs(b.t)}', '${escapeJs('المؤلف: ' + b.a + '\\nالقسم: ' + b.c + '\\n' + b.d)}')">🔖</button>
      </div>
    </div>
  `).join('') || '<div class="loader">لا يوجد كتاب مطابق في الفهرس؛ جرّب البحث المباشر في Archive.org بالأعلى.</div>';

  document.getElementById('booksCatalogPager').innerHTML = totalPages > 1 ? `
    <button class="btn btn-sm btn-outline" ${catalogPage <= 1 ? 'disabled' : ''} onclick="catalogPage--;renderBooksCatalog();">السابق</button>
    <span class="meta" style="align-self:center;">صفحة ${catalogPage} من ${totalPages}</span>
    <button class="btn btn-sm btn-outline" ${catalogPage >= totalPages ? 'disabled' : ''} onclick="catalogPage++;renderBooksCatalog();">التالي</button>
  ` : '';
}

/* =================== PDF-FIRST EXACT-MATCH BOOK ENGINE + HD COVERS + OFFLINE CACHE =================== */
const PDF_IDB_NAME = 'manarah_pdf_books_db';
const PDF_IDB_STORE = 'pdfs';

function openPdfCacheDb() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no_idb'));
    const req = indexedDB.open(PDF_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(PDF_IDB_STORE)) req.result.createObjectStore(PDF_IDB_STORE);
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function getCachedPdf(key) {
  try {
    const db = await openPdfCacheDb();
    return await new Promise(res => {
      const r = db.transaction(PDF_IDB_STORE, 'readonly').objectStore(PDF_IDB_STORE).get(key);
      r.onsuccess = () => res(r.result || null);
      r.onerror = () => res(null);
    });
  } catch (e) { return null; }
}

async function saveCachedPdf(key, obj) {
  try {
    const db = await openPdfCacheDb();
    await new Promise(res => {
      const r = db.transaction(PDF_IDB_STORE, 'readwrite').objectStore(PDF_IDB_STORE).put(obj, key);
      r.onsuccess = () => res();
      r.onerror = () => res();
    });
    return true;
  } catch (e) { return false; }
}

async function fetchArchivePdfList(identifier) {
  const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`);
  if (!r.ok) return [];
  const meta = await r.json();
  const files = (meta && Array.isArray(meta.files)) ? meta.files : [];
  let pdfs = files.filter(f => f && f.name && /\.pdf$/i.test(f.name) && !/_text\.pdf$/i.test(f.name));
  const realPdfs = pdfs.filter(f => Number(f.size || 0) >= 120000);
  if (realPdfs.length) pdfs = realPdfs;
  const hasVolNums = pdfs.length > 1 && pdfs.every(f => /\d+/.test(f.name));
  if (hasVolNums) pdfs.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  else pdfs.sort((a, b) => Number(b.size || 0) - Number(a.size || 0));
  return pdfs.map(f => ({
    name: f.name,
    sizeMB: f.size ? (Number(f.size) / 1048576).toFixed(1) : '',
    url: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(f.name).replace(/%2F/g, '/')}`
  }));
}

function titleMatchRatio(candidateTitle, targetTitle) {
  const stop = new Set(['كتاب','شرح','مختصر','في','من','على','عن','الى','ال','و']);
  const tWords = normalizeAr(targetTitle).split(/\s+/).filter(w => w.length >= 2 && !stop.has(w));
  const cNorm = normalizeAr(candidateTitle);
  if (!tWords.length) return 0;
  if (cNorm.includes(normalizeAr(targetTitle))) return 1.0;
  const hits = tWords.filter(w => cNorm.includes(w) || cNorm.includes(w.replace(/^ال/, ''))).length;
  return hits / tWords.length;
}

async function openBookDirectPdf(title, author) {
  const cleanTitle = String(title || '').replace(/\(.*?\)|\[.*?\]/g, '').trim();
  const cacheKey = 'pdf_' + normalizeAr(cleanTitle).slice(0, 60);

  document.getElementById('modalTitle').textContent = '📄 ' + cleanTitle;
  document.getElementById('modalToolbar').style.display = 'none';
  const body = document.getElementById('modalBody');
  body.innerHTML = '<div class="loader">⏳ جاري البحث عن النسخة المطابقة تماماً للكتاب...</div>';
  openModal('readerModal');

  const cached = await getCachedPdf(cacheKey);
  if (cached && cached.bytes) return openPdfReader(cached.url || '', cleanTitle, cached.bytes, cacheKey);

  if (!navigator.onLine) {
    body.innerHTML = '<div class="loader">⚠️ أنت غير متصل بالإنترنت — اتصل بالنت مرة واحدة واحفظ الكتاب PDF ليفتح أوفلاين دائماً.</div>';
    return;
  }

  try {
    const E = encodeURIComponent;
    const one = v => (Array.isArray(v) ? v[0] : v) || '';
    const esc = x => String(x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const freePdf = ' AND mediatype:texts AND format:("Text PDF" OR "Additional Text PDF" OR "Image Container PDF") AND NOT access-restricted-item:true';

    const queries = [`title:("${cleanTitle}")${freePdf}`, `title:(${smartQuery(cleanTitle)})${freePdf}`];
    let candidates = [];
    for (const qStr of queries) {
      const res = await fetch(`https://archive.org/advancedsearch.php?q=${E(qStr)}&fl[]=identifier,title,creator&rows=12&output=json`);
      if (!res.ok) continue;
      const d = await res.json();
      for (const doc of ((d && d.response && d.response.docs) || [])) {
        const dt = one(doc.title);
        const ratio = titleMatchRatio(dt, cleanTitle);
        if (ratio >= 0.6) candidates.push({ id: doc.identifier, title: dt, by: one(doc.creator), ratio });
      }
      if (candidates.length) break;
    }

    const seen = new Set();
    candidates = candidates.filter(c => !seen.has(c.id) && seen.add(c.id)).sort((a, b) => b.ratio - a.ratio);

    if (!candidates.length) {
      body.innerHTML = `<div class="fed-box" style="text-align:center;">
        <p class="meta" style="margin-bottom:10px;">لم تُعثر على نسخة PDF مطابقة تماماً لعنوان «${esc(cleanTitle)}» — يمكنك اختيار أقرب نسخة:</p>
        <button type="button" class="btn btn-sm btn-gold" onclick="closeModal('readerModal');switchTab('books');quickSearchBook('${escapeJs(cleanTitle)}')">🔍 عرض جميع النسخ المتاحة</button>
      </div>`;
      return;
    }

    if (candidates[0].ratio >= 0.85) {
      const pdfs = await fetchArchivePdfList(candidates[0].id);
      if (pdfs.length) return openPdfReader(pdfs[0].url, candidates[0].title || cleanTitle, null, cacheKey, pdfs, candidates[0].id);
    }

    body.innerHTML = `
      <div class="fed-box" style="margin-bottom:10px;"><strong style="color:var(--gold);">📚 اختر الطبعة التي تريد قراءتها من «${esc(cleanTitle)}»:</strong></div>
      <div class="lib-cards-grid">
        ${candidates.slice(0, 8).map(c => `
          <div class="lib-card-rich" onclick="openArchiveReader('${escapeJs(c.id)}', '${escapeJs(c.title)}')">
            <img class="lib-cover" src="https://archive.org/services/img/${encodeURIComponent(c.id)}" loading="lazy" alt="" onerror="this.outerHTML='<div class=lib-cover-fallback>📖</div>'" />
            <div class="lib-card-info">
              <div class="lib-card-title">${esc(c.title)}</div>
              ${c.by ? `<div class="lib-card-sub">✍️ ${esc(c.by)}</div>` : ''}
              <span class="badge" style="align-self:flex-start;margin-top:4px;">📄 افتح PDF</span>
            </div>
          </div>
        `).join('')}
      </div>`;
  } catch (e) {
    body.innerHTML = '<div class="loader">⚠️ تعذّر الاتصال بأرشيف الكتب الآن — تأكد من الإنترنت وأعد المحاولة.</div>';
  }
}

function searchBookFromCatalog(title) { openBookDirectPdf(title, ''); }

function quickSearchBook(q) {
  const inp = document.getElementById('bookSearchInput');
  if (inp) inp.value = q;
  window.__bp = 1;
  searchArchiveBooks();
}

async function searchArchiveBooks() {
  const q = (document.getElementById('bookSearchInput') && document.getElementById('bookSearchInput').value.trim()) || 'ابن القيم';
  const pg = window.__bp || 1;
  const box = document.getElementById('booksResults');
  if (!box) return;
  box.innerHTML = '<div class="loader">⏳ جاري البحث عن الكتب الكاملة (PDF)...</div>';

  const one = v => (Array.isArray(v) ? v[0] : v) || '';
  const ar = t => /[\u0621-\u064A]/.test(t) && !/[\u067E\u0686\u0698\u06AF\u06A9\u06CC\u06C0]/.test(t);
  const esc = x => String(x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const get = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); });
  const E = encodeURIComponent;
  const pdfFilter = ' AND mediatype:texts AND format:("Text PDF" OR "Additional Text PDF" OR "Image Container PDF") AND NOT access-restricted-item:true';

  const arch = (qExpr, lang) => get(`https://archive.org/advancedsearch.php?q=${E(qExpr + pdfFilter)}${lang ? E(' AND language:(ara OR Arabic)') : ''}&fl[]=identifier,title,creator,language&rows=20&page=${pg}&output=json`)
    .then(d => ((d.response && d.response.docs) || []).map(x => ({
      id: x.identifier, title: one(x.title), by: one(x.creator),
      lang: [].concat(x.language || []).join(' '),
      rel: titleMatchRatio(one(x.title), q)
    })));

  const res = await Promise.allSettled([arch(`title:(${smartQuery(q)})`, true), arch(`(${smartQuery(q)})`, true), arch(`title:(${smartQuery(q)})`, false)]);
  const seen = new Set();
  const items = res.flatMap(r => r.status === 'fulfilled' ? r.value : []).filter(x => {
    const lang = String(x.lang || '').toLowerCase();
    if (!x.title || !ar(x.title + ' ' + x.by) || /per|fas|persian|urd|urdu/.test(lang)) return false;
    if (seen.has(x.id)) return false;
    seen.add(x.id);
    return true;
  }).sort((a, b) => b.rel - a.rel).slice(0, 30);

  if (!items.length) {
    box.innerHTML = res.every(r => r.status === 'rejected')
      ? '<div class="loader">⚠️ تعذر الاتصال بالمكتبة، تأكد من اتصال الإنترنت.</div>'
      : '<div class="loader">لم يتم العثور على كتب PDF مطابقة — جرّب اسم الكتاب مختصراً.</div>';
    return;
  }

  box.innerHTML = items.map(x => `
    <div class="lib-card-rich" onclick="openArchiveReader('${escapeJs(x.id)}', '${escapeJs(x.title)}')">
      <img class="lib-cover" src="https://archive.org/services/img/${encodeURIComponent(x.id)}" loading="lazy" alt="" onerror="this.outerHTML='<div class=lib-cover-fallback>📖</div>'" />
      <div class="lib-card-info">
        <span class="badge" style="align-self:flex-start;">📄 كتاب PDF</span>
        <div class="lib-card-title">${esc(x.title)}</div>
        ${x.by ? `<div class="lib-card-sub">✍️ ${esc(x.by)}</div>` : ''}
        <div style="display:flex;gap:6px;margin-top:4px;">
          <button type="button" class="btn btn-sm btn-gold" onclick="event.stopPropagation();openArchiveReader('${escapeJs(x.id)}', '${escapeJs(x.title)}')">📄 اقرأ الآن</button>
          <button type="button" class="btn btn-sm btn-outline" onclick="event.stopPropagation();saveItem('كتاب PDF', '${escapeJs(x.title)}', '${escapeJs('معرّف الكتاب: ' + x.id + (x.by ? ' — ' + x.by : ''))}')">🔖</button>
        </div>
      </div>
    </div>`).join('') +
    `<div style="grid-column:1/-1;display:flex;gap:8px;justify-content:center;margin:10px 0">${pg > 1 ? '<button class="btn btn-sm btn-outline" onclick="bookPage(-1)">السابق</button>' : ''}<button class="btn btn-sm btn-gold" onclick="bookPage(1)">المزيد من الكتب ⬅️</button></div>`;
}

function bookPage(d) {
  window.__bp = Math.max(1, (window.__bp || 1) + d);
  searchArchiveBooks();
  const el = document.getElementById('booksResults');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function openArchiveReader(identifier, title) {
  try { localStorage.setItem('manarah_last_book', JSON.stringify({ identifier, title })); } catch (e) {}
  const cacheKey = 'pdf_id_' + identifier;
  document.getElementById('modalTitle').textContent = '📄 ' + title;
  document.getElementById('modalToolbar').style.display = 'none';
  const body = document.getElementById('modalBody');
  body.innerHTML = '<div class="loader">⏳ جاري فتح ملف الـ PDF مباشرة داخل «منارة»...</div>';
  openModal('readerModal');

  const cached = await getCachedPdf(cacheKey);
  if (cached && cached.bytes) return openPdfReader(cached.url || '', title, cached.bytes, cacheKey, null, identifier);

  try {
    const pdfs = await fetchArchivePdfList(identifier);
    if (pdfs.length) return openPdfReader(pdfs[0].url, title, null, cacheKey, pdfs, identifier);
  } catch (e) {}

  body.innerHTML = `<iframe src="https://archive.org/embed/${encodeURIComponent(identifier)}" style="width:100%;height:72vh;border:none;border-radius:10px;background:#fff;" allowfullscreen></iframe>`;
}

async function summarizeBookAI(title, author) {
  const allBooks = (typeof BOOKS_CATALOG_DB !== 'undefined') ? BOOKS_CATALOG_DB : [];
  const normT = normalizeAr(title);
  const found = allBooks.find(b => normalizeAr(b.t) === normT || normalizeAr(b.t).includes(normT) || normT.includes(normalizeAr(b.t)));
  const cleanTitle = title.replace(/\(.*?\)/g, '').trim();
  const displayAuthor = (found && found.a) ? found.a : (author || 'غير محدد');
  const displayCat = (found && found.c) ? found.c : 'التراث الإسلامي';
  const displayDesc = (found && found.d)
    ? found.d
    : 'كتاب مرجعي متوفر للقراءة المباشرة داخل قارئ تطبيق منارة المدمج.';

  const related = allBooks.filter(b => b.t !== (found ? found.t : title) && (
    (found && b.c === found.c) || (displayAuthor.length > 4 && normalizeAr(b.a).includes(normalizeAr(displayAuthor).split(' ')[0]))
  )).slice(0, 6);

  document.getElementById('modalTitle').textContent = '📚 بطاقة الكتاب: ' + title;
  document.getElementById('modalToolbar').style.display = 'none';
  document.getElementById('modalBody').innerHTML = `
    <div class="fed-box" style="margin-bottom:14px;">
      <span class="badge">${displayCat}</span>
      <h3 style="margin:8px 0 4px;font-size:1.12rem;">${title}</h3>
      <div class="meta" style="font-weight:700;margin-bottom:8px;">✍️ المؤلف: ${displayAuthor}</div>
      <p style="font-size:0.95rem;line-height:1.8;"><strong>نبذة وقيمة الكتاب العلمية:</strong> ${displayDesc}</p>
      <div class="card-actions" style="margin-top:12px;">
        <button class="btn btn-sm btn-gold" onclick="openBookDirectPdf('${escapeJs(cleanTitle)}', '${escapeJs(displayAuthor)}')">📄 اقرأ الكتاب PDF الآن</button>
        <button class="btn btn-sm" onclick="openWikisourceBookReader('${escapeJs(cleanTitle)}')">📑 قراءة نصية فورية</button>
        <button class="btn btn-sm btn-outline" onclick="saveItem('كتاب مرجعي', '${escapeJs(title)}', '${escapeJs('المؤلف: ' + displayAuthor + '\\nالقسم: ' + displayCat + '\\n' + displayDesc)}')">🔖 حفظ في المحفوظات</button>
        <button class="btn btn-sm btn-outline" onclick="closeModal('readerModal');openCardWithText('${escapeJs('📚 ' + title + '\\n✍️ ' + displayAuthor + '\\n' + displayDesc)}', 'مكتبة تطبيق منارة')">🎨 بطاقة للكتاب</button>
      </div>
    </div>
    <div id="bookLiveWikiInfo" style="margin-bottom:12px;"></div>
    ${related.length ? `
      <h4 style="margin-bottom:8px;font-size:0.95rem;color:var(--gold);">📖 كتب مرجعية مرتبطة في نفس التخصص:</h4>
      <div class="grid">
        ${related.map(r => `
          <div class="item-card" style="padding:11px;">
            <div>
              <h3 style="font-size:0.9rem;">${r.t}</h3>
              <div class="meta" style="font-size:0.78rem;">✍️ ${r.a}</div>
            </div>
            <div class="card-actions">
              <button class="btn btn-sm btn-outline" onclick="summarizeBookAI('${escapeJs(r.t)}', '${escapeJs(r.a)}')">📋 عرض</button>
            </div>
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;
  openModal('readerModal');

  // Fetch extra scholarly overview natively inside the modal (Arabic Wikipedia CORS API — stays 100% inside Manarah!)
  if (navigator.onLine) {
    fetchInAppWikiSummary(cleanTitle).then(info => {
      const el = document.getElementById('bookLiveWikiInfo');
      if (el && info && info.extract) {
        el.innerHTML = `<details class="acc-box" open><summary>📑 نبذة موسوعية إضافية عن الكتاب</summary><div class="acc-body" style="line-height:1.9;">${info.extract}</div></details>`;
      }
    }).catch(() => {});
  }
}

/* =================== IN-APP KNOWLEDGE & LIVE HADITH CACHES (ZERO REDIRECTS) =================== */
let cachedSahihayn = null;
let loadingSahihaynPromise = null;

async function getSahihaynCache() {
  if (cachedSahihayn) return cachedSahihayn;
  if (loadingSahihaynPromise) return loadingSahihaynPromise;
  loadingSahihaynPromise = (async () => {
    const combined = [];
    const books = [
      { ed: 'ara-bukhari', name: 'صحيح البخاري' },
      { ed: 'ara-muslim', name: 'صحيح مسلم' }
    ];
    const resList = await Promise.allSettled(books.map(async b => {
      const r = await fetch(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${b.ed}.min.json`);
      if (!r.ok) throw 0;
      const d = await r.json();
      return (d.hadiths || []).filter(h => h.text && h.text.trim().length > 8).map(h => ({
        book: b.name,
        num: h.hadithnumber,
        text: h.text,
        norm: normalizeAr(h.text)
      }));
    }));
    resList.forEach(x => { if (x.status === 'fulfilled') combined.push(...x.value); });
    if (combined.length) cachedSahihayn = combined;
    loadingSahihaynPromise = null;
    return cachedSahihayn || [];
  })();
  return loadingSahihaynPromise;
}

async function fetchInAppWikiSummary(query) {
  const sRes = await fetch(`https://ar.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=2&format=json&origin=*`);
  if (!sRes.ok) return null;
  const sData = await sRes.json();
  const hit = sData && sData.query && sData.query.search && sData.query.search[0];
  if (!hit) return null;
  const eRes = await fetch(`https://ar.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(hit.title)}&format=json&origin=*`);
  if (!eRes.ok) return null;
  const eData = await eRes.json();
  const pages = eData && eData.query && eData.query.pages ? Object.values(eData.query.pages) : [];
  const page = pages[0];
  if (!page || !page.extract || page.extract.length < 40) return null;
  return { title: page.title, extract: page.extract };
}

async function fetchInAppWikiFullArticle(query) {
  // Fetch FULL UNCUT Arabic article (no exchars truncation!)
  const sRes = await fetch(`https://ar.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=1&format=json&origin=*`);
  if (!sRes.ok) return null;
  const sData = await sRes.json();
  const hit = sData && sData.query && sData.query.search && sData.query.search[0];
  if (!hit) return null;
  const eRes = await fetch(`https://ar.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=${encodeURIComponent(hit.title)}&format=json&origin=*`);
  if (!eRes.ok) return null;
  const eData = await eRes.json();
  const pages = eData && eData.query && eData.query.pages ? Object.values(eData.query.pages) : [];
  const page = pages[0];
  if (!page || !page.extract || page.extract.length < 60) return null;
  return { title: page.title, extract: page.extract };
}

async function fetchWikisourceText(query) {
  // Fetch full heritage book / prophet story text natively from Arabic Wikisource (CORS open!)
  const sRes = await fetch(`https://ar.wikisource.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&format=json&origin=*`);
  if (!sRes.ok) return null;
  const sData = await sRes.json();
  const hits = (sData && sData.query && sData.query.search) ? sData.query.search : [];
  if (!hits.length) return null;
  const eRes = await fetch(`https://ar.wikisource.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=${encodeURIComponent(hits[0].title)}&format=json&origin=*`);
  if (!eRes.ok) return null;
  const eData = await eRes.json();
  const pages = eData && eData.query && eData.query.pages ? Object.values(eData.query.pages) : [];
  const page = pages[0];
  if (!page || !page.extract || page.extract.length < 60) return null;
  return { title: page.title, extract: page.extract };
}

async function openWikisourceBookReader(title) {
  const clean = String(title || '').trim();
  document.getElementById('modalTitle').textContent = '📖 ' + clean;
  document.getElementById('modalToolbar').style.display = 'flex';
  const body = document.getElementById('modalBody');
  body.innerHTML = '<div class="loader">⏳ جاري البحث في الفصول الكاملة للكتاب...</div>';
  openModal('readerModal');
  try {
    const d = await wsApiJson({ action: 'query', list: 'search', srsearch: clean, srlimit: '10' });
    const hits = ((d && d.query && d.query.search) || []).map(x => x.title);
    if (hits.length) {
      activeClassicalChapters = hits;
      return openClassicalChapterReader(0, hits);
    }
    return openBookDirectPdf(clean, '');
  } catch (e) {
    return openBookDirectPdf(clean, '');
  }
}

/* =================== 3. COMPREHENSIVE 100% IN-APP RESEARCHER (ZERO EXTERNAL REDIRECTS) =================== */
const AR_STOPWORDS = new Set(['ما','هو','هي','هل','في','من','عن','على','الي','إلى','ان','أن','او','أو','و','مع','لا','لم','لن','كان','يكون','كيف','متى','اين','لماذا','ايه','إيه','ازاي','امتى','اللي','الذي','التي','ده','دي','عشان','علشان','يا','لو','بس','لي','له','لها','عنها','عنه','فيه','فيها','بين','كل','بعض','عند','حكم','ماحكم']);

function extractSmartTokens(rawQuery) {
  const expanded = expandColloquialWords(rawQuery);
  const tokens = new Set();
  expanded.forEach(w => {
    const clean = normalizeAr(w).replace(/[^\u0600-\u06FFa-z0-9]/gi, '');
    if (clean.length < 2 || AR_STOPWORDS.has(clean)) return;
    tokens.add(clean);
    if (clean.length > 4 && clean.startsWith('ال')) tokens.add(clean.slice(2));
    if (clean.length > 5 && /^(وال|بال|كال|فال|لل)/.test(clean)) tokens.add(clean.slice(3));
    if (clean.length > 4 && /^[وبفلك]/.test(clean)) tokens.add(clean.slice(1));
  });
  return Array.from(tokens);
}

function scoreTextMatch(haystack, titleText, tokens, rawQuery) {
  const h = normalizeAr(haystack);
  const t = normalizeAr(titleText);
  let score = 0;
  if (rawQuery) {
    const qNorm = normalizeAr(rawQuery).trim();
    if (qNorm.length >= 4) {
      if (t.includes(qNorm)) score += 12;
      else if (h.includes(qNorm)) score += 6;
    }
  }
  let titleHits = 0;
  tokens.forEach(tok => {
    if (t.includes(tok)) { score += 4; titleHits++; }
    else if (h.includes(tok)) score += 1.5;
  });
  if (tokens.length > 1 && titleHits >= Math.min(2, tokens.length)) score += 5;
  return score;
}

function selectAiMode(btn) {
  document.querySelectorAll('#aiModeChips .chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  currentAiMode = btn.dataset.mode;
}
function fillAndAsk(q) {
  document.getElementById('aiInput').value = q;
  askAI();
}

function fiqhCoverage(text, raw) {
  const skip = new Set(['ما','هو','هي','هل','حكم','يجوز','ينفع','ايه','إيه','عن','في','من','على','علي','اذا','إذا','لو','انا','أنا','وانا','وأنا','كيف','الحكم','ممكن','عادي']);
  const rawWords = raw.split(/\s+/).map(w => normalizeAr(w).replace(/[^\u0600-\u06FF]/g, '')).filter(w => w.length > 1 && !skip.has(w)).map(w => w.replace(/^(وال|بال|لل|ال)/, ''));
  const h = normalizeAr(text);
  if (!rawWords.length) return 0;
  let matched = 0;
  for (const w of rawWords) {
    if (h.includes(w)) { matched++; continue; }
    // Also check colloquial synonyms of this word!
    const synStr = (typeof COLLOQUIAL_SYNONYMS !== 'undefined') ? (COLLOQUIAL_SYNONYMS[w] || COLLOQUIAL_SYNONYMS[normalizeAr(w)]) : '';
    if (synStr) {
      const synTokens = normalizeAr(synStr).split(/\s+/).filter(s => s.length > 1);
      if (synTokens.some(s => h.includes(s))) matched++;
    }
  }
  return matched / rawWords.length;
}

/* =================== WHITE-LABELED LIVE MULTI-SITE SEARCH ENGINE (RESULTS UNDER MANARAH) =================== */
const MANARAH_CLEAN_BRAND_RE = /(إسلام ويب|اسلام ويب|الإسلام سؤال وجواب|الاسلام سؤال وجواب|موقع ابن باز|ابن باز الرسمي|الدرر السنية|المكتبة الشاملة|طريق الإسلام|شبكة الألوكة|الألوكة|دار الإفتاء|دار الإسلام|مؤسسة هنداوي|نور بوك|ويكيبيديا|islamweb\.net|islamqa\.info|binbaz\.org\.sa|dorar\.net|shamela\.ws|islamway\.net|alukah\.net|islamhouse\.com|waqfeya\.net|hindawi\.org|noor-book\.com)/gi;

function manarahSanitizeBrand(txt) {
  return String(txt || '')
    .replace(MANARAH_CLEAN_BRAND_RE, 'موسوعة منارة')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function manarahLiveFetchText(url, timeoutMs = 9500) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'ar-EG,ar;q=0.9,en;q=0.5'
  };
  const tryWebFetch = async (targetUrl, ms) => {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(targetUrl, { signal: ctrl.signal });
      clearTimeout(id);
      if (!r.ok) throw new Error('http_' + r.status);
      const t = await r.text();
      if (!t || t.length < 100 || /Just a moment\.\.\.|cf-browser-verification/i.test(t)) throw new Error('cf_block');
      return t;
    } catch (e) {
      clearTimeout(id);
      throw e;
    }
  };

  const H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
  if (H) {
    try {
      const req = H.request({ url, method: 'GET', headers, connectTimeout: timeoutMs, readTimeout: timeoutMs });
      const timer = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), timeoutMs + 1000));
      const r = await Promise.race([req, timer]);
      const dataStr = r && (typeof r.data === 'string' ? r.data : JSON.stringify(r.data || ''));
      if (r && r.status < 400 && dataStr && dataStr.length > 100 && !/Just a moment\.\.\.|cf-browser-verification/i.test(dataStr)) {
        return dataStr;
      }
    } catch (e) {}
  }

  try { return await tryWebFetch(url, Math.min(timeoutMs, 7000)); } catch (e) {}

  const proxies = [
    `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`
  ];
  for (const px of proxies) {
    try { return await tryWebFetch(px, Math.min(timeoutMs, 8500)); } catch (e) {}
  }
  throw new Error('all_fetch_failed');
}

function parseSearchLinksFromHtml(html, baseUrl, label, linkFilterRe) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = [];
  const seen = new Set();
  const anchors = doc.querySelectorAll('a[href]');
  for (const a of anchors) {
    const rawHref = a.getAttribute('href') || '';
    let u;
    try { u = new URL(rawHref, baseUrl); } catch (e) { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    // Unwrap DuckDuckGo redirect links if present
    if (u.hostname.includes('duckduckgo.com') && u.searchParams.get('uddg')) {
      try { u = new URL(u.searchParams.get('uddg')); } catch (e) { continue; }
    }
    if (linkFilterRe && !linkFilterRe.test(u.href)) continue;
    const title = manarahSanitizeBrand(a.textContent || '');
    if (title.length < 14 || title.length > 220) continue;
    if (/^(تسجيل|دخول|الرئيسية|اتصل|مشاركة|المزيد|التالي|السابق|بحث)/.test(title)) continue;
    const key = u.href.split('#')[0];
    if (seen.has(key)) continue;
    seen.add(key);

    // Grab nearby snippet if available
    let snippet = '';
    const parent = a.closest('article, .result, .card, .item, li, div');
    if (parent) {
      const pEl = parent.querySelector('p, .result__snippet, .summary, .desc, .excerpt');
      if (pEl && pEl !== a) snippet = manarahSanitizeBrand(pEl.textContent || '').slice(0, 220);
    }
    out.push({ title, snippet, url: key, tag: label });
    if (out.length >= 6) break;
  }
  return out;
}

async function searchLiveIslamicSourcesAsManarah(query, mode) {
  const E = encodeURIComponent;
  const qClean = query.trim();
  const jobs = [];

  if (mode === 'تفسير قرآن') {
    jobs.push(
      manarahLiveFetchText(`https://dorar.net/tafseer/search?q=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://dorar.net', 'تفسير موثّق — منارة', /dorar\.net\/tafseer\/\d+/i)),
      manarahLiveFetchText(`https://html.duckduckgo.com/html/?q=${E('تفسير ' + qClean + ' (site:dorar.net/tafseer OR site:islamweb.net OR site:islamqa.info)')}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://html.duckduckgo.com', 'تفسير قرآني — منارة', /(dorar\.net|islamweb\.net|islamqa\.info)/i))
    );
  } else if (mode === 'حديث وتخريج') {
    jobs.push(
      manarahLiveFetchText(`https://dorar.net/hadith/search?q=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://dorar.net', 'تخريج حديثي — منارة', /dorar\.net\/hadith/i)),
      manarahLiveFetchText(`https://html.duckduckgo.com/html/?q=${E('حديث ' + qClean + ' (site:dorar.net/hadith OR site:islamqa.info OR site:binbaz.org.sa)')}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://html.duckduckgo.com', 'تخريج وشرح — منارة', /(dorar\.net|islamqa\.info|binbaz\.org\.sa)/i))
    );
  } else if (mode === 'عقيدة') {
    jobs.push(
      manarahLiveFetchText(`https://dorar.net/aqeeda/search?q=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://dorar.net', 'مسألة عقدية — منارة', /dorar\.net\/aqeeda\/\d+/i)),
      manarahLiveFetchText(`https://islamqa.info/ar/search?q=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://islamqa.info', 'عقيدة وفتوى — منارة', /islamqa\.info\/ar\/answers\/\d+/i)),
      manarahLiveFetchText(`https://html.duckduckgo.com/html/?q=${E('عقيدة ' + qClean + ' (site:dorar.net/aqeeda OR site:binbaz.org.sa OR site:islamqa.info)')}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://html.duckduckgo.com', 'عقيدة — منارة', /(dorar\.net|binbaz\.org\.sa|islamqa\.info)/i))
    );
  } else if (mode === 'تاريخ وسير') {
    jobs.push(
      manarahLiveFetchText(`https://dorar.net/history/search?q=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://dorar.net', 'تاريخ وسير — منارة', /dorar\.net\/history\/\d+/i)),
      manarahLiveFetchText(`https://html.duckduckgo.com/html/?q=${E('سيرة ' + qClean + ' (site:dorar.net/history OR site:islamway.net OR site:islamweb.net)')}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://html.duckduckgo.com', 'سيرة وتاريخ — منارة', /(dorar\.net|islamway\.net|islamweb\.net)/i))
    );
  } else if (mode === 'بحث كتب') {
    jobs.push(
      manarahLiveFetchText(`https://shamela.ws/search?q=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://shamela.ws', 'كتاب تراثي — منارة', /shamela\.ws\/book\/\d+/i)),
      manarahLiveFetchText(`https://ar.islamway.net/search?query=${E(qClean)}&type=book`)
        .then(h => parseSearchLinksFromHtml(h, 'https://ar.islamway.net', 'كتاب إسلامي — منارة', /islamway\.net\/book\/\d+/i))
    );
  } else {
    // شامل أو فقه وفتوى
    jobs.push(
      manarahLiveFetchText(`https://islamqa.info/ar/search?q=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://islamqa.info', 'فتوى موثّقة — منارة', /islamqa\.info\/ar\/answers\/\d+/i)),
      manarahLiveFetchText(`https://binbaz.org.sa/search?q=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://binbaz.org.sa', 'فتوى علمية — منارة', /binbaz\.org\.sa\/(fatwas|audios|articles)\/\d+/i)),
      manarahLiveFetchText(`https://dorar.net/feqhia/search?q=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://dorar.net', 'مسألة فقهية — منارة', /dorar\.net\/feqhia\/\d+/i)),
      manarahLiveFetchText(`https://ar.islamway.net/search?query=${E(qClean)}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://ar.islamway.net', 'إجابة ومقال — منارة', /islamway\.net\/(fatwa|article)\/\d+/i)),
      manarahLiveFetchText(`https://html.duckduckgo.com/html/?q=${E(qClean + ' (site:islamqa.info OR site:binbaz.org.sa OR site:islamweb.net OR site:dorar.net)')}`)
        .then(h => parseSearchLinksFromHtml(h, 'https://html.duckduckgo.com', 'نتيجة بحث موثّقة — منارة', /(islamqa\.info|binbaz\.org\.sa|islamweb\.net|dorar\.net)/i))
    );
  }

  const settled = await Promise.allSettled(jobs);
  const combined = [];
  const seenTitle = new Set();
  const qTokens = extractSmartTokens(qClean);
  for (const res of settled) {
    if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue;
    for (const item of res.value) {
      const k = normalizeAr(item.title).slice(0, 42);
      if (seenTitle.has(k)) continue;
      seenTitle.add(k);
      item._rel = scoreTextMatch(`${item.title} ${item.snippet}`, item.title, qTokens, qClean);
      combined.push(item);
    }
  }
  return combined.sort((a, b) => b._rel - a._rel).slice(0, 12);
}

window.openManarahLiveAnswer = async function(encodedUrl, encodedTitle) {
  const url = decodeURIComponent(encodedUrl);
  const title = decodeURIComponent(encodedTitle);
  document.getElementById('modalTitle').textContent = '✨ ' + title;
  document.getElementById('modalToolbar').style.display = 'flex';
  const body = document.getElementById('modalBody');
  body.innerHTML = '<div class="loader">⏳ جاري تجهيز الإجابة الكاملة داخل «منارة»...</div>';
  openModal('readerModal');
  try {
    const html = await manarahLiveFetchText(url, 11000);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script,style,nav,header,footer,aside,form,iframe,noscript,svg,button,select,input,img,video,audio,.breadcrumb,.breadcrumbs,.share,.social,.related,.comments,.sidebar,.ads,.ad').forEach(e => e.remove());

    // Pick richest Arabic content container
    const selectors = [
      '.single_fatwa__answer', '.single_fatwa', '.fatwa-answer', '.article-content',
      '.entry-content', '.mainitem', '#mainitem', '.content-body', 'article', 'main', '#content', '.content'
    ];
    let root = null;
    for (const sel of selectors) {
      const cand = doc.querySelector(sel);
      if (cand && (cand.textContent || '').trim().length > 140) { root = cand; break; }
    }
    if (!root) root = doc.body;

    const blocks = [];
    const seenP = new Set();
    root.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,div').forEach(el => {
      // Skip wrapper divs that contain child paragraphs
      if (el.tagName === 'DIV' && el.querySelector('p,div,h1,h2,h3,li')) return;
      const txt = manarahSanitizeBrand(el.textContent || '');
      if (txt.length < 18 || seenP.has(txt)) return;
      if (/^(شارك|طباعة|تحميل|اقرأ أيضاً|مواضيع ذات صلة|التعليقات|حقوق النشر|جميع الحقوق)/.test(txt)) return;
      seenP.add(txt);
      if (/^H[1-4]$/.test(el.tagName)) blocks.push(`<h4 class="chapter-title">${txt}</h4>`);
      else blocks.push(`<p class="story-para" style="font-size:${readerFontSize}px;">${txt}</p>`);
    });

    if (!blocks.length) {
      const fallbackTxt = manarahSanitizeBrand(root.textContent || '');
      if (fallbackTxt.length < 40) throw new Error('empty');
      blocks.push(`<p class="story-para" style="font-size:${readerFontSize}px;">${fallbackTxt.slice(0, 12000)}</p>`);
    }

    const plainAll = blocks.map(b => b.replace(/<[^>]+>/g, '')).join('\n\n');
    body.innerHTML =
      `<div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <span class="badge">✨ إجابة كاملة — موسوعة منارة</span>
        <button type="button" class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(title + '\\n\\n' + plainAll.slice(0, 6000))}')">📋 نسخ الإجابة</button>
      </div>` +
      blocks.slice(0, 120).join('');

    document.getElementById('modalSaveBtn').onclick = () => saveItem('فتوى وإجابة', title, plainAll.slice(0, 12000));
  } catch (e) {
    body.innerHTML = '<div class="loader">⚠️ تعذّر تحميل نص هذه الإجابة حالياً — جرّب نتيجة أخرى من القائمة أو تأكد من اتصال الإنترنت.</div>';
  }
};

async function askAI() {
  const raw = document.getElementById('aiInput').value.trim();
  if (!raw) return;
  const box = document.getElementById('aiResponseBox');
  const content = document.getElementById('aiResponseContent');
  box.style.display = 'block';
  setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);

  const tokens = extractSmartTokens(raw);
  const mode = currentAiMode || 'شامل';

  // 1. Offline Fiqh Encyclopedia (135+ rulings) + User JSON DB
  const fatwaPool = (typeof LOCAL_FATWA_ENC_DB !== 'undefined') ? LOCAL_FATWA_ENC_DB : [];
  let userJsonDb = [];
  try { userJsonDb = JSON.parse(localStorage.getItem('manaraDB') || '[]'); } catch (e) {}

  const fatwaHits = fatwaPool.map((item, idx) => ({
    item, idx,
    score: scoreTextMatch(`${item.cat} ${item.keywords} ${item.summary} ${item.evidence} ${item.details}`, `${item.title} ${item.keywords}`, tokens, raw),
    cov: fiqhCoverage(`${item.title} ${item.keywords} ${item.summary} ${item.details}`, raw)
  })).filter(x => x.score > 0 && x.cov >= 0.35).sort((a, b) => b.cov - a.cov || b.score - a.score).slice(0, 4);

  const userHits = userJsonDb.map(r => ({
    r,
    score: scoreTextMatch(`${r['باب'] || ''} ${r['جواب'] || ''}`, r['سؤال'] || '', tokens)
  })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);

  // 2. Curated 266+ Books Catalog
  const booksPool = (typeof BOOKS_CATALOG_DB !== 'undefined') ? BOOKS_CATALOG_DB : [];
  const bookHits = booksPool.map(b => ({
    b,
    score: scoreTextMatch(`${b.a} ${b.c} ${b.d}`, b.t, tokens, raw)
  })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 6);

  // 3. Complete Stories (70+) & Practical Guides
  const storiesPool = (typeof STORIES_DB !== 'undefined') ? STORIES_DB : [];
  const storyHits = storiesPool.map(s => ({
    s,
    score: scoreTextMatch(`${s.sub} ${s.chapters.map(c => c.h + ' ' + c.p).join(' ')}`, s.title, tokens)
  })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);

  const guidesPool = (typeof PRACTICAL_GUIDES_DB !== 'undefined') ? PRACTICAL_GUIDES_DB : [];
  const guideHits = guidesPool.map(g => ({
    g,
    score: scoreTextMatch(g.steps.join(' '), g.title, tokens)
  })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 2);

  // Build crisp, MODE-PRIORITIZED 100% In-App structured results
  let htmlOut = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
    <span class="badge">🎯 الباحث الشامل — منارة (${mode})</span>
    <span class="meta">النتائج المرتبطة ببحثك أولاً</span>
  </div>`;

  // Detect if user is asking for Tafsir of a specific Surah (e.g. "تفسير الفاتحة", "سورة البقرة")
  let matchedSurahIdx = -1;
  if (typeof SURAHS !== 'undefined') {
    const qNorm = normalizeAr(raw);
    for (let i = 0; i < SURAHS.length; i++) {
      const sNorm = normalizeAr(SURAHS[i]);
      if (sNorm.length >= 3 && (qNorm.includes(sNorm) || qNorm.includes(sNorm.replace(/^ال/, '')))) {
        matchedSurahIdx = i + 1;
        break;
      }
    }
  }

  // Prepare individual section HTML blocks so we can put the MOST RELEVANT section FIRST!
  const secSurahTafsir = (matchedSurahIdx > 0)
    ? `<div id="liveSurahTafsirDirect" style="margin-bottom:12px;">
         <div class="fatwa-hit" style="border-right-color:#1E7E4A;">
           <span class="badge">📖 تفسير القرآن الكريم — سورة ${SURAHS[matchedSurahIdx - 1]}</span>
           <h3 style="margin:6px 0;font-size:1.02rem;">تفسير سورة ${SURAHS[matchedSurahIdx - 1]} (الميسر، الجلالين، ابن كثير، السعدي، الطبري، القرطبي)</h3>
           <p class="meta">اضغط الزر بالأسفل لفتح السورة كاملة مع جميع التفاسير المعتمدة لكل آية داخل «منارة».</p>
           <div class="card-actions" style="margin-top:8px;">
             <button type="button" class="btn btn-sm btn-gold" onclick="openSurah(${matchedSurahIdx}, '${escapeJs(SURAHS[matchedSurahIdx - 1])}');switchTab('quran');">📖 افتح سورة ${SURAHS[matchedSurahIdx - 1]} وتفسيرها الآن</button>
           </div>
         </div>
       </div>`
    : '';

  let secFatwa = '';
  if (fatwaHits.length || userHits.length) {
    // When user explicitly chose "تفسير قرآن" or "حديث وتخريج" or "تاريخ وسير" or "بحث كتب", only show fatwas if they have high relevance (>=0.55)
    const strictFatwas = (mode === 'شامل' || mode === 'فقه وفتوى' || mode === 'عقيدة')
      ? (mode === 'عقيدة' ? fatwaHits.filter(x => x.item.cat.includes('العقيدة') || x.cov >= 0.6) : fatwaHits)
      : (mode === 'حديث وتخريج' ? fatwaHits.filter(x => x.item.cat.includes('الحديث')) : []);
    if (strictFatwas.length || userHits.length) {
      secFatwa += `<h3 class="section-title" style="font-size:1.02rem;margin-top:6px;">⚖️ إجابات ومسائل فقهية فورية (موسوعة منارة):</h3>`;
      secFatwa += strictFatwas.map(({ item, idx }) => `
        <div class="fatwa-hit">
          <span class="badge">${item.cat} • موسوعة منارة</span>
          <h3 style="margin:6px 0;font-size:1rem;">${item.title}</h3>
          <p style="font-size:0.93rem;"><strong>الخلاصة:</strong> ${item.summary}</p>
          <p style="margin-top:6px;font-size:0.92rem;"><strong>الدليل:</strong> ${item.evidence}</p>
          <p class="meta" style="margin-top:6px;"><strong>التفصيل الفقهي:</strong> ${item.details}</p>
          <div class="card-actions" style="margin-top:8px;">
            <button class="btn btn-sm btn-gold" onclick="openFatwaDetailModal(${idx})">📖 عرض كامل</button>
            <button class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(item.title + '\\n' + item.summary + '\\nالدليل: ' + item.evidence)}')">📋 نسخ</button>
            <button class="btn btn-sm btn-outline" onclick="saveItem('مسألة فقهية', '${escapeJs(item.title)}', '${escapeJs(item.summary + '\\n\\nالدليل: ' + item.evidence)}')">🔖 حفظ</button>
          </div>
        </div>
      `).join('');
      secFatwa += userHits.map(({ r }) => `
        <div class="fatwa-hit">
          <span class="badge">${r['باب'] || 'موسوعة منارة'}</span>
          <h3 style="margin:6px 0;font-size:0.98rem;">${r['سؤال']}</h3>
          <p style="font-size:0.92rem;white-space:pre-line;">${r['جواب']}</p>
        </div>
      `).join('');
    }
  }

  const secLiveWeb = `<div id="liveWebFatwaHits" style="margin-top:10px;"></div>`;
  const secQuran = `<div id="liveQuranSearchHits" style="margin-top:10px;"></div>`;
  const secHadith = `<div id="liveHadithSearchHits" style="margin-top:10px;"></div>`;
  const secWiki = `<div id="liveWikiSearchHits" style="margin-top:10px;"></div>`;

  let secGuides = '';
  if (guideHits.length) {
    secGuides = `<h3 class="section-title" style="font-size:1.02rem;margin-top:12px;">📘 أدلة عملية خطوة بخطوة:</h3>` +
      guideHits.map(({ g }) => `
        <details class="acc-box" open style="margin-bottom:10px;">
          <summary>${g.title}</summary>
          <div class="acc-body" style="display:flex;flex-direction:column;gap:5px;">
            ${g.steps.map(st => `<div>${st}</div>`).join('')}
          </div>
        </details>
      `).join('');
  }

  let secBooks = '';
  if (bookHits.length) {
    secBooks = `<h3 class="section-title" style="font-size:1.02rem;margin-top:12px;">📚 أمهات الكتب المرتبطة (تُقرأ داخل منارة):</h3>
      <div class="grid" style="margin-bottom:12px;">
        ${bookHits.map(({ b }) => `
          <div class="item-card" style="padding:12px;">
            <div>
              <span class="badge">${b.c}</span>
              <h3 style="font-size:0.93rem;margin-top:4px;">${b.t}</h3>
              <div class="meta" style="font-weight:700;">✍️ ${b.a}</div>
              <p class="meta" style="margin-top:3px;">${b.d}</p>
            </div>
            <div class="card-actions">
              <button class="btn btn-sm" onclick="switchTab('books');searchBookFromCatalog('${escapeJs(b.t)}')">📖 قراءة داخل التطبيق</button>
              <button class="btn btn-sm btn-gold" onclick="summarizeBookAI('${escapeJs(b.t)}', '${escapeJs(b.a)}')">📋 بطاقة</button>
            </div>
          </div>
        `).join('')}
      </div>`;
  }

  let secStories = '';
  if (storyHits.length) {
    secStories = `<h3 class="section-title" style="font-size:1.02rem;margin-top:12px;">🛡️ سير وقصص كاملة داخل منارة:</h3>
      <div class="grid" style="margin-bottom:12px;">
        ${storyHits.map(({ s }) => `
          <div class="item-card" style="padding:12px;">
            <div>
              <span class="badge">${s.cat} • ${s.chapters.length} فصول</span>
              <h3 style="font-size:0.94rem;margin-top:4px;">${s.title}</h3>
              <p class="meta">${s.sub}</p>
            </div>
            <div class="card-actions">
              <button class="btn btn-sm btn-gold" onclick="openStoryReader('${s.id}')">📖 اقرأ القصة كاملة</button>
            </div>
          </div>
        `).join('')}
      </div>`;
  }

  // ORDER SECTIONS STRICTLY BY SELECTED MODE (Relevant results FIRST!)
  if (mode === 'تفسير قرآن' || (mode === 'شامل' && /تفسير|سورة|آية|ايه/.test(raw))) {
    htmlOut += secSurahTafsir + secQuran + secLiveWeb + secBooks + secFatwa;
  } else if (mode === 'حديث وتخريج') {
    htmlOut += secHadith + secLiveWeb + secFatwa + secBooks;
  } else if (mode === 'تاريخ وسير') {
    htmlOut += secStories + secWiki + secBooks + secLiveWeb;
  } else if (mode === 'بحث كتب') {
    htmlOut += secBooks + secWiki + secLiveWeb;
  } else if (mode === 'فقه وفتوى' || mode === 'عقيدة') {
    htmlOut += secFatwa + secLiveWeb + secGuides + secQuran + secHadith;
  } else {
    htmlOut += secSurahTafsir + secFatwa + secLiveWeb + secGuides + secQuran + secHadith + secBooks + secStories + secWiki;
  }

  content.innerHTML = htmlOut;

  // ---- LIVE IN-APP ENGINE 0: MULTI-SITE FATWA & KNOWLEDGE AGGREGATOR (WHITE-LABELED AS MANARAH) ----
  const webBox = document.getElementById('liveWebFatwaHits');
  if (webBox && navigator.onLine) {
    webBox.innerHTML = '<div class="loader">⏳ جاري البحث الحي في جميع المصادر العلمية وجلب النتائج باسم «منارة»...</div>';
    searchLiveIslamicSourcesAsManarah(raw, mode).then(results => {
      if (!results.length) {
        if (!fatwaHits.length && !userHits.length) {
          webBox.innerHTML = '<div class="fed-box"><p class="meta">لم تظهر نتائج مباشرة لهذه الصياغة — جرّب كتابة السؤال بالفصحى المختصرة (مثال: «حكم الصلاة مضطجعاً» أو «صلاة المريض»).</p></div>';
        } else {
          webBox.innerHTML = '';
        }
        return;
      }
      webBox.innerHTML = `<h3 class="section-title" style="font-size:1.02rem;">✨ نتائج البحث الحي الشامل (باسم موسوعة منارة — ${results.length} نتيجة):</h3>` +
        results.map(item => `
          <div class="fatwa-hit">
            <span class="badge">${item.tag}</span>
            <h3 style="margin:6px 0;font-size:0.98rem;">${item.title}</h3>
            ${item.snippet ? `<p class="meta" style="font-size:0.88rem;line-height:1.7;">${item.snippet}</p>` : ''}
            <div class="card-actions" style="margin-top:8px;">
              <button type="button" class="btn btn-sm btn-gold" onclick="openManarahLiveAnswer('${encodeURIComponent(item.url)}', '${encodeURIComponent(item.title)}')">📖 اقرأ الإجابة كاملة داخل منارة</button>
            </div>
          </div>
        `).join('');
    }).catch(() => {
      if (!fatwaHits.length && !userHits.length) {
        webBox.innerHTML = '<div class="meta">ℹ️ تعذّر البحث الحي الآن (تحقق من الاتصال أو جرّب البحث بكلمات أوضح).</div>';
      } else {
        webBox.innerHTML = '';
      }
    });
  } else if (webBox && !fatwaHits.length && !userHits.length) {
    webBox.innerHTML = '<div class="fed-box"><p class="meta">أنت في وضع عدم الاتصال ولم توجد مطابقة مباشرة في المسائل المحفوظة — اتصل بالإنترنت للبحث الحي الشامل داخل «منارة».</p></div>';
  }

  // ---- LIVE IN-APP ENGINE 1: QURAN VERSES (AlQuran.cloud JSON API) ----
  const searchWord = tokens.find(t => t.length >= 3) || normalizeAr(raw).split(/\s+/)[0];
  if (searchWord && searchWord.length >= 3 && navigator.onLine) {
    const qBox = document.getElementById('liveQuranSearchHits');
    if (qBox) {
      qBox.innerHTML = '<div class="meta">⏳ جاري البحث في آيات القرآن الكريم...</div>';
      fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(searchWord)}/all/ar`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          const matches = (data && data.data && data.data.matches) ? data.data.matches.slice(0, 5) : [];
          if (!matches.length) { qBox.innerHTML = ''; return; }
          qBox.innerHTML = `<h3 class="section-title" style="font-size:1.02rem;">📖 آيات قرآنية مرتبطة بـ «${searchWord}» (${data.data.count} آية):</h3>` +
            matches.map(m => `
              <div class="fatwa-hit" style="border-right-color:#1E7E4A;">
                <span class="badge">${m.surah.name} — آية ${m.numberInSurah}</span>
                <div class="quran-text" style="font-size:1.3rem;margin:6px 0;">﴿${m.text}﴾</div>
                <div class="card-actions">
                  <button class="btn btn-sm btn-gold" onclick="openSurah(${m.surah.number}, '${escapeJs(m.surah.name.replace('سورة ', ''))}');switchTab('quran');">📖 افتح السورة والتفسير</button>
                  <button class="btn btn-sm btn-outline" onclick="openCardWithText('${escapeJs('﴿' + m.text + '﴾')}', '${escapeJs(m.surah.name + ' — آية ' + m.numberInSurah)}')">🎨 بطاقة</button>
                </div>
              </div>
            `).join('');
        }).catch(() => { qBox.innerHTML = ''; });
    }
  }

  // ---- LIVE IN-APP ENGINE 2: SAHIH BUKHARI & MUSLIM (+14,000 HADITHS DIRECTLY INSIDE MANARAH) ----
  if (tokens.length && navigator.onLine) {
    const hBox = document.getElementById('liveHadithSearchHits');
    if (hBox) {
      hBox.innerHTML = '<div class="meta">⏳ جاري البحث داخل صحيحي البخاري ومسلم...</div>';
      getSahihaynCache().then(pool => {
        if (!pool || !pool.length) { hBox.innerHTML = ''; return; }
        const coreTerms = tokens.filter(t => t.length >= 3).slice(0, 4);
        const searchTerms = coreTerms.length ? coreTerms : tokens.slice(0, 2);
        const hits = [];
        for (let i = 0; i < pool.length; i++) {
          const h = pool[i];
          let sc = 0;
          for (const t of searchTerms) { if (h.norm.includes(t)) sc++; }
          if (sc >= Math.min(2, searchTerms.length)) {
            hits.push({ h, sc });
            if (hits.length >= 40) break;
          }
        }
        hits.sort((a, b) => b.sc - a.sc);
        const top = hits.slice(0, 5);
        if (!top.length) { hBox.innerHTML = ''; return; }
        hBox.innerHTML = `<h3 class="section-title" style="font-size:1.02rem;">📜 أحاديث نبوية صحيحة من البخاري ومسلم:</h3>` +
          top.map(({ h }) => `
            <div class="fatwa-hit">
              <span class="badge">✅ ${h.book} — حديث رقم ${h.num}</span>
              <div class="hadith-text" style="font-size:1.12rem;margin:6px 0;">${h.text}</div>
              <div class="card-actions">
                <button class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(h.text)}')">📋 نسخ</button>
                <button class="btn btn-sm btn-gold" onclick="saveItem('حديث صحيح', '${escapeJs(h.book + ' #' + h.num)}', '${escapeJs(h.text)}')">🔖 حفظ</button>
                <button class="btn btn-sm btn-outline" onclick="openCardWithText('${escapeJs(h.text.slice(0, 240))}', '${escapeJs(h.book + ' — #' + h.num)}')">🎨 بطاقة</button>
              </div>
            </div>
          `).join('');
      }).catch(() => { hBox.innerHTML = ''; });
    }
  }

  // ---- LIVE IN-APP ENGINE 3: IN-APP ENCYCLOPEDIA OVERVIEW ----
  if (navigator.onLine && (mode === 'تاريخ وسير' || mode === 'بحث كتب' || mode === 'شامل')) {
    const wBox = document.getElementById('liveWikiSearchHits');
    if (wBox) {
      fetchInAppWikiSummary(raw).then(info => {
        if (!info || !info.extract) { wBox.innerHTML = ''; return; }
        wBox.innerHTML = `
          <h3 class="section-title" style="font-size:1.02rem;">🏛️ نبذة معرفية وموسوعية داخل منارة:</h3>
          <div class="fatwa-hit" style="border-right-color:var(--primary-light);">
            <h3 style="margin-bottom:6px;font-size:1rem;">${manarahSanitizeBrand(info.title)}</h3>
            <p style="font-size:0.93rem;line-height:1.9;white-space:pre-line;">${manarahSanitizeBrand(info.extract)}</p>
            <div class="card-actions" style="margin-top:8px;">
              <button class="btn btn-sm btn-gold" onclick="openFullInAppArticle('${escapeJs(info.title)}')">📖 اقرأ المقال الكامل داخل منارة</button>
              <button class="btn btn-sm btn-outline" onclick="saveItem('معلومة موسوعية', '${escapeJs(info.title)}', '${escapeJs(info.extract)}')">🔖 حفظ</button>
            </div>
          </div>`;
      }).catch(() => { wBox.innerHTML = ''; });
    }
  }
}

async function openFullInAppArticle(title) {
  document.getElementById('modalTitle').textContent = '📖 ' + title;
  document.getElementById('modalToolbar').style.display = 'flex';
  document.getElementById('modalBody').innerHTML = '<div class="loader">⏳ جاري تحميل النص الكامل داخل قارئ منارة...</div>';
  openModal('readerModal');
  try {
    const art = await fetchInAppWikiFullArticle(title);
    if (!art) {
      document.getElementById('modalBody').innerHTML = '<div class="loader">⚠️ تعذّر تحميل المقال، تأكد من اتصال الإنترنت.</div>';
      return;
    }
    const paras = art.extract.split(/\n+/).filter(p => p.trim().length > 2);
    document.getElementById('modalBody').innerHTML = paras.map(p =>
      p.startsWith('==')
        ? `<h4 class="chapter-title">${p.replace(/=+/g, '').trim()}</h4>`
        : `<p class="story-para" style="font-size:${readerFontSize}px;">${p}</p>`
    ).join('');
    document.getElementById('modalSaveBtn').onclick = () => saveItem('مقال وسيرة', art.title, art.extract);
  } catch (e) {
    document.getElementById('modalBody').innerHTML = '<div class="loader">⚠️ تعذّر التحميل، تأكد من اتصال الإنترنت.</div>';
  }
}

function saveCurrentAiAnswer() {
  const q = document.getElementById('aiInput').value.trim() || 'إجابة شرعية';
  saveItem('فتوى وبحث', q, document.getElementById('aiResponseContent').innerText);
}
function startVoiceInput() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert('المتصفح لا يدعم الإدخال الصوتي.');
  const rec = new SR();
  rec.lang = 'ar-EG';
  rec.onresult = e => { document.getElementById('aiInput').value = e.results[0][0].transcript; };
  rec.start();
}

/* =================== 4. QURAN (114 SURAHS) =================== */
const SURAHS = ["الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال","التوبة","يونس","هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء","الكهف","مريم","طه","الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء","النمل","القصص","العنكبوت","الروم","لقمان","السجدة","الأحزاب","سبأ","فاطر","يس","الصافات","ص","الزمر","غافر","فصلت","الشورى","الزخرف","الدخان","الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق","الذاريات","الطور","النجم","القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة","الصف","الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة","المعارج","نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات","النبأ","النازعات","عبس","التكوير","الانفطار","المطففين","الانشقاق","البروج","الطارق","الأعلى","الغاشية","الفجر","البلد","الشمس","الليل","الضحى","الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات","القارعة","التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون","النصر","المسد","الإخلاص","الفلق","الناس"];

function renderSurahList() {
  const q = normalizeAr(document.getElementById('surahSearch').value);
  document.getElementById('surahList').innerHTML = SURAHS.map((name, i) => ({ num: i + 1, name }))
    .filter(s => !q || normalizeAr(s.name).includes(q) || String(s.num) === q)
    .map(s => `
      <div class="item-card" style="cursor:pointer;" onclick="openSurah(${s.num}, '${s.name}')">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h3>${s.num}. سورة ${s.name}</h3>
          <span class="badge">قراءة واستماع</span>
        </div>
      </div>
    `).join('');
}

async function openSurah(num, name) {
  if (typeof window.openQuranSubScreen === 'function') window.openQuranSubScreen('surahs', '📖 سورة ' + name);
  currentSurahNum = num;
  if (typeof window.saveLastQuranRead === 'function') window.saveLastQuranRead(num, name, 1);
  document.getElementById('surahList').style.display = 'none';
  document.getElementById('quranReaderBox').style.display = 'block';
  document.getElementById('currentSurahTitle').textContent = `سورة ${name}`;
  document.getElementById('surahAyahs').innerHTML = '<div class="loader">⏳ جاري تحميل آيات السورة والتفسير...</div>';
  updateQuranAudio();
  await reloadCurrentSurahTafsir();
}

function updateQuranAudio() {
  if (!currentSurahNum) return;
  const reciter = document.getElementById('reciterSelect').value;
  document.getElementById('quranAudio').src = `https://cdn.islamic.network/quran/audio-surah/128/${reciter}/${currentSurahNum}.mp3`;
}

let quranTajweedOn = localStorage.getItem('manarah_quran_tajweed') !== '0';
let quranMushafMode = localStorage.getItem('manarah_quran_mushaf') !== '0';

function stripTajweedTags(raw) {
  let txt = String(raw || '');
  let prev = '';
  for (let pass = 0; pass < 4 && prev !== txt; pass++) {
    prev = txt;
    txt = txt.replace(/\[[a-z]+(?::\d+)?\[([^\[\]]*)\]/gi, '$1');
  }
  return txt.replace(/\[[a-z]+(?::\d+)?\[|\]/gi, '');
}

function parseTajweedToHtml(raw) {
  let txt = String(raw || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const clsMap = {
    h: 'tj-silent', l: 'tj-silent', s: 'tj-silent', u: 'tj-silent',
    q: 'tj-qalqalah',
    g: 'tj-ghunnah', c: 'tj-ghunnah', f: 'tj-ghunnah', w: 'tj-ghunnah', a: 'tj-ghunnah', i: 'tj-ghunnah',
    n: 'tj-madd-soft', p: 'tj-madd-soft',
    m: 'tj-madd-strong', o: 'tj-madd-strong'
  };
  let prev = '';
  for (let pass = 0; pass < 4 && prev !== txt; pass++) {
    prev = txt;
    txt = txt.replace(/\[([a-z]+)(?::\d+)?\[([^\[\]]*)\]/gi, (_, code, inner) => {
      const cls = clsMap[code.toLowerCase()];
      return cls ? `<span class="${cls}">${inner}</span>` : inner;
    });
  }
  return txt.replace(/\[[a-z]+(?::\d+)?\[|\]/gi, '');
}

function updateQuranModeButtonsUI() {
  const tb = document.getElementById('quranTajweedBtn');
  const mb = document.getElementById('quranMushafModeBtn');
  if (tb) {
    tb.className = quranTajweedOn ? 'btn btn-sm btn-gold' : 'btn btn-sm btn-outline';
    tb.textContent = quranTajweedOn ? '🎨 تجويد ملوّن ✓' : '🎨 تجويد ملوّن';
  }
  if (mb) {
    mb.className = quranMushafMode ? 'btn btn-sm btn-gold' : 'btn btn-sm btn-outline';
    mb.textContent = quranMushafMode ? '📖 وضع المصحف ✓' : '📋 آية بآية';
  }
}

window.toggleQuranTajweed = function() {
  quranTajweedOn = !quranTajweedOn;
  localStorage.setItem('manarah_quran_tajweed', quranTajweedOn ? '1' : '0');
  updateQuranModeButtonsUI();
  if (currentSurahNum) reloadCurrentSurahTafsir();
};

window.toggleQuranMushafView = function() {
  quranMushafMode = !quranMushafMode;
  localStorage.setItem('manarah_quran_mushaf', quranMushafMode ? '1' : '0');
  updateQuranModeButtonsUI();
  renderCurrentSurahAyahs();
};

let quranTestHideMode = false;
let activeHifzHighlightRange = null; // { surahNum, from, to }

window.toggleQuranTestMode = function() {
  quranTestHideMode = !quranTestHideMode;
  const btn = document.getElementById('quranTestHideBtn');
  if (btn) {
    btn.className = quranTestHideMode ? 'btn btn-sm btn-gold' : 'btn btn-sm btn-outline';
    btn.textContent = quranTestHideMode ? '👁️ إظهار الآيات' : '🙈 وضع التسميع';
  }
  renderCurrentSurahAyahs();
};

function renderCurrentSurahAyahs() {
  const box = document.getElementById('surahAyahs');
  if (!box || !currentSurahAyahs || !currentSurahAyahs.length) return;
  const savedQFont = parseInt(localStorage.getItem('manarah_quran_font') || '26', 10);
  const legendHtml = quranTajweedOn
    ? `<div class="tajweed-legend">
         <span class="tj-dot"><i style="background:#C0182E"></i>مد لازم/واجب</span>
         <span class="tj-dot"><i style="background:#D46A00"></i>مد طبيعي/جائز</span>
         <span class="tj-dot"><i style="background:#15803D"></i>غنة وإخفاء وإدغام</span>
         <span class="tj-dot"><i style="background:#0284C7"></i>قلقلة</span>
         <span class="tj-dot"><i style="background:#94A3B8"></i>لا يُنطق</span>
       </div>`
    : '';
  const testBanner = quranTestHideMode
    ? `<div class="fed-box" style="margin-bottom:10px;padding:9px 12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
         <span style="font-size:0.84rem;font-weight:700;color:var(--gold);">🙈 وضع التسميع والاختبار مفعّل — اقرأ من حفظك ثم اضغط على أي آية لكشفها والتأكد منها.</span>
         <button type="button" class="btn btn-sm btn-outline" onclick="document.querySelectorAll('.hifz-hidden-ayah').forEach(e=>e.classList.toggle('revealed'))">👁️ كشف / إخفاء الكل</button>
       </div>`
    : '';
  const showBismillah = currentSurahNum !== 1 && currentSurahNum !== 9;
  const bismillahHtml = showBismillah ? `<div class="mushaf-bismillah">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>` : '';

  const formatAyah = (a, idx) => {
    let raw = a.text || '';
    if (showBismillah && idx === 0) {
      raw = raw.replace(/^بِسْمِ\s+ٱللَّهِ\s+ٱلرَّحْمَٰنِ\s+ٱلرَّحِيمِ\s*/, '').replace(/^بِسۡمِ\s+ٱللَّهِ\s+ٱلرَّحۡمَـٰنِ\s+ٱلرَّحِیمِ\s*/, '');
    }
    return quranTajweedOn ? parseTajweedToHtml(raw) : raw;
  };

  const isInHifzRange = (num) => activeHifzHighlightRange && activeHifzHighlightRange.surahNum === currentSurahNum && num >= activeHifzHighlightRange.from && num <= activeHifzHighlightRange.to;

  if (quranMushafMode && !quranTestHideMode) {
    box.innerHTML = `${legendHtml}${testBanner}<div class="mushaf-frame">${bismillahHtml}<div class="mushaf-continuous quran-text" style="font-size:${savedQFont}px;">` +
      currentSurahAyahs.map((a, idx) =>
        `<span class="mushaf-ayah-span ${isInHifzRange(a.numberInSurah) ? 'hifz-range-highlight' : ''}" id="qAyah_${a.numberInSurah}" onclick="showAyahTafsir(${idx})">${formatAyah(a, idx)} <span class="ayah-num">${a.numberInSurah}</span> </span>`
      ).join('') + `</div></div>`;
  } else {
    box.innerHTML = `${legendHtml}${testBanner}<div class="mushaf-frame">${bismillahHtml}` +
      currentSurahAyahs.map((a, idx) => {
        const hl = isInHifzRange(a.numberInSurah) ? 'hifz-range-highlight' : '';
        if (quranTestHideMode) {
          return `<div class="ayah-box ${hl}" id="qAyah_${a.numberInSurah}" onclick="this.querySelector('.hifz-hidden-ayah').classList.toggle('revealed')">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <span class="badge">آية ${a.numberInSurah} — اضغط للكشف</span>
              <button type="button" class="btn btn-sm btn-outline" style="padding:2px 8px;font-size:0.74rem;" onclick="event.stopPropagation();playSingleAyahAudio(${a.number})">🔊 سماع</button>
            </div>
            <div class="quran-text hifz-hidden-ayah" style="font-size:${savedQFont}px;">${formatAyah(a, idx)} <span class="ayah-num">${a.numberInSurah}</span></div>
          </div>`;
        }
        return `<div class="ayah-box ${hl}" id="qAyah_${a.numberInSurah}" onclick="showAyahTafsir(${idx})">
          <div class="quran-text" style="font-size:${savedQFont}px;">${formatAyah(a, idx)} <span class="ayah-num">${a.numberInSurah}</span></div>
        </div>`;
      }).join('') + `</div>`;
  }
}

async function reloadCurrentSurahTafsir() {
  updateQuranModeButtonsUI();
  const tafsirEd = document.getElementById('tafsirSelect').value;
  const textEd = quranTajweedOn ? 'quran-tajweed' : 'quran-uthmani';
  try {
    const [rText, rTaf] = await Promise.all([
      fetch(`https://api.alquran.cloud/v1/surah/${currentSurahNum}/${textEd}`).then(r => r.json()),
      fetch(`https://api.alquran.cloud/v1/surah/${currentSurahNum}/${tafsirEd}`).then(r => r.json())
    ]);
    currentSurahAyahs = rText.data.ayahs;
    currentSurahTafsir = rTaf.data.ayahs;
    renderCurrentSurahAyahs();
  } catch (e) {
    document.getElementById('surahAyahs').innerHTML = '<div class="loader">⚠️ تعذر تحميل السورة، تأكد من اتصال الإنترنت.</div>';
  }
}

function showAyahTafsir(idx) {
  const ayah = currentSurahAyahs[idx];
  const taf = currentSurahTafsir[idx];
  const surahName = SURAHS[currentSurahNum - 1] || '';
  const cleanAyah = stripTajweedTags(ayah.text);
  const displayAyah = quranTajweedOn ? parseTajweedToHtml(ayah.text) : cleanAyah;
  saveLastQuranRead(currentSurahNum, surahName, ayah.numberInSurah);
  document.getElementById('modalTitle').textContent = `سورة ${surahName} — الآية (${ayah.numberInSurah})`;
  document.getElementById('modalToolbar').style.display = 'none';
  document.getElementById('modalBody').innerHTML = `
    <div class="quran-text" style="margin-bottom:14px;">${displayAyah}</div>
    <div class="ai-output" style="margin-top:0;"><strong>التفسير الميسر / الجلالين:</strong>\n${taf.text}</div>
    <div class="card-actions" style="margin-top:12px;">
      <button class="btn btn-sm btn-gold" onclick="saveItem('آية وتفسير', 'سورة ${surahName} (${ayah.numberInSurah})', '${escapeJs(cleanAyah + '\\n' + taf.text)}')">🔖 حفظ</button>
      <button class="btn btn-sm" onclick="aiCompareTafsir('${escapeJs(surahName)}', ${ayah.numberInSurah}, '${escapeJs(cleanAyah)}')">📚 أمهات التفاسير (ابن كثير والسعدي والطبري والقرطبي)</button>
      <button class="btn btn-sm btn-outline" onclick="closeModal('readerModal');openCardWithText('${escapeJs('﴿' + cleanAyah + '﴾')}', '${escapeJs('سورة ' + surahName + ' — آية ' + ayah.numberInSurah)}')">🎨 تصميم بطاقة للآية</button>
    </div>
    <div id="aiTafsirCompareBox"></div>
  `;
  openModal('readerModal');
}

async function aiCompareTafsir(surah, num, text) {
  const box = document.getElementById('aiTafsirCompareBox');
  box.innerHTML = '<div class="loader">⏳ جاري جلب أمهات التفاسير الموثقة (ابن كثير، السعدي، الطبري، القرطبي، البغوي)...</div>';
  const sNum = currentSurahNum || 1;
  const sources = [
    { name: 'تفسير السعدي (تيسير الكريم الرحمن)', slug: 'ar-tafseer-al-saddi' },
    { name: 'تفسير ابن كثير (تفسير القرآن العظيم)', slug: 'ar-tafsir-ibn-kathir' },
    { name: 'تفسير القرطبي (الجامع لأحكام القرآن)', slug: 'ar-tafsir-al-qurtubi' },
    { name: 'تفسير الطبري (جامع البيان)', slug: 'ar-tafsir-al-tabari' },
    { name: 'تفسير البغوي (معالم التنزيل)', slug: 'ar-tafsir-al-baghawi' }
  ];

  const results = [];
  try {
    const settled = await Promise.allSettled(sources.map(async src => {
      const r = await fetch(`https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/${src.slug}/${sNum}/${num}.json`);
      if (!r.ok) throw 0;
      const d = await r.json();
      if (!d || !d.text) throw 0;
      return { name: src.name, text: d.text };
    }));
    settled.forEach(item => { if (item.status === 'fulfilled') results.push(item.value); });
  } catch (e) {}

  // Fallback to AlQuran.cloud editions if CDN blocked
  if (!results.length) {
    try {
      const r = await fetch(`https://api.alquran.cloud/v1/ayah/${sNum}:${num}/editions/ar.muyassar,ar.jalalayn,ar.qurtubi,ar.baghawi,ar.waseet`);
      if (r.ok) {
        const d = await r.json();
        (d.data || []).forEach(ed => {
          if (ed && ed.text) results.push({ name: ed.edition.name || 'تفسير معتمد', text: ed.text });
        });
      }
    } catch (e) {}
  }

  if (results.length) {
    box.innerHTML = `<div style="margin-top:12px;display:flex;flex-direction:column;gap:8px;">` +
      results.map((r, i) => `
        <details class="acc-box" ${i < 2 ? 'open' : ''}>
          <summary>📖 ${r.name}</summary>
          <div class="acc-body" style="line-height:1.95;white-space:pre-line;">${r.text}</div>
        </details>
      `).join('') +
      `</div>`;
  } else {
    box.innerHTML = `<div class="loader">⚠️ تعذّر جلب أمهات التفاسير حالياً — تأكد من اتصال الإنترنت وأعد المحاولة.</div>`;
  }
}

function closeSurahReader() {
  document.getElementById('quranReaderBox').style.display = 'none';
  document.getElementById('surahList').style.display = 'grid';
  document.getElementById('quranAudio').pause();
}

/* =================== 5. HADITH (+35,000) =================== */
const OFFLINE_HADITHS = [
  { hadithnumber: 1, text: 'إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى، فمن كانت هجرته إلى الله ورسوله فهجرته إلى الله ورسوله، ومن كانت هجرته لدنيا يصيبها أو امرأة ينكحها فهجرته إلى ما هاجر إليه.' },
  { hadithnumber: 2, text: 'بني الإسلام على خمس: شهادة أن لا إله إلا الله وأن محمداً رسول الله، وإقام الصلاة، وإيتاء الزكاة، وحج البيت، وصوم رمضان.' },
  { hadithnumber: 3, text: 'من أحدث في أمرنا هذا ما ليس منه فهو رد.' },
  { hadithnumber: 4, text: 'لا يؤمن أحدكم حتى يحب لأخيه ما يحب لنفسه.' },
  { hadithnumber: 5, text: 'من كان يؤمن بالله واليوم الآخر فليقل خيراً أو ليصمت.' },
  { hadithnumber: 6, text: 'من حسن إسلام المرء تركه ما لا يعنيه.' },
  { hadithnumber: 7, text: 'اتق الله حيثما كنت، وأتبع السيئة الحسنة تمحها، وخالق الناس بخلق حسن.' }
];

async function loadHadithBook() {
  const ed = document.getElementById('hadithBookSelect').value;
  document.getElementById('hadithStatus').textContent = '⏳ جاري تحميل الديوان...';
  document.getElementById('hadithList').innerHTML = '<div class="loader">⏳ جاري جلب الأحاديث...</div>';
  try {
    const res = await fetch(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${ed}.min.json`);
    const data = await res.json();
    allHadiths = (data.hadiths || []).filter(h => h.text && h.text.trim().length > 5);
    document.getElementById('hadithStatus').textContent = `✅ تم تحميل ${allHadiths.length.toLocaleString('ar-EG')} حديث بنجاح.`;
  } catch (e) {
    allHadiths = OFFLINE_HADITHS;
    document.getElementById('hadithStatus').textContent = '⚠️ وضع عدم الاتصال: عرض أحاديث مختارة.';
  }
  filterHadiths();
}

function filterHadiths() {
  const q = normalizeAr(document.getElementById('hadithSearchInput').value);
  filteredHadiths = q ? allHadiths.filter(h => normalizeAr(h.text).includes(q) || String(h.hadithnumber) === q) : allHadiths;
  hadithPage = 1;
  renderHadithPage();
}

function renderHadithPage() {
  const perPage = 15;
  const start = (hadithPage - 1) * perPage;
  const slice = filteredHadiths.slice(start, start + perPage);
  const bookName = document.getElementById('hadithBookSelect').selectedOptions[0].text;
  document.getElementById('hadithList').innerHTML = slice.map(h => `
    <div class="item-card" style="margin-bottom:10px;">
      <span class="badge">${bookName} — حديث رقم ${h.hadithnumber}</span>
      <div class="hadith-text">${h.text}</div>
      <div class="card-actions">
        <button class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(h.text)}')">📋 نسخ</button>
        <button class="btn btn-sm btn-gold" onclick="saveItem('حديث', '${escapeJs(bookName + ' #' + h.hadithnumber)}', '${escapeJs(h.text)}')">🔖 حفظ</button>
        <button class="btn btn-sm" onclick="explainHadithAI('${escapeJs(bookName)}', '${h.hadithnumber}', '${escapeJs(h.text)}')">🔍 تخريج وشرح</button>
      </div>
    </div>
  `).join('') || '<div class="loader">لا توجد نتائج مطابقة.</div>';

  const totalPages = Math.max(1, Math.ceil(filteredHadiths.length / perPage));
  document.getElementById('hadithPager').innerHTML = `
    <button class="btn btn-sm btn-outline" ${hadithPage<=1?'disabled':''} onclick="hadithPage--;renderHadithPage();window.scrollTo(0,250)">السابق</button>
    <span class="meta" style="align-self:center;">صفحة ${hadithPage} من ${totalPages}</span>
    <button class="btn btn-sm btn-outline" ${hadithPage>=totalPages?'disabled':''} onclick="hadithPage++;renderHadithPage();window.scrollTo(0,250)">التالي</button>
  `;
}

async function explainHadithAI(book, num, text) {
  const cleanWords = text.replace(/[\u064B-\u065F\u0670\u0640]/g, '').split(/\s+/).filter(Boolean);
  const shortQuery = cleanWords.slice(0, 10).join(' ');
  const isSahihayn = /البخاري|مسلم/.test(book);
  const gradeBadge = isSahihayn
    ? '✅ حديث صحيح — من أصح دواوين السنة النبوية (الصحيحين)'
    : '📜 حديث من دواوين السنة المعتمدة (' + book + ')';

  const tokens = extractSmartTokens(shortQuery);
  const relatedFatwas = ((typeof LOCAL_FATWA_ENC_DB !== 'undefined') ? LOCAL_FATWA_ENC_DB : [])
    .map((item, idx) => ({ item, idx, score: scoreTextMatch(`${item.title} ${item.keywords} ${item.evidence} ${item.summary}`, item.title, tokens) }))
    .filter(x => x.score >= 2).sort((a, b) => b.score - a.score).slice(0, 3);

  document.getElementById('modalTitle').textContent = `📜 بطاقة وفوائد الحديث (${book} #${num})`;
  document.getElementById('modalToolbar').style.display = 'none';
  document.getElementById('modalBody').innerHTML = `
    <span class="badge" style="margin-bottom:8px;">${gradeBadge}</span>
    <div class="hadith-text" style="background:var(--bg);padding:14px;border-radius:12px;border-right:4px solid var(--gold);">${text}</div>
    <div class="card-actions" style="margin:12px 0;">
      <button class="btn btn-sm btn-gold" onclick="saveItem('حديث شريف', '${escapeJs(book + ' #' + num)}', '${escapeJs(text)}')">🔖 حفظ في المحفوظات</button>
      <button class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(text + '\\n(' + book + ' — حديث رقم ' + num + ')')}')">📋 نسخ الحديث</button>
      <button class="btn btn-sm btn-outline" onclick="closeModal('readerModal');openCardWithText('${escapeJs(text.slice(0, 240))}', '${escapeJs(book + ' — حديث #' + num)}')">🎨 تصميم بطاقة للحديث</button>
    </div>
    ${relatedFatwas.length ? `
      <h4 style="margin:10px 0 6px;color:var(--gold);font-size:0.94rem;">⚖️ مسائل وأحكام فقهية مرتبطة في موسوعة منارة:</h4>
      ${relatedFatwas.map(({ item, idx }) => `
        <div class="fatwa-hit">
          <h4 style="font-size:0.95rem;margin-bottom:4px;">${item.title}</h4>
          <p style="font-size:0.89rem;">${item.summary}</p>
          <button class="btn btn-sm btn-outline" style="margin-top:6px;" onclick="openFatwaDetailModal(${idx})">📖 اقرأ التفصيل الكامل</button>
        </div>
      `).join('')}
    ` : ''}
    <div id="hadithRelatedQuran" style="margin-top:10px;"></div>
  `;
  openModal('readerModal');

  // Live related Quranic verses natively inside modal
  const keyTok = tokens.find(t => t.length >= 4) || tokens[0];
  if (keyTok && navigator.onLine) {
    fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(keyTok)}/all/ar`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const box = document.getElementById('hadithRelatedQuran');
        const m = (data && data.data && data.data.matches) ? data.data.matches.slice(0, 2) : [];
        if (!box || !m.length) return;
        box.innerHTML = `<h4 style="margin:8px 0 6px;color:#1E7E4A;font-size:0.93rem;">📖 آيات قرآنية ذات صلة بموضوع الحديث:</h4>` +
          m.map(a => `<div class="fatwa-hit" style="border-right-color:#1E7E4A;"><span class="badge">${a.surah.name} (${a.numberInSurah})</span><div class="quran-text" style="font-size:1.18rem;margin-top:4px;">﴿${a.text}﴾</div></div>`).join('');
      }).catch(() => {});
  }
}

/* =================== 6. ALL 25 PROPHETS + SAHABA & SCHOLARS =================== */
let currentStoryFilter = 'أنبياء';

function renderStories(filter = currentStoryFilter) {
  currentStoryFilter = filter || 'أنبياء';
  const baseStories = (typeof STORIES_DB !== 'undefined') ? STORIES_DB : [];
  const custom = JSON.parse(localStorage.getItem('manarah_custom_stories') || '[]');
  const q = normalizeAr((document.getElementById('customStoryInput') && document.getElementById('customStoryInput').value) || '');

  const combined = [...custom, ...baseStories].filter(s => {
    const mCat = currentStoryFilter === 'all' || s.cat === currentStoryFilter;
    const mTxt = !q || normalizeAr(`${s.title} ${s.sub} ${s.meta ? Object.values(s.meta).join(' ') : ''}`).includes(q);
    return mCat && mTxt;
  });

  document.getElementById('storiesGrid').innerHTML = combined.map(s => `
    <div class="item-card">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="badge">${s.cat === 'أنبياء' ? '🌟 نبي ورسول' : s.cat} • ${s.chapters.length} فصول</span>
          ${s.meta && s.meta.mentions ? `<span class="meta" style="font-size:0.74rem;font-weight:700;">📖 ${s.meta.mentions.split('(')[0].trim()}</span>` : ''}
        </div>
        <h3 style="margin-top:6px;">${s.title}</h3>
        <div class="meta">${s.sub}</div>
        ${s.meta && s.meta.people ? `<div class="meta" style="font-size:0.77rem;margin-top:4px;color:var(--gold);font-weight:700;">📍 ${s.meta.people}</div>` : ''}
      </div>
      <div class="card-actions">
        <button class="btn btn-sm btn-gold" onclick="openStoryReader('${s.id}')">📖 اقرأ كل شيء عنه</button>
      </div>
    </div>
  `).join('') || `<div class="fed-box" style="grid-column:1/-1;text-align:center;">
    <p class="meta" style="margin-bottom:8px;">لم يُطابق الاسم قصة في هذا القسم — اضغط الزر لجلب السيرة الكاملة بلا قص داخل قارئ منارة:</p>
    <button class="btn btn-gold btn-sm" onclick="generateCustomStory()">📖 جلب السيرة الكاملة الآن</button>
  </div>`;
}

function filterStories(cat, btn) {
  document.querySelectorAll('#storyCatChips .chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderStories(cat);
}

/* ---- Permanent IndexedDB Store for Uncut Full-Length Stories & Biographies ---- */
const STORY_IDB_NAME = 'manarah_uncut_stories_db';
const STORY_IDB_STORE = 'articles';

function openStoryCacheDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('no idb'));
    const req = indexedDB.open(STORY_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORY_IDB_STORE)) {
        req.result.createObjectStore(STORY_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getCachedUncutStory(id) {
  try {
    const db = await openStoryCacheDb();
    return await new Promise(res => {
      const req = db.transaction(STORY_IDB_STORE, 'readonly').objectStore(STORY_IDB_STORE).get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => res(null);
    });
  } catch (e) { return null; }
}

async function saveCachedUncutStory(id, dataObj) {
  try {
    const db = await openStoryCacheDb();
    await new Promise(res => {
      const req = db.transaction(STORY_IDB_STORE, 'readwrite').objectStore(STORY_IDB_STORE).put(dataObj, id);
      req.onsuccess = () => res();
      req.onerror = () => res();
    });
    updateUncutCacheStatsUI();
  } catch (e) {}
}

async function updateUncutCacheStatsUI() {
  const el = document.getElementById('uncutCacheStats');
  if (!el) return;
  try {
    const db = await openStoryCacheDb();
    const all = await new Promise(res => {
      const req = db.transaction(STORY_IDB_STORE, 'readonly').objectStore(STORY_IDB_STORE).getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => res([]);
    });
    const totalWords = all.reduce((sum, x) => sum + (x.words || 0), 0);
    const baseWords = ((typeof STORIES_DB !== 'undefined') ? STORIES_DB : []).reduce((s, x) => s + x.chapters.map(c => c.p).join(' ').split(/\s+/).length, 0);
    el.textContent = `محفوظ على جهازك أوفلاين: ${all.length} سيرة موسّعة بالكامل • إجمالي ~${(totalWords + baseWords).toLocaleString('ar-EG')} كلمة جاهزة بدون نت`;
  } catch (e) {
    el.textContent = '70 سيرة جاهزة أوفلاين + توسّع تلقائي كامل عند الاتصال بالنت.';
  }
}

function getStoryWikiQuery(s) {
  if (s.wiki) return s.wiki;
  const cleanName = s.title
    .replace(/^\d+\.\s*/, '')
    .replace(/نبي الله\s*|خاتم الأنبياء والمرسلين\s*|أم المؤمنين\s*|الخليفة الراشد\s*|الناصر\s*|الإمام الأعظم\s*|الإمام\s*|شيخ الإسلام\s*|الحافظ\s*|عليه السلام|عليهما السلام|رضي الله عنه[ما]*|رحمه الله|ﷺ/g, '')
    .replace(/\(.*?\)/g, '')
    .trim();
  if (s.cat === 'أنبياء') {
    return cleanName === 'محمد' ? 'محمد' : `${cleanName} في الإسلام`;
  }
  return cleanName;
}

function formatUncutTextHtml(artTitle, text, wordsCount) {
  const paras = text.split(/\n+/).filter(p => p.trim().length > 2);
  return `<div class="fed-box" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
    <strong>📚 الموسوعة التاريخية الكاملة (${artTitle}) — النص كاملاً بدون أي قص</strong>
    <span class="badge">📊 ${wordsCount.toLocaleString('ar-EG')} كلمة محفوظة أوفلاين</span>
  </div>` +
  paras.map(p =>
    p.startsWith('==')
      ? `<h4 class="chapter-title">${p.replace(/=+/g, '').trim()}</h4>`
      : `<p class="story-para" style="font-size:${readerFontSize}px;">${p}</p>`
  ).join('');
}

/* =================== CLASSICAL MULTI-MILLION-WORD SEERAH ENGINE (WIKISOURCE FULL BOOKS + IDB CACHE) =================== */
const CLASSICAL_SEERAH_BOOKS = [
  {
    id: 'qisas_ibn_kathir',
    title: 'قصص الأنبياء — ابن كثير',
    ico: '🌟',
    sub: 'قصص الأنبياء كاملة من آدم إلى عيسى',
    prefixes: ['قصص الأنبياء/', 'البداية والنهاية/الجزء الأول/'],
    searchTerm: 'قصص الأنبياء',
    archiveQuery: 'قصص الأنبياء ابن كثير'
  },
  {
    id: 'seerah_ibn_hisham',
    title: 'السيرة النبوية — ابن هشام',
    ico: '🕌',
    sub: 'أجمع كتاب في السيرة النبوية الشريفة',
    prefixes: ['السيرة النبوية لابن هشام/', 'سيرة ابن هشام/'],
    searchTerm: 'السيرة النبوية لابن هشام',
    archiveQuery: 'السيرة النبوية لابن هشام'
  },
  {
    id: 'bidaya_nihaya',
    title: 'البداية والنهاية — ابن كثير',
    ico: '📜',
    sub: 'موسوعة التاريخ والأنبياء والفتوحات',
    prefixes: ['البداية والنهاية/'],
    searchTerm: 'البداية والنهاية',
    archiveQuery: 'البداية والنهاية ابن كثير'
  },
  {
    id: 'siyar_dhahabi',
    title: 'سير أعلام النبلاء — الذهبي',
    ico: '🏛️',
    sub: 'أضخم موسوعة تراجم (ملايين الكلمات)',
    prefixes: ['سير أعلام النبلاء/'],
    searchTerm: 'سير أعلام النبلاء',
    archiveQuery: 'سير أعلام النبلاء الذهبي'
  },
  {
    id: 'isaba_ibn_hajar',
    title: 'الإصابة في تمييز الصحابة',
    ico: '🛡️',
    sub: 'تراجم الصحابة الكاملة لابن حجر',
    prefixes: ['الإصابة في تمييز الصحابة/'],
    searchTerm: 'الإصابة في تمييز الصحابة',
    archiveQuery: 'الإصابة في تمييز الصحابة ابن حجر'
  },
  {
    id: 'tabaqat_ibn_saad',
    title: 'الطبقات الكبرى — ابن سعد',
    ico: '📚',
    sub: 'سيرة النبي ﷺ وطبقات الصحابة',
    prefixes: ['الطبقات الكبرى/'],
    searchTerm: 'الطبقات الكبرى',
    archiveQuery: 'الطبقات الكبرى ابن سعد'
  }
];

let activeClassicalBook = null;
let activeClassicalChapters = [];
let activeClassicalContinue = '';
let activeClassicalChapterIdx = -1;

async function wsApiJson(params) {
  const qs = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const url = `https://ar.wikisource.org/w/api.php?${qs}&format=json&origin=*`;
  const H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
  if (H) {
    try {
      const r = await H.request({ url, method: 'GET', headers: { Accept: 'application/json' }, connectTimeout: 12000, readTimeout: 15000 });
      if (r && r.status < 400 && r.data) return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    } catch (e) {}
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error('ws_http_' + res.status);
  return await res.json();
}

async function extractWikisourceIndexLinks(pageTitle) {
  const seen = new Set();
  const out = [];
  try {
    const d1 = await wsApiJson({ action: 'query', list: 'allpages', apprefix: pageTitle + '/', aplimit: '150' });
    ((d1 && d1.query && d1.query.allpages) || []).forEach(p => {
      if (p && p.title && !seen.has(p.title)) { seen.add(p.title); out.push(p.title); }
    });
  } catch (e) {}
  try {
    const d2 = await wsApiJson({ action: 'parse', page: pageTitle, prop: 'links' });
    const links = (d2 && d2.parse && d2.parse.links) ? d2.parse.links : [];
    const subFirst = [], others = [];
    links.forEach(l => {
      if (!l || l.ns !== 0 || l.exists === undefined || !l['*']) return;
      const t = l['*'];
      if (/^(تصنيف|ملف|قالب|ويكي مصدر|مؤلف):/.test(t) || t === pageTitle || seen.has(t)) return;
      seen.add(t);
      if (t.startsWith(pageTitle + '/')) subFirst.push(t);
      else others.push(t);
    });
    out.push(...subFirst, ...others);
  } catch (e) {}
  return out.slice(0, 180);
}

async function fetchWikisourceChapterExact(exactTitle) {
  const cacheKey = 'ws_' + exactTitle;
  const cached = await getCachedUncutStory(cacheKey);
  if (cached && cached.extract && (cached.words || 0) >= 120) return cached;

  let text = '';
  try {
    const d = await wsApiJson({ action: 'query', prop: 'extracts', explaintext: '1', titles: exactTitle });
    const page = d && d.query && d.query.pages ? Object.values(d.query.pages)[0] : null;
    if (page && page.extract && page.extract.trim().length > 40) text = page.extract.trim();
  } catch (e) {}

  if (!text) {
    const d = await wsApiJson({ action: 'parse', page: exactTitle, prop: 'text' });
    const rawHtml = d && d.parse && d.parse.text ? d.parse.text['*'] : '';
    if (rawHtml) {
      const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
      doc.querySelectorAll('script,style,.mw-editsection,.navbox,table.toc,.header_notes,.ws-noexport').forEach(e => e.remove());
      const parts = [];
      doc.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,dd').forEach(el => {
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (t.length > 8) parts.push(/^H[1-4]$/.test(el.tagName) ? `== ${t} ==` : t);
      });
      text = parts.join('\n\n') || (doc.body.textContent || '').trim();
    }
  }
  if (!text || text.length < 25) return null;
  const words = text.split(/\s+/).filter(Boolean).length;
  const obj = { id: cacheKey, title: exactTitle, extract: text, words };
  if (words >= 120) await saveCachedUncutStory(cacheKey, obj);
  return obj;
}

function renderClassicalSeerahBooksShelf() {
  const grid = document.getElementById('classicalSeerahBooksGrid');
  if (!grid) return;
  grid.innerHTML = CLASSICAL_SEERAH_BOOKS.map(b => `
    <div class="book-sec-card ${activeClassicalBook && activeClassicalBook.id === b.id ? 'active' : ''}" onclick="openClassicalSeerahBook('${b.id}')">
      <div class="sec-top">
        <span class="sec-ico">${b.ico}</span>
        <span class="badge">موسوعة كاملة</span>
      </div>
      <div class="sec-title">${b.title}</div>
      <div class="sec-sub">${b.sub}</div>
    </div>
  `).join('');
}

window.openClassicalSeerahBook = async function(bookId, loadMore = false) {
  const book = CLASSICAL_SEERAH_BOOKS.find(b => b.id === bookId);
  if (!book) return;
  const box = document.getElementById('classicalBookBrowser');
  if (!box) return;
  box.style.display = 'block';

  if (!loadMore) {
    activeClassicalBook = book;
    activeClassicalChapters = [];
    activeClassicalContinue = '';
    renderClassicalSeerahBooksShelf();
    box.innerHTML = `<div class="loader">⏳ جاري جلب فهرس فصول «${book.title}» الكاملة...</div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  try {
    let foundPrefix = book._activePrefix || '';
    let pages = [];
    let nextCont = '';

    const prefixesToTry = foundPrefix ? [foundPrefix] : book.prefixes;
    for (const pref of prefixesToTry) {
      const params = { action: 'query', list: 'allpages', apprefix: pref, aplimit: '100' };
      if (loadMore && activeClassicalContinue) params.apcontinue = activeClassicalContinue;
      const d = await wsApiJson(params);
      const list = (d && d.query && d.query.allpages) ? d.query.allpages : [];
      if (list.length) {
        book._activePrefix = pref;
        pages = list.map(p => p.title);
        nextCont = (d && d.continue && d.continue.apcontinue) ? d.continue.apcontinue : '';
        break;
      }
    }

    // If prefix list is small or empty, parse the book's main index page to get ALL real chapters!
    if (pages.length < 10 && !loadMore) {
      const idxLinks = await extractWikisourceIndexLinks(book.searchTerm);
      if (idxLinks.length > pages.length) {
        pages = idxLinks;
      } else if (!pages.length) {
        const d = await wsApiJson({ action: 'query', list: 'search', srsearch: `intitle:"${book.searchTerm}"`, srlimit: '50' });
        pages = ((d && d.query && d.query.search) || []).map(x => x.title);
      }
    }

    if (!pages.length && !activeClassicalChapters.length) {
      box.innerHTML = `<div class="loader">⚠️ تعذّر جلب فهرس «${book.title}» حالياً — تأكد من اتصال الإنترنت.</div>`;
      return;
    }

    activeClassicalChapters = activeClassicalChapters.concat(pages);
    activeClassicalContinue = nextCont;
    renderClassicalBookChaptersList();
  } catch (e) {
    box.innerHTML = `<div class="loader">⚠️ تعذّر الاتصال لجلب فصول «${book.title}» — تحقق من الإنترنت وأعد المحاولة.</div>`;
  }
};

function renderClassicalBookChaptersList() {
  const box = document.getElementById('classicalBookBrowser');
  const book = activeClassicalBook;
  if (!box || !book) return;
  const filterInp = document.getElementById('classicalChapterFilterInp');
  const q = normalizeAr(filterInp ? filterInp.value : '');
  const list = q
    ? activeClassicalChapters.map((t, i) => ({ t, i })).filter(x => normalizeAr(x.t).includes(q))
    : activeClassicalChapters.map((t, i) => ({ t, i }));

  const pref = book._activePrefix || '';
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
      <strong style="color:var(--gold);">${book.ico} ${book.title} (${activeClassicalChapters.length} فصلاً${activeClassicalContinue ? '+' : ''})</strong>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-gold" id="dlBookOfflineBtn" onclick="downloadClassicalBookBatchOffline()">📥 حفظ الفصول أوفلاين</button>
        <button type="button" class="btn btn-sm btn-outline" onclick="switchTab('books');quickSearchBook('${escapeJs(book.archiveQuery || book.searchTerm)}')">📄 نسخ PDF كاملة</button>
        <button type="button" class="btn btn-sm btn-outline" onclick="document.getElementById('classicalBookBrowser').style.display='none';activeClassicalBook=null;renderClassicalSeerahBooksShelf();">✕ إغلاق</button>
      </div>
    </div>
    <div id="dlBookProgressWrap" style="display:none;margin-bottom:8px;">
      <div class="progress-track"><div id="dlBookProgressFill" class="progress-fill" style="width:0%;"></div></div>
      <div class="meta" id="dlBookProgressText"></div>
    </div>
    <div class="search-row" style="margin-bottom:8px;">
      <input id="classicalChapterFilterInp" class="input" type="text" value="${(filterInp && filterInp.value || '').replace(/"/g, '&quot;')}" placeholder="ابحث داخل فصول ${book.title} (مثال: بدر، عمر، موسى، يوسف)..." oninput="renderClassicalBookChaptersList()" />
    </div>
    <div style="max-height:310px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;padding:2px;">
      ${list.slice(0, 120).map(({ t, i }) => {
        const shortName = pref && t.startsWith(pref) ? t.slice(pref.length) : t;
        return `<button type="button" class="chip" style="text-align:right;white-space:normal;border-radius:10px;padding:8px 10px;" onclick="openClassicalChapterReader(${i})">📖 ${shortName || t}</button>`;
      }).join('') || '<div class="meta">لا يوجد فصل مطابق لهذا البحث.</div>'}
    </div>
    ${activeClassicalContinue ? `<div style="text-align:center;margin-top:10px;"><button type="button" class="btn btn-sm btn-outline" onclick="openClassicalSeerahBook('${book.id}', true)">➕ تحميل 100 فصل إضافي من الكتاب</button></div>` : ''}
  `;
}

window.openClassicalChapterReader = async function(idx, customTitleList) {
  const list = customTitleList || activeClassicalChapters;
  const exactTitle = list[idx];
  if (!exactTitle) return;
  activeClassicalChapterIdx = idx;

  const shortTitle = exactTitle.includes('/') ? exactTitle.split('/').slice(1).join(' — ') : exactTitle;
  const rootBookName = exactTitle.includes('/') ? exactTitle.split('/')[0] : shortTitle;
  document.getElementById('modalTitle').textContent = '📖 ' + shortTitle;
  document.getElementById('modalToolbar').style.display = 'flex';
  const body = document.getElementById('modalBody');
  body.innerHTML = '<div class="loader">⏳ جاري تحميل النص الكامل للفصل داخل قارئ «منارة»...</div>';
  openModal('readerModal');

  try {
    const ch = await fetchWikisourceChapterExact(exactTitle);
    const looksLikeIndex = !ch || ch.words < 140 || (/الجزء الأول/.test(ch.extract) && /الجزء الثاني/.test(ch.extract) && ch.words < 450);

    if (looksLikeIndex) {
      const subLinks = await extractWikisourceIndexLinks(exactTitle);
      if (subLinks.length) {
        activeClassicalChapters = subLinks;
        body.innerHTML = `
          <div class="fed-box" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <strong style="color:var(--gold);">📑 أجزاء وفصول «${shortTitle}» (${subLinks.length} قسماً — اضغط للقراءة):</strong>
            <button type="button" class="btn btn-sm btn-gold" onclick="openBookDirectPdf('${escapeJs(rootBookName)}', '')">📄 افتح الكتاب PDF كامل</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;">
            ${subLinks.map((t, i) => `<button type="button" class="chip" style="text-align:right;white-space:normal;border-radius:10px;padding:9px 11px;" onclick="openClassicalChapterReader(${i})">📖 ${t.includes('/') ? t.split('/').slice(1).join(' — ') : t}</button>`).join('')}
          </div>`;
        body.scrollTop = 0;
        return;
      }
      if (!ch) {
        body.innerHTML = `<div class="fed-box" style="text-align:center;">
          <p class="meta" style="margin-bottom:10px;">⚠️ هذه الصفحة عبارة عن فهرس في المصدر النصي — افتح الكتاب كاملاً بصيغة PDF:</p>
          <button type="button" class="btn btn-sm btn-gold" onclick="openBookDirectPdf('${escapeJs(rootBookName)}', '')">📄 افتح الكتاب PDF الآن</button>
        </div>`;
        return;
      }
    }

    const navBar = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px dashed var(--border);">
        <span class="badge">📊 ${ch.words.toLocaleString('ar-EG')} كلمة • محفوظ أوفلاين</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-outline" onclick="openBookDirectPdf('${escapeJs(rootBookName)}', '')">📄 نسخة PDF</button>
          ${idx > 0 ? `<button type="button" class="btn btn-sm btn-outline" onclick="openClassicalChapterReader(${idx - 1})">➡️ السابق</button>` : ''}
          ${idx + 1 < list.length ? `<button type="button" class="btn btn-sm btn-gold" onclick="openClassicalChapterReader(${idx + 1})">التالي ⬅️</button>` : ''}
        </div>
      </div>`;
    const paras = ch.extract.split(/\n+/).filter(p => p.trim().length > 2);
    body.innerHTML = navBar +
      paras.map(p => p.startsWith('==')
        ? `<h4 class="chapter-title">${p.replace(/=+/g, '').trim()}</h4>`
        : `<p class="story-para" style="font-size:${readerFontSize}px;">${p}</p>`
      ).join('') +
      `<div style="margin-top:16px;padding-top:12px;border-top:1px dashed var(--border);display:flex;justify-content:space-between;gap:8px;">
        ${idx > 0 ? `<button type="button" class="btn btn-sm btn-outline" onclick="openClassicalChapterReader(${idx - 1})">➡️ الفصل السابق</button>` : '<span></span>'}
        ${idx + 1 < list.length ? `<button type="button" class="btn btn-sm btn-gold" onclick="openClassicalChapterReader(${idx + 1})">الفصل التالي ⬅️</button>` : '<span></span>'}
      </div>`;
    body.scrollTop = 0;
    document.getElementById('modalSaveBtn').onclick = () => saveItem('فصل سيرة', shortTitle, ch.extract.slice(0, 15000));
  } catch (e) {
    body.innerHTML = '<div class="loader">⚠️ تعذّر تحميل الفصل حالياً — تأكد من اتصال الإنترنت.</div>';
  }
};

window.downloadClassicalBookBatchOffline = async function() {
  if (!navigator.onLine) return alert('⚠️ يلزم اتصال بالإنترنت (يفضّل Wi-Fi) لتحميل فصول الكتاب أوفلاين.');
  const btn = document.getElementById('dlBookOfflineBtn');
  const wrap = document.getElementById('dlBookProgressWrap');
  const fill = document.getElementById('dlBookProgressFill');
  const txt = document.getElementById('dlBookProgressText');
  const targets = activeClassicalChapters.slice(0, 80);
  if (!targets.length) return;
  if (btn) btn.disabled = true;
  if (wrap) wrap.style.display = 'block';
  let done = 0, wordsSum = 0;
  // Fetch in batches of 4 for fast download
  for (let i = 0; i < targets.length; i += 4) {
    const batch = targets.slice(i, i + 4);
    const res = await Promise.allSettled(batch.map(t => fetchWikisourceChapterExact(t)));
    res.forEach(r => { if (r.status === 'fulfilled' && r.value) wordsSum += (r.value.words || 0); });
    done += batch.length;
    const pct = Math.round((done / targets.length) * 100);
    if (fill) fill.style.width = pct + '%';
    if (txt) txt.textContent = `⏳ تم حفظ ${done} من ${targets.length} فصلاً أوفلاين (${pct}%) • ~${wordsSum.toLocaleString('ar-EG')} كلمة`;
  }
  if (btn) { btn.disabled = false; btn.textContent = '✅ تم الحفظ أوفلاين'; }
  if (txt) txt.textContent = `🎉 تم حفظ ${done} فصلاً (~${wordsSum.toLocaleString('ar-EG')} كلمة) للقراءة بدون نت!`;
  updateUncutCacheStatsUI();
};

async function searchClassicalChaptersForTopic(topicName) {
  const clean = topicName.replace(/^\d+\.\s*/, '').replace(/نبي الله\s*|خاتم الأنبياء والمرسلين\s*|عليه السلام|رضي الله عنه[ما]*|رحمه الله|ﷺ/g, '').replace(/\(.*?\)/g, '').trim();
  const q = `"${clean}" (قصص الأنبياء OR السيرة النبوية OR البداية والنهاية OR سير أعلام النبلاء OR الإصابة OR الطبقات الكبرى)`;
  const d = await wsApiJson({ action: 'query', list: 'search', srsearch: q, srlimit: '25' });
  return ((d && d.query && d.query.search) || []).map(x => x.title);
}

/* ---- Single Clean Unified Story Reader (ZERO "Two Pages" Duplication!) ---- */
async function openStoryReader(id) {
  const baseStories = (typeof STORIES_DB !== 'undefined') ? STORIES_DB : [];
  const custom = JSON.parse(localStorage.getItem('manarah_custom_stories') || '[]');
  const s = [...custom, ...baseStories].find(x => x.id === id);
  if (!s) return;

  const wikiQuery = getStoryWikiQuery(s);

  let metaHtml = '';
  if (s.meta) {
    metaHtml = `
      <div class="prophet-meta-card">
        <div style="font-weight:800;color:var(--gold);font-size:0.96rem;">📋 بطاقة التعريف — ${s.title}</div>
        <div class="prophet-meta-grid">
          <div class="prophet-meta-item"><b>🏷️ اللقب والصفة</b>${s.meta.nick}</div>
          <div class="prophet-meta-item"><b>📍 القوم / المكان</b>${s.meta.people}</div>
          <div class="prophet-meta-item"><b>📖 الذكر والتوثيق</b>${s.meta.mentions}</div>
          <div class="prophet-meta-item"><b>📜 الرسالة / المصدر</b>${s.meta.scripture}</div>
          <div class="prophet-meta-item"><b>✨ أبرز الآيات والأحداث</b>${s.meta.miracles}</div>
          <div class="prophet-meta-item"><b>🌳 النسب / القيادة</b>${s.meta.lineage}</div>
        </div>
        <div class="prophet-meta-item" style="margin-top:8px;"><b>💡 أبرز الدروس والعبر</b>${s.meta.lessons}</div>
      </div>`;
  }

  document.getElementById('modalTitle').textContent = s.title;
  document.getElementById('modalToolbar').style.display = 'flex';
  const body = document.getElementById('modalBody');
  body.innerHTML =
    metaHtml +
    `<div id="storyClassicalChaptersBox" class="fed-box" style="margin-bottom:14px;">
       <div class="meta">⏳ جاري جلب الفصول الكاملة من أمهات كتب السيرة (قصص الأنبياء، ابن هشام، البداية والنهاية، سير أعلام النبلاء)...</div>
     </div>` +
    `<div id="storyMainBody">${s.chapters.map(c => `<h4 class="chapter-title">${c.h}</h4><p class="story-para" style="font-size:${readerFontSize}px;">${c.p}</p>`).join('')}</div>`;

  document.getElementById('modalSaveBtn').onclick = () => {
    const mainTxt = (document.getElementById('storyMainBody') && document.getElementById('storyMainBody').innerText) || '';
    saveItem('سيرة وقصة', s.title, mainTxt.slice(0, 15000));
  };
  openModal('readerModal');
  body.scrollTop = 0;

  // 1) Replace short summary cleanly with cached/live full article (single page, never stacked twice!)
  const mainEl = document.getElementById('storyMainBody');
  const cached = await getCachedUncutStory(s.id);
  if (cached && cached.extract && cached.words > 350 && mainEl) {
    mainEl.innerHTML = formatUncutTextHtml(cached.title, cached.extract, cached.words);
  } else if (navigator.onLine) {
    fetchInAppWikiFullArticle(wikiQuery).then(async art => {
      if (art && art.extract) {
        const w = art.extract.trim().split(/\s+/).length;
        await saveCachedUncutStory(s.id, { id: s.id, title: art.title, extract: art.extract, words: w });
        const curMain = document.getElementById('storyMainBody');
        if (curMain && w > 350) curMain.innerHTML = formatUncutTextHtml(art.title, art.extract, w);
      }
    }).catch(() => {});
  }

  // 2) Load ALL matching full classical chapters from Ibn Kathir / Ibn Hisham / Dhahabi!
  const chBox = document.getElementById('storyClassicalChaptersBox');
  if (chBox && navigator.onLine) {
    searchClassicalChaptersForTopic(s.title).then(titles => {
      if (!titles.length) { chBox.style.display = 'none'; return; }
      activeClassicalChapters = titles;
      chBox.innerHTML = `
        <strong style="color:var(--gold);display:block;margin-bottom:6px;">📚 فصول السيرة المطوّلة في أمهات الكتب (${titles.length} فصلاً كاملاً — اضغط للقراءة):</strong>
        <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:190px;overflow-y:auto;">
          ${titles.map((t, i) => `<button type="button" class="chip" style="white-space:normal;text-align:right;border-radius:10px;" onclick="openClassicalChapterReader(${i})">📖 ${t.replace(/\//g, ' — ')}</button>`).join('')}
        </div>`;
    }).catch(() => { if (chBox) chBox.style.display = 'none'; });
  } else if (chBox) {
    chBox.style.display = 'none';
  }
}

setTimeout(() => {
  renderClassicalSeerahBooksShelf();
  if (typeof updateUncutCacheStatsUI === 'function') updateUncutCacheStatsUI();
}, 800);

function changeReaderFont(delta) {
  readerFontSize = Math.min(30, Math.max(15, readerFontSize + delta));
  document.querySelectorAll('.story-para').forEach(p => p.style.fontSize = readerFontSize + 'px');
}
function setReaderTheme(t) {
  document.getElementById('readerBox').classList.toggle('sepia', t === 'sepia');
}

async function generateCustomStory() {
  const name = document.getElementById('customStoryInput').value.trim();
  if (!name) return;
  const qNorm = normalizeAr(name);
  const baseStories = (typeof STORIES_DB !== 'undefined') ? STORIES_DB : [];
  const custom = JSON.parse(localStorage.getItem('manarah_custom_stories') || '[]');
  const all = [...custom, ...baseStories];

  const localMatch = all.find(s => normalizeAr(s.title).includes(qNorm) || normalizeAr(s.sub).includes(qNorm));
  if (localMatch) {
    openStoryReader(localMatch.id);
    return;
  }

  document.getElementById('modalTitle').textContent = '📚 نتائج السيرة في أمهات الكتب: ' + name;
  document.getElementById('modalToolbar').style.display = 'flex';
  const body = document.getElementById('modalBody');
  body.innerHTML = '<div class="loader">⏳ جاري البحث في أمهات كتب السيرة والتراجم (البداية والنهاية، سير أعلام النبلاء، ابن هشام، قصص الأنبياء)...</div>';
  openModal('readerModal');

  try {
    const [titles, art] = await Promise.all([
      searchClassicalChaptersForTopic(name).catch(() => []),
      fetchInAppWikiFullArticle(name).catch(() => null)
    ]);

    let outHtml = '';
    if (titles.length) {
      activeClassicalChapters = titles;
      outHtml += `
        <div class="fed-box" style="margin-bottom:14px;">
          <strong style="color:var(--gold);display:block;margin-bottom:8px;">🏛️ الفصول المطابقة في أمهات كتب السيرة (${titles.length} فصلاً كاملاً):</strong>
          <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:240px;overflow-y:auto;">
            ${titles.map((t, i) => `<button type="button" class="chip" style="white-space:normal;text-align:right;border-radius:10px;" onclick="openClassicalChapterReader(${i})">📖 ${t.replace(/\//g, ' — ')}</button>`).join('')}
          </div>
        </div>`;
    }
    if (art && art.extract) {
      const w = art.extract.trim().split(/\s+/).length;
      outHtml += formatUncutTextHtml(art.title, art.extract, w);
      document.getElementById('modalSaveBtn').onclick = () => saveItem('سيرة وقصة', art.title, art.extract.slice(0, 15000));
    }
    if (!outHtml) {
      outHtml = '<div class="loader">⚠️ لم يُعثر على سيرة مطابقة — جرّب كتابة الاسم بشكل أوضح (مثال: خالد بن الوليد، معاوية، غزوة مؤتة).</div>';
    }
    body.innerHTML = outHtml;
  } catch (e) {
    body.innerHTML = '<div class="loader">⚠️ تعذّر البحث حالياً — تأكد من اتصال الإنترنت.</div>';
  }
}

/* =================== 7. AZKAR & 99 NAMES =================== */
let activeAzkarSubCat = 'sabah';
let azkarAudioSeqRunning = false;

function switchAzkarSub(sub, btn) {
  activeAzkarSubCat = sub;
  if (typeof window.stopAzkarAudio === 'function') window.stopAzkarAudio();
  document.querySelectorAll('#azkarCatChips .chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const box = document.getElementById('azkarContainer');
  const audioBar = document.getElementById('azkarAudioBar');
  if (sub === 'names') {
    if (audioBar) audioBar.style.display = 'none';
    const names = (typeof NAMES_99_DB !== 'undefined') ? NAMES_99_DB : [];
    box.innerHTML = `<div class="names-grid">` +
      names.map(([n, m], i) => `
        <div class="item-card" style="text-align:center;padding:12px;">
          <span class="badge" style="margin:0 auto;">${i + 1}</span>
          <h3 style="font-family:'Amiri',serif;font-size:1.38rem;margin:4px 0;">${n}</h3>
          <p class="meta" style="font-size:0.78rem;">${m}</p>
          <button type="button" class="btn btn-sm btn-outline" style="margin-top:6px;" onclick="speakArabicPhrase('${escapeJs(n + '، ' + m)}')">🔊 استماع</button>
        </div>
      `).join('') + `</div>`;
    return;
  }
  if (audioBar) audioBar.style.display = 'block';
  const mp3Btn = document.getElementById('azkarMp3Btn');
  if (mp3Btn) mp3Btn.style.display = (sub === 'sabah' || sub === 'masaa' || sub === 'sleep') ? 'inline-flex' : 'none';

  const items = (typeof AZKAR_DB !== 'undefined' && AZKAR_DB[sub]) ? AZKAR_DB[sub] : [];
  box.innerHTML = items.map((z, idx) => `
    <div class="zikr-card" id="zikrCard_${idx}">
      <div class="hadith-text" style="margin:0;">${z.t}</div>
      <div style="display:flex;gap:6px;margin-top:10px;align-items:center;">
        <button class="zikr-btn" style="margin-top:0;flex:1;" data-left="${z.n}" onclick="countZikr(this)">المتبقي: ${z.n}</button>
        <button type="button" class="btn btn-outline btn-sm" style="padding:10px 12px;" onclick="speakSingleZikr(${idx})">🔊 استمع</button>
        <button type="button" class="btn btn-outline btn-sm" style="padding:10px 10px;" onclick="copyText('${escapeJs(z.t)}')">📋</button>
      </div>
    </div>
  `).join('');
}

function countZikr(btn) {
  let left = parseInt(btn.dataset.left, 10);
  if (left <= 0) return;
  left--;
  btn.dataset.left = left;
  if (left === 0) {
    btn.textContent = '✅ تم بحمد الله';
    btn.classList.add('done');
    if (navigator.vibrate) navigator.vibrate([35, 30, 50]);
  } else {
    btn.textContent = 'المتبقي: ' + left;
    if (navigator.vibrate) navigator.vibrate(15);
  }
}

/* =================== 8. TOOLS & EXPANDABLE OFFLINE DB =================== */
(function initToolsTab() {
  const $ = id => document.getElementById(id);
  const getJson = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); });

  // Ayah of the Day
  const dayNum = Math.floor(Date.now() / 864e5) % 6236 + 1;
  getJson(`https://api.alquran.cloud/v1/ayah/${dayNum}/quran-uthmani`)
    .then(d => {
      $('dayAya').textContent = `﴿${d.data.text}﴾`;
      $('dayRef').textContent = `${d.data.surah.name} — آية ${d.data.numberInSurah}`;
      if ($('homeAyaText')) $('homeAyaText').textContent = `﴿${d.data.text}﴾`;
      if ($('homeAyaRef')) $('homeAyaRef').textContent = `${d.data.surah.name} — آية ${d.data.numberInSurah}`;
    })
    .catch(() => {
      $('dayAya').textContent = '﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾';
      $('dayRef').textContent = 'سورة الرعد — آية 28';
      if ($('homeAyaText')) $('homeAyaText').textContent = '﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾';
      if ($('homeAyaRef')) $('homeAyaRef').textContent = 'سورة الرعد — آية 28';
    });

  // Prayer Times Renderer & Multi-Day Calendar Cache
  const PRAYER_KEYS = [
    ['Fajr', 'الفجر'],
    ['Dhuhr', 'الظهر'],
    ['Asr', 'العصر'],
    ['Maghrib', 'المغرب'],
    ['Isha', 'العشاء']
  ];

  function getLocalNotifPlugin() {
    return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications
      ? window.Capacitor.Plugins.LocalNotifications
      : null;
  }

  function updateNotifModeBadge() {
    const badge = $('notifModeBadge');
    if (!badge) return;
    if (getLocalNotifPlugin()) {
      badge.textContent = '✅ إشعارات أندرويد المحلية مفعّلة (يعمل والتطبيق مغلق)';
    } else {
      badge.textContent = '🌐 وضع المتصفح (يعمل والتطبيق مفتوح • لوضع الخلفية ثبّت الـ APK)';
    }
  }
  updateNotifModeBadge();

  function renderPrayerResult(d) {
    const h = d.date.hijri, t = d.timings;
    window.prayerTimes = t;
    localStorage.setItem('manarah_last_timings', JSON.stringify(t));
    const labels = [['Fajr', 'الفجر'], ['Sunrise', 'الشروق'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
    $('ptOut').innerHTML =
      `<div style="font-weight:800;color:var(--gold);margin-top:6px;">📅 ${h.day} ${h.month.ar} ${h.year} هـ</div>` +
      `<div class="prayer-grid">` +
      labels.map(([k, a]) => `<div class="prayer-cell">${a}<b>${formatTime12(t[k])}</b></div>`).join('') +
      `</div>`;
    if (typeof window.syncHomePrayerDashboard === 'function') window.syncHomePrayerDashboard(d);
  }

  async function fetchPrayerCalendarByCity(city, country) {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth() + 1;
    try {
      const res = await getJson(`https://api.aladhan.com/v1/calendarByCity/${y}/${m}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}`);
      window.prayerMonthCalendar = res.data || null;
      if (window.prayerMonthCalendar) localStorage.setItem('manarah_month_cal', JSON.stringify(window.prayerMonthCalendar));
    } catch (e) {}
  }

  async function fetchPrayerCalendarByCoords(lat, lon) {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth() + 1;
    try {
      const res = await getJson(`https://api.aladhan.com/v1/calendar/${y}/${m}?latitude=${lat}&longitude=${lon}`);
      window.prayerMonthCalendar = res.data || null;
      if (window.prayerMonthCalendar) localStorage.setItem('manarah_month_cal', JSON.stringify(window.prayerMonthCalendar));
    } catch (e) {}
  }

  // Restore saved city/country & cached timings
  const savedLoc = JSON.parse(localStorage.getItem('manarah_prayer_loc') || 'null');
  if (savedLoc && savedLoc.city) $('city').value = savedLoc.city;
  if (savedLoc && savedLoc.country) $('country').value = savedLoc.country;
  try {
    const cachedT = JSON.parse(localStorage.getItem('manarah_last_timings') || 'null');
    if (cachedT) window.prayerTimes = cachedT;
    const cachedCal = JSON.parse(localStorage.getItem('manarah_month_cal') || 'null');
    if (cachedCal) window.prayerMonthCalendar = cachedCal;
  } catch (e) {}

  $('ptBtn').onclick = async () => {
    const city = $('city').value.trim() || 'Cairo';
    const country = $('country').value.trim() || 'Egypt';
    localStorage.setItem('manarah_prayer_loc', JSON.stringify({ mode: 'city', city, country }));
    $('ptOut').textContent = '⏳ جارٍ جلب المواقيت…';
    try {
      const res = await getJson(`https://api.aladhan.com/v1/timingsByCity/${getAladhanDateStrNow()}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}${/egypt|مصر/i.test(country)?'&method=5':''}`);
      renderPrayerResult(res.data);
      await fetchPrayerCalendarByCity(city, country);
      if (localStorage.getItem('manarah_adhan_enabled') === '1') {
        scheduleAllBackgroundNotifications(true);
      }
    } catch (e) {
      $('ptOut').textContent = '⚠️ تعذّر جلب المواقيت، راجع اسم المدينة والاتصال.';
    }
  };

  $('ptGpsBtn').onclick = () => {
    if (!navigator.geolocation) return ($('ptOut').textContent = '⚠️ الموقع غير مدعوم.');
    $('ptOut').textContent = '⏳ جارٍ تحديد موقعك وجلب المواقيت…';
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        localStorage.setItem('manarah_prayer_loc', JSON.stringify({ mode: 'gps', lat: coords.latitude, lon: coords.longitude }));
        try {
          const res = await getJson(`https://api.aladhan.com/v1/timings/${getAladhanDateStrNow()}?latitude=${coords.latitude}&longitude=${coords.longitude}`);
          renderPrayerResult(res.data);
          await fetchPrayerCalendarByCoords(coords.latitude, coords.longitude);
          if (localStorage.getItem('manarah_adhan_enabled') === '1') {
            scheduleAllBackgroundNotifications(true);
          }
        } catch (e) {
          $('ptOut').textContent = '⚠️ تعذّر جلب المواقيت من الخادم.';
        }
      },
      () => $('ptOut').textContent = '⚠️ اسمح بالوصول إلى الموقع (GPS) ثم أعد المحاولة.'
    );
  };

  // Pro Smart Tasbih (Daily Auto-Reset + High Score + Custom Wird + Full Reset)
  function tasTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  let tasState = JSON.parse(localStorage.getItem('manarah_pro_tasbih') || '{"idx":0,"count":0,"rounds":0,"total":0,"target":100,"today":0,"highScore":0,"date":""}');
  if (!tasState.date) tasState.date = tasTodayKey();
  if (typeof tasState.today !== 'number') tasState.today = tasState.count || 0;
  if (typeof tasState.highScore !== 'number') tasState.highScore = tasState.today || 0;

  function ensureTasbihDayFresh() {
    const todayStr = tasTodayKey();
    if (tasState.date !== todayStr) {
      if ((tasState.today || 0) > (tasState.highScore || 0)) tasState.highScore = tasState.today;
      tasState.today = 0;
      tasState.count = 0;
      tasState.rounds = 0;
      tasState.date = todayStr;
    }
  }
  ensureTasbihDayFresh();

  const baseTasPresets = (typeof TASBIH_PRESETS_DB !== 'undefined') ? [...TASBIH_PRESETS_DB] : [{text:'سبحان الله',target:33}];
  let customTasPresets = [];
  try { customTasPresets = JSON.parse(localStorage.getItem('manarah_custom_wirds') || '[]'); } catch (e) {}
  let tasPresets = [...customTasPresets, ...baseTasPresets];

  function populateTasbihSelect() {
    $('tasPresetSel').innerHTML = tasPresets.map((p, i) => `<option value="${i}">${p.custom ? '⭐ ' : ''}${p.text.slice(0, 48)}</option>`).join('');
    if (tasState.idx >= tasPresets.length) tasState.idx = 0;
    $('tasPresetSel').value = String(tasState.idx || 0);
  }
  populateTasbihSelect();
  $('tasTargetSel').value = String(tasState.target !== undefined ? tasState.target : 100);

  window.addCustomTasbihWird = function() {
    const inp = $('tasCustomInp');
    const txt = (inp && inp.value || '').trim();
    if (!txt) return;
    const tgt = parseInt($('tasTargetSel').value || '100', 10) || 100;
    customTasPresets.unshift({ text: txt, target: tgt, custom: true });
    localStorage.setItem('manarah_custom_wirds', JSON.stringify(customTasPresets.slice(0, 40)));
    tasPresets = [...customTasPresets, ...baseTasPresets];
    tasState.idx = 0;
    tasState.count = 0;
    populateTasbihSelect();
    if (inp) inp.value = '';
    updateTasbihUI();
  };

  window.updateTasbihUI = function() {
    ensureTasbihDayFresh();
    const idx = parseInt($('tasPresetSel').value || '0', 10);
    const target = parseInt($('tasTargetSel').value || '0', 10);
    tasState.idx = idx;
    tasState.target = target;
    if ((tasState.today || 0) > (tasState.highScore || 0)) tasState.highScore = tasState.today;
    $('tasActiveText').textContent = (tasPresets[idx] || tasPresets[0]).text;
    $('tas').textContent = tasState.count;
    const pct = target > 0 ? Math.min(100, Math.round((tasState.count / target) * 100)) : 100;
    $('tasProgressFill').style.width = pct + '%';
    if ($('tasTodayBadge')) $('tasTodayBadge').textContent = `📅 اليوم: ${tasState.today}`;
    if ($('tasHighScoreBadge')) $('tasHighScoreBadge').textContent = `🏆 أعلى رقم يومي: ${tasState.highScore}`;
    $('tasStatsLine').textContent = `الدورة: ${tasState.count}${target > 0 ? ' / ' + target : ''} • الجولات: ${tasState.rounds} • الإجمالي الكلي: ${tasState.total}`;
    localStorage.setItem('manarah_pro_tasbih', JSON.stringify(tasState));
  };

  window.onTasbihPresetChange = function() {
    const idx = parseInt($('tasPresetSel').value || '0', 10);
    tasState.count = 0;
    const defT = (tasPresets[idx] && tasPresets[idx].target) ? tasPresets[idx].target : 33;
    $('tasTargetSel').value = String(defT);
    updateTasbihUI();
  };

  $('tas').onclick = () => {
    ensureTasbihDayFresh();
    const target = parseInt($('tasTargetSel').value || '0', 10);
    tasState.count++;
    tasState.today++;
    tasState.total++;
    if (tasState.today > tasState.highScore) tasState.highScore = tasState.today;
    const vib = $('tasVibChk').checked && navigator.vibrate;
    if (target > 0 && tasState.count >= target) {
      tasState.rounds++;
      if (vib) navigator.vibrate([60, 45, 90]);
      tasState.count = 0;
    } else if (vib) {
      navigator.vibrate(22);
    }
    updateTasbihUI();
  };

  $('tasR').onclick = () => { tasState.count = 0; updateTasbihUI(); };
  if ($('tasResetDay')) {
    $('tasResetDay').onclick = () => {
      tasState.count = 0;
      tasState.rounds = 0;
      tasState.today = 0;
      updateTasbihUI();
    };
  }
  if ($('tasResetAll')) {
    $('tasResetAll').onclick = () => {
      if (!confirm('هل تريد تصفير عداد اليوم والإجمالي الكلي؟ (سيُحفظ أعلى رقم قياسي)')) return;
      tasState.count = 0;
      tasState.rounds = 0;
      tasState.today = 0;
      tasState.total = 0;
      updateTasbihUI();
    };
  }
  updateTasbihUI();

  // Comprehensive Zakat Calculator (Cash + Gold 24/21/18 - Debts)
  $('zBtn').onclick = () => {
    const cash = Math.max(0, +$('zM').value || 0);
    const g24 = Math.max(0, +$('zGold24').value || 0);
    const g21 = Math.max(0, +$('zGold21').value || 0);
    const g18 = Math.max(0, +$('zGold18').value || 0);
    const price24 = Math.max(0, +$('zG').value || 0);
    const debt = Math.max(0, +$('zDebt').value || 0);
    if (!(price24 > 0)) {
      $('zOut').textContent = '⚠️ أدخل سعر جرام الذهب عيار 24 اليوم لحساب النصاب بدقة.';
      return;
    }
    const pureGoldGrams = g24 + (g21 * 21 / 24) + (g18 * 18 / 24);
    const goldVal = pureGoldGrams * price24;
    const netWealth = Math.max(0, cash + goldVal - debt);
    const nisab = 85 * price24;
    if (netWealth >= nisab) {
      const zakat = netWealth * 0.025;
      $('zOut').innerHTML =
        `✅ إجمالي الوعاء الزكوي بعد خصم الديون: <strong>${Math.round(netWealth).toLocaleString('ar-EG')}</strong><br>` +
        `📌 النصاب الشرعي (85 جم عيار 24): ${Math.round(nisab).toLocaleString('ar-EG')}<br>` +
        `💰 <span style="color:var(--gold);font-size:1.05rem;">الزكاة الواجبة (2.5%): ${Math.round(zakat).toLocaleString('ar-EG')}</span>`;
    } else {
      $('zOut').innerHTML = `ℹ️ صافي المال (${Math.round(netWealth).toLocaleString('ar-EG')}) أقل من النصاب الشرعي (${Math.round(nisab).toLocaleString('ar-EG')}) فلا زكاة واجبة عليه.`;
    }
  };

  // =================== MAXIMUM-PRECISION QIBLA ENGINE v9.1.5 (9-DOF FUSION + MEDIAN-5 + GPS WATCH + GLOBAL WMM + DRAGGABLE SATELLITE PIN) ===================
  const KAABA_LAT = 21.422487;
  const KAABA_LON = 39.826206;

  let qiblaLat = null;
  let qiblaLon = null;
  let qiblaBearing = 136.0;
  let qiblaDistKm = 0;
  let qiblaDeclination = parseFloat(localStorage.getItem('manarah_qibla_decl') || '0') || 0;
  let compassListening = false;
  let gotAbsoluteSensor = false;
  let gotFusionSensor = false;
  let smoothHeading = null;
  let cumulativeDialAngle = 0;
  let wasAlignedLock = false;
  let medianBuffer = [];
  let recentHeadings = [];
  let activeQiblaMode = 'compass';
  let qiblaLeafletMap = null;
  let qiblaMapSatMode = true;
  let qiblaTileLayer = null;
  let qiblaMapGroup = null;
  let gpsWatchId = null;
  let bestGpsAccuracy = 99999;

  (function initQiblaDialTicks() {
    const g = $('qiblaTicksGroup');
    if (!g) return;
    let html = '';
    for (let deg = 0; deg < 360; deg += 5) {
      const major = deg % 30 === 0;
      const med = deg % 15 === 0;
      const r1 = major ? 84 : (med ? 88 : 92);
      const r2 = 97;
      const rad = (deg - 90) * Math.PI / 180;
      const x1 = (110 + r1 * Math.cos(rad)).toFixed(1);
      const y1 = (110 + r1 * Math.sin(rad)).toFixed(1);
      const x2 = (110 + r2 * Math.cos(rad)).toFixed(1);
      const y2 = (110 + r2 * Math.sin(rad)).toFixed(1);
      html += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${deg === 0 ? '#DC2626' : (major ? 'var(--gold)' : 'var(--border)')}" stroke-width="${major ? 2.3 : (med ? 1.4 : 0.8)}"/>`;
    }
    g.innerHTML = html;
  })();

  function playQiblaLockChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1318.5, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.26);
    } catch (e) {}
  }

  // Regional WMM-2025 Magnetic Declination Lookup (degrees East positive, West negative)
  function estimateRegionalDeclination(lat, lon) {
    if (lat >= 21 && lat <= 33 && lon >= 24 && lon <= 37) return 4.8;   // Egypt & Sudan North
    if (lat >= 15 && lat <= 34 && lon > 37 && lon <= 56) return 3.6;    // Saudi Arabia, Gulf, Levant, Yemen
    if (lat >= 34 && lat <= 43 && lon >= 25 && lon <= 45) return 6.0;   // Turkey & Caucasus
    if (lat >= 20 && lat <= 37 && lon >= -17 && lon < 12) return -0.8;  // Morocco, Algeria, Tunisia
    if (lat >= 20 && lat <= 35 && lon >= 12 && lon < 24) return 3.2;    // Libya
    if (lat >= 35 && lat <= 60 && lon >= -10 && lon <= 25) return 2.2;  // Western & Central Europe
    if (lat >= 24 && lat <= 50 && lon >= -85 && lon <= -65) return -12.5; // US/Canada East
    if (lat >= 24 && lat <= 50 && lon >= -125 && lon < -100) return 11.5; // US/Canada West
    if (lat >= 5 && lat <= 36 && lon >= 60 && lon <= 95) return 1.2;    // Pakistan & India
    if (lat >= -12 && lat <= 10 && lon >= 95 && lon <= 125) return 0.8; // Indonesia & Malaysia
    if (lat >= 30 && lat <= 46 && lon >= 125 && lon <= 146) return -7.8;// Japan & Korea
    return 0;
  }

  function computeVincentyQibla(lat1, lon1) {
    const a = 6378137.0, f = 1 / 298.257223563, b = (1 - f) * a;
    const toRad = d => d * Math.PI / 180;
    const phi1 = toRad(lat1), phi2 = toRad(KAABA_LAT), L = toRad(KAABA_LON - lon1);
    const U1 = Math.atan((1 - f) * Math.tan(phi1));
    const U2 = Math.atan((1 - f) * Math.tan(phi2));
    const sinU1 = Math.sin(U1), cosU1 = Math.cos(U1);
    const sinU2 = Math.sin(U2), cosU2 = Math.cos(U2);
    let lam = L, sinSigma = 0, cosSigma = 0, sigma = 0, sinAlpha = 0, cosSqAlpha = 0, cos2SigmaM = 0;
    for (let i = 0; i < 80; i++) {
      const sinLam = Math.sin(lam), cosLam = Math.cos(lam);
      sinSigma = Math.hypot(cosU2 * sinLam, cosU1 * sinU2 - sinU1 * cosU2 * cosLam);
      if (sinSigma === 0) return { bearing: 0, distKm: 0 };
      cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosLam;
      sigma = Math.atan2(sinSigma, cosSigma);
      sinAlpha = (cosU1 * cosU2 * sinLam) / sinSigma;
      cosSqAlpha = 1 - sinAlpha * sinAlpha;
      cos2SigmaM = cosSqAlpha !== 0 ? (cosSigma - (2 * sinU1 * sinU2) / cosSqAlpha) : 0;
      const C = (f / 16) * cosSqAlpha * (4 + f * (4 - 3 * cosSqAlpha));
      const lamPrev = lam;
      lam = L + (1 - C) * f * sinAlpha * (sigma + C * sinSigma * (cos2SigmaM + C * cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM)));
      if (Math.abs(lam - lamPrev) < 1e-12) break;
    }
    const uSq = cosSqAlpha * (a * a - b * b) / (b * b);
    const A = 1 + (uSq / 16384) * (4096 + uSq * (-768 + uSq * (320 - 175 * uSq)));
    const B = (uSq / 1024) * (256 + uSq * (-128 + uSq * (74 - 47 * uSq)));
    const deltaSigma = B * sinSigma * (cos2SigmaM + (B / 4) * (cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM) - (B / 6) * cos2SigmaM * (-3 + 4 * sinSigma * sinSigma) * (-3 + 4 * cos2SigmaM * cos2SigmaM)));
    const distKm = (b * A * (sigma - deltaSigma)) / 1000.0;
    const az = Math.atan2(cosU2 * Math.sin(lam), cosU1 * sinU2 - sinU1 * cosU2 * Math.cos(lam)) * 180 / Math.PI;
    return { bearing: (az + 360) % 360, distKm };
  }

  function computeSolarPosition(latDeg, lonDeg, dateObj) {
    const dt = dateObj || new Date();
    let y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate() + (dt.getUTCHours() + dt.getUTCMinutes() / 60 + dt.getUTCSeconds() / 3600) / 24;
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
    const T = (jd - 2451545.0) / 36525.0;
    const rad = x => x * Math.PI / 180, deg = x => x * 180 / Math.PI;
    const L0 = ((280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360 + 360) % 360;
    const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    const Mr = rad(M);
    const C = (1.914602 - T * (0.004817 + 0.000014 * T)) * Math.sin(Mr) + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr) + 0.000289 * Math.sin(3 * Mr);
    const omega = 125.04 - 1934.136 * T;
    const appLong = (L0 + C) - 0.00569 - 0.00478 * Math.sin(rad(omega));
    const eps0 = 23 + (26 + ((21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60)) / 60;
    const eps = eps0 + 0.00256 * Math.cos(rad(omega));
    const dec = Math.asin(Math.sin(rad(eps)) * Math.sin(rad(appLong)));
    const yEq = Math.pow(Math.tan(rad(eps / 2)), 2);
    const eOrb = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    const L0r = rad(L0);
    const eot = 4 * deg(yEq * Math.sin(2 * L0r) - 2 * eOrb * Math.sin(Mr) + 4 * eOrb * yEq * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * yEq * yEq * Math.sin(4 * L0r) - 1.25 * eOrb * eOrb * Math.sin(2 * Mr));
    const utcMin = dt.getUTCHours() * 60 + dt.getUTCMinutes() + dt.getUTCSeconds() / 60;
    const tst = ((utcMin + eot + 4 * lonDeg) % 1440 + 1440) % 1440;
    const haDeg = tst / 4 - 180;
    const ha = rad(haDeg), lat = rad(latDeg);
    const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha);
    const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
    const cosAz = (Math.sin(dec) - Math.sin(lat) * sinAlt) / (Math.cos(lat) * Math.cos(alt) + 1e-12);
    let az = deg(Math.acos(Math.max(-1, Math.min(1, cosAz))));
    if (haDeg > 0) az = (360 - az) % 360;
    return { azimuth: az, altitude: deg(alt) };
  }

  // Quaternion [qx, qy, qz, qw] -> Tilt-Compensated Heading + Pitch/Roll for 9-DOF AbsoluteOrientationSensor!
  function computeQuaternionHeading(q) {
    const [x, y, z, w] = q;
    const r00 = 1 - 2 * (y * y + z * z);
    const r01 = 2 * (x * y - z * w);
    const r02 = 2 * (x * z + y * w);
    const r10 = 2 * (x * y + z * w);
    const r11 = 1 - 2 * (x * x + z * z);
    const r12 = 2 * (y * z - x * w);
    const r20 = 2 * (x * z - y * w);
    const r21 = 2 * (y * z + x * w);
    const r22 = 1 - 2 * (x * x + y * y);

    let E, N;
    if (r22 > 0.45) {
      const scrAngle = (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number')
        ? window.screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0);
      const sr = scrAngle * Math.PI / 180;
      const vx = -Math.sin(sr), vy = Math.cos(sr);
      E = r00 * vx + r01 * vy;
      N = r10 * vx + r11 * vy;
    } else {
      E = -r02;
      N = -r12;
    }
    const beta = Math.asin(Math.max(-1, Math.min(1, r21))) * 180 / Math.PI;
    const gamma = Math.atan2(-r20, r22) * 180 / Math.PI;
    return { heading: (Math.atan2(E, N) * 180 / Math.PI + 360) % 360, beta, gamma };
  }

  function computeTiltCompensatedHeading(alpha, beta, gamma) {
    const toRad = d => d * Math.PI / 180;
    const a = toRad(alpha || 0), b = toRad(beta || 0), g = toRad(gamma || 0);
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    const r00 = ca * cg - sa * sb * sg, r10 = sa * cg + ca * sb * sg;
    const r01 = -sa * cb, r11 = ca * cb;
    const r02 = ca * sg + sa * sb * cg, r12 = sa * sg - ca * sb * cg, r22 = cb * cg;
    let E, N;
    if (r22 > 0.45) {
      const scrAngle = (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number')
        ? window.screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0);
      const sr = toRad(scrAngle);
      const vx = -Math.sin(sr), vy = Math.cos(sr);
      E = r00 * vx + r01 * vy;
      N = r10 * vx + r11 * vy;
    } else {
      E = -r02; N = -r12;
    }
    return (Math.atan2(E, N) * 180 / Math.PI + 360) % 360;
  }

  // Circular Median-of-5 filter to reject metallic/electronic spikes instantly
  function medianCircularFilter(angleDeg) {
    medianBuffer.push(angleDeg);
    if (medianBuffer.length > 5) medianBuffer.shift();
    if (medianBuffer.length < 3) return angleDeg;
    const ref = medianBuffer[medianBuffer.length - 1];
    const diffs = medianBuffer.map(v => ((v - ref + 540) % 360) - 180).sort((a, b) => a - b);
    const medDiff = diffs[Math.floor(diffs.length / 2)];
    return (ref + medDiff + 360) % 360;
  }

  function updateSunQiblaUI() {
    if (qiblaLat === null || qiblaLon === null) return;
    const sun = computeSolarPosition(qiblaLat, qiblaLon, new Date());
    const sunG = $('qiblaSunGroup');
    if (sunG) {
      if (sun.altitude > 1) {
        sunG.style.display = 'block';
        sunG.setAttribute('transform', `rotate(${sun.azimuth.toFixed(1)} 110 110)`);
      } else {
        sunG.style.display = 'none';
      }
    }
    const box = $('qSunInfoText');
    if (!box) return;
    const diff = ((qiblaBearing - sun.azimuth + 540) % 360) - 180;
    const absDiff = Math.abs(diff).toFixed(1);
    const sideText = Math.abs(diff) < 3
      ? '🎯 <strong>القبلة في اتجاه الشمس تماماً الآن!</strong>'
      : (diff > 0
          ? `↪️ قف واجعل <strong>الشمس أمامك مباشرة</strong>، ثم استدر <strong>يميناً بمقدار ${absDiff}°</strong> — هذا هو اتجاه الكعبة المشرفة 100%.`
          : `↩️ قف واجعل <strong>الشمس أمامك مباشرة</strong>، ثم استدر <strong>يساراً بمقدار ${absDiff}°</strong> — هذا هو اتجاه الكعبة المشرفة 100%.`);
    if (sun.altitude > 1) {
      box.innerHTML =
        `<div>🕋 زاوية القبلة الحقيقية: <strong>${qiblaBearing.toFixed(2)}°</strong> (من الشمال الجغرافي)</div>` +
        `<div>☀️ زاوية الشمس الآن: <strong>${sun.azimuth.toFixed(1)}°</strong> (ارتفاعها ${sun.altitude.toFixed(1)}° فوق الأفق)</div>` +
        `<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--card);border:1.5px solid var(--gold);">${sideText}</div>` +
        `<div class="meta" style="font-size:0.75rem;margin-top:6px;">💡 في وضع البوصلة أيضاً، طابق علامة ☀️ على القرص مع الشمس الحقيقية في السماء ليتجه سهم الكعبة للقبلة بدقة فلكية 100%.</div>`;
    } else {
      box.innerHTML =
        `<div>🌙 الشمس حالياً تحت الأفق — دليل الشمس يعمل نهاراً بين الشروق والغروب.</div>` +
        `<div style="margin-top:6px;">🕋 زاوية القبلة من موقعك: <strong>${qiblaBearing.toFixed(2)}°</strong> — استخدم تبويب <strong>🛰️ خريطة بيتك</strong> للتحقق بدقة 100% ليلاً ونهاراً.</div>`;
    }
  }

  function updateQiblaLocation(lat, lon, label) {
    qiblaLat = Number(lat);
    qiblaLon = Number(lon);
    const res = computeVincentyQibla(qiblaLat, qiblaLon);
    qiblaBearing = res.bearing;
    qiblaDistKm = res.distKm;

    if (localStorage.getItem('manarah_qibla_decl') === null) {
      qiblaDeclination = estimateRegionalDeclination(qiblaLat, qiblaLon);
    }
    if ($('qDeclSlider')) $('qDeclSlider').value = String(qiblaDeclination);
    if ($('qDeclVal')) $('qDeclVal').textContent = (qiblaDeclination >= 0 ? '+' : '') + qiblaDeclination + '°';

    try { localStorage.setItem('manarah_qibla_coords', JSON.stringify({ lat: qiblaLat, lon: qiblaLon, label: label || '' })); } catch (e) {}

    const arrow = $('qiblaArrowGroup');
    if (arrow) arrow.setAttribute('transform', `rotate(${qiblaBearing.toFixed(2)} 110 110)`);
    if ($('qBearingBadge')) $('qBearingBadge').textContent = `🕋 القبلة: ${qiblaBearing.toFixed(2)}°`;
    if ($('qDistBadge')) $('qDistBadge').textContent = `📏 المسافة: ${Math.round(qiblaDistKm).toLocaleString('ar-EG')} كم`;
    if ($('qOut')) $('qOut').textContent = `📍 ${label || (qiblaLat.toFixed(5) + ', ' + qiblaLon.toFixed(5))} • WGS-84 الجيوديسي`;
    updateSunQiblaUI();

    if (navigator.onLine) {
      fetch(`https://api.aladhan.com/v1/qibla/${qiblaLat}/${qiblaLon}`)
        .then(r => r.ok ? r.json() : null)
        .then(d => {
          if (d && d.data && typeof d.data.direction === 'number' && Math.abs(d.data.direction - qiblaBearing) < 1 && $('qBearingBadge')) {
            $('qBearingBadge').textContent = `🕋 القبلة: ${qiblaBearing.toFixed(2)}° ✓ موثّق`;
          }
        }).catch(() => {});
    }
    if (activeQiblaMode === 'map') renderQiblaSatelliteMap();
  }

  function applyCompassRotation(rawHeading, isTrueNorthAlready, beta, gamma) {
    const svg = $('qiblaCompassSvg');
    const wrap = $('qiblaCompassWrap');
    const banner = $('qTurnHint');
    const levelDot = $('qiblaLevelDot');
    const arrow = $('qiblaArrowGroup');
    if (arrow) arrow.setAttribute('transform', `rotate(${qiblaBearing.toFixed(2)} 110 110)`);

    if (levelDot && typeof beta === 'number' && typeof gamma === 'number') {
      const clampedX = Math.max(-22, Math.min(22, gamma * 0.6));
      const clampedY = Math.max(-22, Math.min(22, beta * 0.6));
      levelDot.style.transform = `translate(calc(-50% + ${clampedX.toFixed(1)}px), calc(-50% + ${clampedY.toFixed(1)}px))`;
      levelDot.classList.toggle('tilted', !(Math.abs(beta) <= 20 && Math.abs(gamma) <= 20));
    }

    const corrRaw = isTrueNorthAlready
      ? ((rawHeading % 360) + 360) % 360
      : ((rawHeading + qiblaDeclination) % 360 + 360) % 360;
    const filtered = medianCircularFilter(corrRaw);

    if (smoothHeading === null) {
      smoothHeading = filtered;
      cumulativeDialAngle = -filtered;
    } else {
      const delta = ((filtered - smoothHeading + 540) % 360) - 180;
      const alphaSmooth = Math.abs(delta) > 25 ? 0.40 : (Math.abs(delta) < 1.5 ? 0.10 : 0.18);
      smoothHeading = (smoothHeading + delta * alphaSmooth + 360) % 360;
      const dialDelta = ((-smoothHeading - cumulativeDialAngle + 540) % 360) - 180;
      cumulativeDialAngle += dialDelta;
    }

    // Live Signal Stability Calculation
    recentHeadings.push(corrRaw);
    if (recentHeadings.length > 20) recentHeadings.shift();
    if (recentHeadings.length >= 10) {
      let sumStep = 0;
      for (let i = 1; i < recentHeadings.length; i++) {
        sumStep += Math.abs(((recentHeadings[i] - recentHeadings[i - 1] + 540) % 360) - 180);
      }
      const avgJitter = sumStep / (recentHeadings.length - 1);
      const stabEl = $('qStabilityBadge');
      if (stabEl) {
        if (avgJitter < 3.5) stabEl.textContent = '📶 الإشارة: ممتازة ✅';
        else if (avgJitter < 9) stabEl.textContent = '📶 الإشارة: جيدة';
        else {
          stabEl.textContent = '📶 تشويش مغناطيسي ⚠️';
          if ($('qCalibBox')) $('qCalibBox').style.display = 'block';
        }
      }
    }

    if (svg) svg.style.transform = `rotate(${cumulativeDialAngle.toFixed(2)}deg)`;

    const signedDiff = ((qiblaBearing - smoothHeading + 540) % 360) - 180;
    const absDiff = Math.abs(signedDiff);
    const aligned = absDiff <= 1.8;

    if (wrap) wrap.classList.toggle('aligned', aligned);
    if (banner) {
      banner.classList.toggle('aligned', aligned);
      if (aligned) {
        banner.textContent = `✅ تطابق تام مع الكعبة المشرفة! (${qiblaBearing.toFixed(1)}°)`;
        if (!wasAlignedLock) {
          if (navigator.vibrate) navigator.vibrate([45, 35, 70]);
          playQiblaLockChime();
        }
      } else if (signedDiff > 0) {
        banner.textContent = `↪️ أدر الهاتف لليمين ${absDiff < 5 ? absDiff.toFixed(1) : Math.round(absDiff)}°`;
      } else {
        banner.textContent = `↩️ أدر الهاتف لليسار ${absDiff < 5 ? absDiff.toFixed(1) : Math.round(absDiff)}°`;
      }
    }
    wasAlignedLock = aligned;

    if ($('qOut')) {
      const tiltWarn = (typeof beta === 'number' && Math.abs(beta) > 45) ? ' • ⚠️ ضع الهاتف أفقياً لدقة أكبر' : '';
      $('qOut').textContent = `🧭 اتجاه هاتفك: ${smoothHeading.toFixed(1)}° • القبلة: ${qiblaBearing.toFixed(1)}°${tiltWarn}`;
    }
  }

  function startCompassSensor() {
    if (compassListening) return;
    let sensorCheckTimer = null;

    // 1) Highest-Precision Hardware 9-DOF Sensor Fusion (AbsoluteOrientationSensor on Android Chrome/WebView)
    if (typeof window.AbsoluteOrientationSensor === 'function') {
      try {
        const sensor = new window.AbsoluteOrientationSensor({ frequency: 30, referenceFrame: 'device' });
        sensor.addEventListener('reading', () => {
          if (!sensor.quaternion || sensor.quaternion.length < 4) return;
          gotFusionSensor = true;
          gotAbsoluteSensor = true;
          if ($('qSensorBadge')) $('qSensorBadge').textContent = '🛰️ دمج 9-DOF عالي الدقة ✓';
          const qRes = computeQuaternionHeading(sensor.quaternion);
          applyCompassRotation(qRes.heading, false, qRes.beta, qRes.gamma);
        });
        sensor.addEventListener('error', () => { gotFusionSensor = false; });
        sensor.start();
      } catch (e) {}
    }

    // 2) Standard Absolute Orientation Fallback
    const handleAbsolute = e => {
      if (gotFusionSensor) return;
      if (typeof e.alpha !== 'number' && typeof e.webkitCompassHeading !== 'number') return;
      gotAbsoluteSensor = true;
      if ($('qSensorBadge')) $('qSensorBadge').textContent = '🧲 حساس مغناطيسي حقيقي ✓';
      if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) {
        applyCompassRotation(e.webkitCompassHeading, true, e.beta, e.gamma);
      } else {
        applyCompassRotation(computeTiltCompensatedHeading(e.alpha, e.beta, e.gamma), false, e.beta, e.gamma);
      }
    };

    const handleStandard = e => {
      if (gotFusionSensor || gotAbsoluteSensor) return;
      if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) {
        gotAbsoluteSensor = true;
        if ($('qSensorBadge')) $('qSensorBadge').textContent = '🧭 بوصلة iOS حقيقية ✓';
        applyCompassRotation(e.webkitCompassHeading, true, e.beta, e.gamma);
        return;
      }
      if (e.absolute === true && typeof e.alpha === 'number') {
        gotAbsoluteSensor = true;
        if ($('qSensorBadge')) $('qSensorBadge').textContent = '🧲 حساس مغناطيسي حقيقي ✓';
        applyCompassRotation(computeTiltCompensatedHeading(e.alpha, e.beta, e.gamma), false, e.beta, e.gamma);
      }
    };

    const attach = () => {
      window.addEventListener('deviceorientationabsolute', handleAbsolute, true);
      window.addEventListener('deviceorientation', handleStandard, true);
      compassListening = true;
      clearTimeout(sensorCheckTimer);
      sensorCheckTimer = setTimeout(() => {
        if (!gotAbsoluteSensor && !gotFusionSensor) {
          if ($('qSensorBadge')) $('qSensorBadge').textContent = '⚠️ لا يوجد حساس بوصلة مغناطيسي';
          if ($('qTurnHint')) $('qTurnHint').textContent = '⚠️ هاتفك بلا حساس مغناطيسي — افتح «🛰️ خريطة بيتك» أو «☀️ دليل الشمس» لدقة 100%';
        }
      }, 2800);
    };

    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(res => {
        if (res === 'granted') attach();
        else if ($('qTurnHint')) $('qTurnHint').textContent = '⚠️ اسمح بالوصول لحساس البوصلة لتشغيلها.';
      }).catch(() => attach());
    } else {
      attach();
    }
  }

  function loadLeafletLib() {
    if (window.L) return Promise.resolve();
    return new Promise((resolve, reject) => {
      if (!document.getElementById('manarahLeafletCss')) {
        const lnk = document.createElement('link');
        lnk.id = 'manarahLeafletCss'; lnk.rel = 'stylesheet';
        lnk.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(lnk);
      }
      const sc = document.createElement('script');
      sc.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      sc.onload = () => resolve();
      sc.onerror = () => {
        const sc2 = document.createElement('script');
        sc2.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
        sc2.onload = () => resolve(); sc2.onerror = reject;
        document.head.appendChild(sc2);
      };
      document.head.appendChild(sc);
    });
  }

  function buildGeodesicPoints(lat1, lon1, lat2, lon2, steps = 64) {
    const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
    const p1 = rad(lat1), l1 = rad(lon1), p2 = rad(lat2), l2 = rad(lon2);
    const d = 2 * Math.asin(Math.sqrt(Math.pow(Math.sin((p1 - p2) / 2), 2) + Math.cos(p1) * Math.cos(p2) * Math.pow(Math.sin((l1 - l2) / 2), 2)));
    if (d < 1e-6) return [[lat1, lon1], [lat2, lon2]];
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
      const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
      const z = A * Math.sin(p1) + B * Math.sin(p2);
      pts.push([deg(Math.atan2(z, Math.hypot(x, y))), deg(Math.atan2(y, x))]);
    }
    return pts;
  }

  async function renderQiblaSatelliteMap() {
    const container = $('qiblaMapCanvas');
    if (!container) return;
    const lat = qiblaLat !== null ? qiblaLat : 30.0444;
    const lon = qiblaLon !== null ? qiblaLon : 31.2357;
    if ($('qMapStatus')) $('qMapStatus').textContent = '⏳ جاري تحميل خريطة القمر الصناعي ورسم خط القبلة...';
    try {
      await loadLeafletLib();
      if (!qiblaLeafletMap) {
        qiblaLeafletMap = window.L.map(container, { zoomControl: true, attributionControl: false });
        qiblaMapGroup = window.L.layerGroup().addTo(qiblaLeafletMap);
        // Allow user to tap ANY exact room/rooftop on the satellite map to recalculate Qibla from that spot!
        qiblaLeafletMap.on('click', ev => {
          if (ev && ev.latlng) updateQiblaLocation(ev.latlng.lat, ev.latlng.lng, 'نقطة محددة على الخريطة');
        });
      }
      if (qiblaTileLayer) qiblaLeafletMap.removeLayer(qiblaTileLayer);
      const tileUrl = qiblaMapSatMode
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      qiblaTileLayer = window.L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(qiblaLeafletMap);

      qiblaMapGroup.clearLayers();
      const geoPts = buildGeodesicPoints(lat, lon, KAABA_LAT, KAABA_LON, 64);
      window.L.polyline(geoPts, { color: '#DC2626', weight: 6, opacity: 0.78 }).addTo(qiblaMapGroup);
      window.L.polyline(geoPts, { color: '#FDE047', weight: 2.8, opacity: 1 }).addTo(qiblaMapGroup);

      const userMarker = window.L.marker([lat, lon], { draggable: true }).addTo(qiblaMapGroup);
      userMarker.bindPopup('📍 موقعك — اسحب الدبوس أو اضغط على سطح منزلك لتحديد دقيق 100%');
      userMarker.on('dragend', () => {
        const pos = userMarker.getLatLng();
        updateQiblaLocation(pos.lat, pos.lng, 'موقع محدد على الخريطة');
      });
      window.L.circleMarker([KAABA_LAT, KAABA_LON], { radius: 9, color: '#FDE047', weight: 2.5, fillColor: '#111', fillOpacity: 1 })
        .bindPopup('🕋 الكعبة المشرفة').addTo(qiblaMapGroup);

      qiblaLeafletMap.setView([lat, lon], 18);
      setTimeout(() => { if (qiblaLeafletMap) qiblaLeafletMap.invalidateSize(); }, 220);
      if ($('qMapStatus')) $('qMapStatus').textContent = `✅ زاوية ${qiblaBearing.toFixed(2)}° — اضغط على سطح منزلك في الخريطة أو اسحب الدبوس لرؤية خط القبلة من غرفتك بدقة 100%.`;
    } catch (e) {
      if ($('qMapStatus')) $('qMapStatus').textContent = '⚠️ الخريطة تحتاج إنترنت — استخدم البوصلة أو دليل الشمس أوفلاين.';
    }
  }

  window.switchQiblaMode = function(mode, btn) {
    activeQiblaMode = mode;
    document.querySelectorAll('#qiblaModeChips .chip').forEach(c => c.classList.remove('active'));
    if (btn) btn.classList.add('active');
    if ($('qiblaPanelCompass')) $('qiblaPanelCompass').style.display = mode === 'compass' ? 'block' : 'none';
    if ($('qiblaPanelMap')) $('qiblaPanelMap').style.display = mode === 'map' ? 'block' : 'none';
    if ($('qiblaPanelSun')) $('qiblaPanelSun').style.display = mode === 'sun' ? 'block' : 'none';
    if (mode === 'map') renderQiblaSatelliteMap();
    if (mode === 'sun') updateSunQiblaUI();
  };
  window.toggleQiblaMapLayer = function() { qiblaMapSatMode = !qiblaMapSatMode; renderQiblaSatelliteMap(); };
  window.toggleQiblaCalibTip = function() { const el = $('qCalibBox'); if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none'; };
  window.setQiblaDeclination = function(val) {
    qiblaDeclination = Number(val) || 0;
    localStorage.setItem('manarah_qibla_decl', String(qiblaDeclination));
    if ($('qDeclVal')) $('qDeclVal').textContent = (qiblaDeclination >= 0 ? '+' : '') + qiblaDeclination + '°';
  };
  window.setQiblaFromCityName = async function() {
    const inp = $('qManualCityInp');
    const q = (inp && inp.value || '').trim();
    if (!q) return;
    if ($('qOut')) $('qOut').textContent = '⏳ جاري تحديد إحداثيات المدينة...';
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
      if (!r.ok) throw 0;
      const arr = await r.json();
      if (!arr || !arr[0]) throw 0;
      updateQiblaLocation(parseFloat(arr[0].lat), parseFloat(arr[0].lon), arr[0].display_name.split(',').slice(0, 2).join('، '));
      startCompassSensor();
    } catch (e) {
      if ($('qOut')) $('qOut').textContent = '⚠️ لم يتم العثور على المدينة — تأكد من الاسم والاتصال بالإنترنت.';
    }
  };

  try {
    const savedQ = JSON.parse(localStorage.getItem('manarah_qibla_coords') || 'null');
    if (savedQ && typeof savedQ.lat === 'number' && typeof savedQ.lon === 'number') {
      updateQiblaLocation(savedQ.lat, savedQ.lon, savedQ.label || '');
    } else {
      const savedL = JSON.parse(localStorage.getItem('manarah_prayer_loc') || 'null');
      if (savedL && typeof savedL.lat === 'number' && typeof savedL.lon === 'number') {
        updateQiblaLocation(savedL.lat, savedL.lon, 'موقعك المحفوظ');
      }
    }
  } catch (e) {}

  $('qBtn').onclick = () => {
    startCompassSensor();
    if (!navigator.geolocation) {
      if ($('qTurnHint')) $('qTurnHint').textContent = '⚠️ الموقع (GPS) غير مدعوم — اكتب مدينتك في «ضبط متقدم».';
      return;
    }
    if (gpsWatchId !== null) { try { navigator.geolocation.clearWatch(gpsWatchId); } catch (e) {} gpsWatchId = null; }
    bestGpsAccuracy = 99999;
    if ($('qTurnHint')) $('qTurnHint').textContent = '⏳ جارٍ التقاط أدق إشارة GPS من الأقمار الصناعية...';

    // Multi-sample watchPosition locks onto the sharpest GPS fix (±5m–15m) automatically!
    const stopTimer = setTimeout(() => {
      if (gpsWatchId !== null) { try { navigator.geolocation.clearWatch(gpsWatchId); } catch (e) {} gpsWatchId = null; }
    }, 10000);

    gpsWatchId = navigator.geolocation.watchPosition(
      ({ coords: p }) => {
        const acc = p.accuracy || 50;
        if (acc <= bestGpsAccuracy) {
          bestGpsAccuracy = acc;
          updateQiblaLocation(p.latitude, p.longitude, `موقعك الدقيق (±${Math.round(acc)}م)`);
          if (!gotAbsoluteSensor && $('qTurnHint')) {
            $('qTurnHint').textContent = `🕋 زاوية القبلة: ${qiblaBearing.toFixed(2)}° — حرّك الهاتف أو افتح «🛰️ خريطة بيتك»`;
          }
          if (acc <= 15) {
            clearTimeout(stopTimer);
            if (gpsWatchId !== null) { navigator.geolocation.clearWatch(gpsWatchId); gpsWatchId = null; }
          }
        }
      },
      () => {
        clearTimeout(stopTimer);
        if ($('qTurnHint')) $('qTurnHint').textContent = '⚠️ اسمح بصلاحية الموقع (GPS) من إعدادات الهاتف أو اكتب مدينتك بالأسفل.';
      },
      { enableHighAccuracy: true, timeout: 14000, maximumAge: 0 }
    );
  };

  // =================== ADHAN & BACKGROUND LOCAL NOTIFICATIONS ===================
  const adhanAudio = new Audio();
  let adhanOn = localStorage.getItem('manarah_adhan_enabled') === '1';
  let lastTriggered = '';

  // Restore saved Adhan UI settings
  const savedIqMin = localStorage.getItem('manarah_iq_min');
  if (savedIqMin) $('iqMin').value = savedIqMin;
  if (localStorage.getItem('manarah_iq_enabled') === '0') $('iqEnableChk').checked = false;
  if (localStorage.getItem('manarah_azkar_notif') === '0') $('azkarNotifChk').checked = false;

  const playAdhan = iq => {
    const f = $(iq ? 'iqFile' : 'azFile').files[0];
    if (iq && !f) { $('azMsg').textContent = '🕌 حان وقت الإقامة الآن!'; return; }
    adhanAudio.src = f ? URL.createObjectURL(f) : 'https://www.islamcan.com/audio/adhan/azan1.mp3';
    adhanAudio.play().catch(() => $('azMsg').textContent = '⚠️ تعذّر التشغيل التلقائي للصوت في المتصفح.');
  };

  function getTimingsForDate(targetDate) {
    if (Array.isArray(window.prayerMonthCalendar)) {
      const dd = String(targetDate.getDate()).padStart(2, '0');
      const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
      const yyyy = String(targetDate.getFullYear());
      const found = window.prayerMonthCalendar.find(item => {
        const g = item && item.date && item.date.gregorian;
        return g && g.day === dd && String(g.month.number).padStart(2, '0') === mm && g.year === yyyy;
      });
      if (found && found.timings) return found.timings;
    }
    return window.prayerTimes || null;
  }

  async function ensureAndroidChannels(LN) {
    try {
      await LN.createChannel({
        id: 'manarah_adhan_v1',
        name: 'أذان الصلوات الخمس',
        description: 'تنبيهات الأذان بصوت الأذان المدمج في وقت كل صلاة',
        importance: 5,
        visibility: 1,
        sound: 'adhan.mp3',
        vibration: true
      });
      await LN.createChannel({
        id: 'manarah_alerts_v1',
        name: 'الإقامة والأذكار اليومية',
        description: 'تذكير وقت الإقامة وأذكار الصباح والمساء',
        importance: 4,
        visibility: 1,
        vibration: true
      });
    } catch (e) {}
  }

  async function scheduleAllBackgroundNotifications(silent = false) {
    const iqMin = Math.max(1, parseInt($('iqMin').value || '10', 10));
    const iqEnabled = $('iqEnableChk').checked;
    const azkarEnabled = $('azkarNotifChk').checked;

    localStorage.setItem('manarah_adhan_enabled', '1');
    localStorage.setItem('manarah_iq_min', String(iqMin));
    localStorage.setItem('manarah_iq_enabled', iqEnabled ? '1' : '0');
    localStorage.setItem('manarah_azkar_notif', azkarEnabled ? '1' : '0');
    adhanOn = true;

    const LN = getLocalNotifPlugin();
    if (!LN) {
      if (!window.prayerTimes) {
        $('azMsg').textContent = '⚠️ اضغط «اعرض المواقيت» أولاً. (في المتصفح يعمل التنبيه طالما الصفحة مفتوحة؛ وللعمل والتطبيق مغلق ثبّت ملف الـ APK).';
      } else {
        $('azMsg').textContent = '✅ تم تفعيل التنبيه لوضع المتصفح. لتشغيل الأذان والتطبيق مغلق تماماً، ثبّت نسخة الأندرويد (APK).';
      }
      return;
    }

    try {
      const perm = await LN.requestPermissions();
      if (perm && perm.display !== 'granted') {
        $('azMsg').textContent = '⚠️ يرجى السماح بصلاحية الإشعارات للتطبيق من إعدادات الهاتف.';
        return;
      }

      // Check Exact Alarm permission on Android 12+
      if (typeof LN.checkExactNotificationSetting === 'function') {
        try {
          const exact = await LN.checkExactNotificationSetting();
          if (exact && exact.exact_alarm !== 'granted') {
            $('exactAlarmRow').style.display = 'block';
          } else {
            $('exactAlarmRow').style.display = 'none';
          }
        } catch (e) {}
      }

      await ensureAndroidChannels(LN);

      // Fetch timings automatically if not loaded yet
      if (!window.prayerTimes) {
        const city = $('city').value.trim() || 'Cairo';
        const country = $('country').value.trim() || 'Egypt';
        try {
          const res = await getJson(`https://api.aladhan.com/v1/timingsByCity/${getAladhanDateStrNow()}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}${/egypt|مصر/i.test(country)?'&method=5':''}`);
          renderPrayerResult(res.data);
          await fetchPrayerCalendarByCity(city, country);
        } catch (e) {
          if (!silent) $('azMsg').textContent = '⚠️ يرجى عرض المواقيت بالإنترنت مرة واحدة أولاً لجدولة الأيام القادمة.';
          return;
        }
      }

      // Clear previous scheduled notifications
      try {
        const pending = await LN.getPending();
        if (pending && pending.notifications && pending.notifications.length) {
          await LN.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) });
        }
      } catch (e) {}

      const now = new Date();
      const notifications = [];
      let notifId = 1001;

      // Schedule next 7 days of Prayers + Iqamah
      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
        const timings = getTimingsForDate(dayDate);
        if (!timings) continue;

        for (const [key, arName] of PRAYER_KEYS) {
          const rawTime = String(timings[key] || '').split(' ')[0];
          const parts = rawTime.split(':').map(Number);
          if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) continue;

          const prayerAt = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), parts[0], parts[1], 0);
          if (prayerAt.getTime() > now.getTime() + 5000) {
            notifications.push({
              id: notifId++,
              title: `🕌 حان الآن موعد أذان ${arName}`,
              body: `الله أكبر، الله أكبر — حان وقت صلاة ${arName} (${rawTime})`,
              channelId: 'manarah_adhan_v1',
              sound: 'adhan.mp3',
              schedule: { at: prayerAt, allowWhileIdle: true },
              extra: { type: 'adhan', prayer: key }
            });
          }

          if (iqEnabled) {
            const iqAt = new Date(prayerAt.getTime() + iqMin * 60000);
            if (iqAt.getTime() > now.getTime() + 5000) {
              notifications.push({
                id: notifId++,
                title: `⏰ إقامة صلاة ${arName}`,
                body: `قد قامت الصلاة — مضى ${iqMin} دقائق على أذان ${arName}`,
                channelId: 'manarah_alerts_v1',
                schedule: { at: iqAt, allowWhileIdle: true },
                extra: { type: 'iqamah', prayer: key }
              });
            }
          }
        }
      }

      // Optional Daily Morning & Evening Azkar Reminders
      if (azkarEnabled) {
        notifications.push({
          id: 9001,
          title: '☀️ أذكار الصباح — منارة',
          body: 'حصّن يومك بذكر الله: أصبحنا وأصبح الملك لله...',
          channelId: 'manarah_alerts_v1',
          schedule: { on: { hour: 7, minute: 0 }, repeats: true, allowWhileIdle: true }
        });
        notifications.push({
          id: 9002,
          title: '🌙 أذكار المساء — منارة',
          body: 'لا تنسَ أذكار المساء: أمسينا وأمسى الملك لله...',
          channelId: 'manarah_alerts_v1',
          schedule: { on: { hour: 17, minute: 0 }, repeats: true, allowWhileIdle: true }
        });
      }

      if (notifications.length) {
        await LN.schedule({ notifications });
      }
      $('azMsg').textContent = `✅ تم جدولة ${notifications.length} تنبيهاً في نظام أندرويد (للأيام الـ 7 القادمة) — سيرن الأذان تلقائياً حتى والتطبيق مغلق تماماً.`;
    } catch (err) {
      $('azMsg').textContent = '⚠️ تعذر جدولة الإشعارات: ' + (err && err.message ? err.message : err);
    }
  }

  $('azOn').onclick = () => scheduleAllBackgroundNotifications(false);

  $('azOff').onclick = async () => {
    adhanOn = false;
    localStorage.setItem('manarah_adhan_enabled', '0');
    adhanAudio.pause();
    const LN = getLocalNotifPlugin();
    if (LN) {
      try {
        const pending = await LN.getPending();
        if (pending && pending.notifications && pending.notifications.length) {
          await LN.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) });
        }
      } catch (e) {}
    }
    $('azMsg').textContent = '🚫 تم إلغاء جميع تنبيهات الأذان والإقامة المجدولة.';
  };

  $('azTestNotif').onclick = async () => {
    const LN = getLocalNotifPlugin();
    if (!LN) {
      $('azMsg').textContent = 'ℹ️ اختبار إشعار الخلفية يعمل داخل تطبيق الأندرويد (APK). سيتم تشغيل صوت الأذان الآن للمعاينة...';
      playAdhan(false);
      return;
    }
    try {
      const perm = await LN.requestPermissions();
      if (perm && perm.display !== 'granted') {
        $('azMsg').textContent = '⚠️ اسمح بالإشعارات أولاً لتجربة الإشعار.';
        return;
      }
      await ensureAndroidChannels(LN);
      const fireAt = new Date(Date.now() + 5000);
      await LN.schedule({
        notifications: [{
          id: 9999,
          title: '🕌 تجربة أذان منارة في الخلفية',
          body: 'نجح الاختبار! هكذا سيرن الأذان تلقائياً والتطبيق مغلق.',
          channelId: 'manarah_adhan_v1',
          sound: 'adhan.mp3',
          schedule: { at: fireAt, allowWhileIdle: true }
        }]
      });
      $('azMsg').textContent = '⏳ تم جدولة إشعار تجريبي بعد 5 ثوانٍ — جرّب إغلاق التطبيق أو قفل الشاشة الآن!';
    } catch (err) {
      $('azMsg').textContent = '⚠️ فشل الاختبار: ' + (err && err.message ? err.message : err);
    }
  };

  if ($('exactAlarmBtn')) {
    $('exactAlarmBtn').onclick = async () => {
      const LN = getLocalNotifPlugin();
      if (LN && typeof LN.changeExactNotificationSetting === 'function') {
        try { await LN.changeExactNotificationSetting(); } catch (e) {}
      }
    };
  }

  $('azTest').onclick = () => playAdhan(false);
  $('azStop').onclick = () => adhanAudio.pause();

  // Foreground web fallback interval (only fires if NOT using native notifications, or while web tab open)
  window.checkAdhan = (now = new Date()) => {
    if (!adhanOn || !window.prayerTimes || getLocalNotifPlugin()) return;
    const m = now.getHours() * 60 + now.getMinutes();
    const iqMin = Number($('iqMin').value || 10);
    const iqEnabled = $('iqEnableChk').checked;
    for (const [k] of PRAYER_KEYS) {
      const raw = String(window.prayerTimes[k] || '').split(' ')[0];
      const [h, n] = raw.split(':').map(Number);
      if (isNaN(h) || isNaN(n)) continue;
      const t = h * 60 + n, iq = (t + iqMin) % 1440;
      const pairs = iqEnabled ? [[t, false], [iq, true]] : [[t, false]];
      for (const [x, isIq] of pairs) {
        const id = now.toDateString() + k + isIq;
        if (m === x && lastTriggered !== id) { lastTriggered = id; playAdhan(isIq); }
      }
    }
  };
  setInterval(() => window.checkAdhan(), 10000);

  // Silently refresh 7-day background schedule on app launch if user enabled it previously
  if (adhanOn && getLocalNotifPlugin() && window.prayerTimes) {
    setTimeout(() => scheduleAllBackgroundNotifications(true), 2500);
  }

  // Unified Expandable Issues DB (100% Native In-App — Zero External Site Links)
  let DB = (typeof LOCAL_FATWA_ENC_DB !== 'undefined' ? LOCAL_FATWA_ENC_DB : []).map(x => ({
    "باب": x.cat,
    "سؤال": x.title,
    "جواب": `${x.summary}\n\nالدليل: ${x.evidence}\nالتفصيل: ${x.details}\nالمصدر العلمي: ${x.source}`,
    "دليل": ""
  }));

  try { DB = DB.concat(JSON.parse(localStorage.getItem('manaraDB')) || []); } catch (e) {}
  if ($('statFatwas')) $('statFatwas').textContent = DB.length;

  let activeDbCat = '';
  function drawDb() {
    $('dbCountSpan').textContent = DB.length;
    const rawQ = $('dbQ').value.trim();
    const terms = rawQ ? extractSmartTokens(rawQ) : [];
    const cats = ['', ...new Set(DB.map(r => r['باب']))];

    $('dbChips').innerHTML = '';
    cats.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (c === activeDbCat ? ' active' : '');
      b.textContent = c || 'الكل';
      b.onclick = () => { activeDbCat = c; drawDb(); };
      $('dbChips').appendChild(b);
    });

    const matches = DB.filter(r => {
      if (activeDbCat && r['باب'] !== activeDbCat) return false;
      if (!terms.length) return true;
      const hay = normalizeAr(r['سؤال'] + ' ' + r['جواب'] + ' ' + r['باب']);
      return terms.some(t => hay.includes(t));
    });

    $('dbOut').innerHTML = '';
    if (!matches.length) {
      $('dbOut').innerHTML = '<div class="loader">لا توجد مسألة مطابقة — جرّب البحث الشامل في تبويب «🔎 الباحث الشرعي».</div>';
      return;
    }
    matches.slice(0, 45).forEach(r => {
      const d = document.createElement('details');
      d.className = 'acc-box';
      const s = document.createElement('summary');
      s.textContent = `[${r['باب']}] ${r['سؤال']}`;
      const body = document.createElement('div');
      body.className = 'acc-body';
      body.style.whiteSpace = 'pre-line';
      body.textContent = r['جواب'];
      const actions = document.createElement('div');
      actions.className = 'card-actions';
      actions.style.marginTop = '8px';
      const cpBtn = document.createElement('button');
      cpBtn.type = 'button';
      cpBtn.className = 'btn btn-sm btn-outline';
      cpBtn.textContent = '📋 نسخ';
      cpBtn.onclick = () => copyText(r['سؤال'] + '\n\n' + r['جواب']);
      const svBtn = document.createElement('button');
      svBtn.type = 'button';
      svBtn.className = 'btn btn-sm btn-gold';
      svBtn.textContent = '🔖 حفظ';
      svBtn.onclick = () => saveItem('مسألة فقهية', r['سؤال'], r['جواب']);
      actions.append(cpBtn, svBtn);
      body.appendChild(actions);
      d.append(s, body);
      $('dbOut').appendChild(d);
    });
  }

  $('dbQ').oninput = drawDb;
  $('dbFile').onchange = async e => {
    try {
      const n = JSON.parse(await e.target.files[0].text()).filter(r => ['باب', 'سؤال', 'جواب'].every(k => typeof r[k] === 'string'));
      const seen = new Set(DB.map(r => r['سؤال'])), add = n.filter(r => !seen.has(r['سؤال']));
      DB = DB.concat(add);
      let old = [];
      try { old = JSON.parse(localStorage.getItem('manaraDB')) || []; } catch (x) {}
      localStorage.setItem('manaraDB', JSON.stringify(old.concat(add)));
      drawDb();
      alert(`✅ تمت إضافة ${add.length} مسألة جديدة بنجاح داخل التطبيق.`);
    } catch (x) { alert('⚠️ ملف JSON غير صالح.'); }
  };
  $('dbExp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(DB, null, 2)], { type: 'application/json' }));
    a.download = 'manara-db.json';
    a.click();
  };
  drawDb();
})();

/* =================== 9. SAVED BOOKMARKS =================== */
function renderSaved() {
  const list = JSON.parse(localStorage.getItem('manarah_saved') || '[]');
  const box = document.getElementById('savedList');
  if (!list.length) {
    box.innerHTML = '<div class="loader">لا توجد محفوظات بعد.</div>';
    return;
  }
  box.innerHTML = list.map(item => `
    <div class="item-card">
      <div>
        <span class="badge">${item.type} • ${item.date}</span>
        <h3 style="margin-top:5px;">${item.title}</h3>
        <p class="meta" style="margin-top:6px;white-space:pre-line;">${item.content.slice(0, 180)}${item.content.length > 180 ? '...' : ''}</p>
      </div>
      <div class="card-actions">
        <button class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(item.content)}')">📋 نسخ</button>
        <button class="btn btn-sm btn-outline" onclick="deleteSaved(${item.id})">🗑️ حذف</button>
      </div>
    </div>
  `).join('');
}
function deleteSaved(id) {
  const list = JSON.parse(localStorage.getItem('manarah_saved') || '[]').filter(i => i.id !== id);
  localStorage.setItem('manarah_saved', JSON.stringify(list));
  renderSaved();
}

/* =================== INIT =================== */
renderSitesDirectory();
initBooksCatalogUI();
renderStories('all');
switchAzkarSub('sabah');



/* =================== CAPACITOR NATIVE BRIDGE (APK) =================== */
(function initCapacitorBridge() {
  const cap = window.Capacitor;
  if (!cap || !cap.Plugins) return;

  if (cap.Plugins.Browser) {
    document.addEventListener('click', function(e) {
      const anchor = e.target.closest('a[href^="http"]');
      if (anchor) {
        e.preventDefault();
        cap.Plugins.Browser.open({ url: anchor.href });
      }
    });
    const origOpen = window.open;
    window.open = function(url, target, features) {
      if (url && /^https?:\/\//i.test(url)) {
        cap.Plugins.Browser.open({ url: url });
        return null;
      }
      return origOpen ? origOpen.call(window, url, target, features) : null;
    };
  }

  if (cap.Plugins.App) {
    cap.Plugins.App.addListener('backButton', function() {
      const readerModal = document.getElementById('readerModal');
      const settingsModal = document.getElementById('settingsModal');
      if (readerModal && readerModal.classList.contains('open')) { closeModal('readerModal'); return; }
      if (settingsModal && settingsModal.classList.contains('open')) { closeModal('settingsModal'); return; }
      const themeModal = document.getElementById('themeStudioModal');
      if (themeModal && themeModal.classList.contains('open')) { closeModal('themeStudioModal'); return; }
      const cvModal = document.getElementById('courseViewerModal');
      if (cvModal && cvModal.classList.contains('open')) { closeCourseViewerModal(); return; }
      const insModal = document.getElementById('installAppModal');
      if (insModal && insModal.classList.contains('open')) { closeModal('installAppModal'); return; }
      const msModal = document.getElementById('mushafStyleModal');
      if (msModal && msModal.classList.contains('open')) { closeModal('mushafStyleModal'); return; }
      const vtModal = document.getElementById('voiceTasmeeModal');
      if (vtModal && vtModal.classList.contains('open')) { closeVoiceTasmeeModal(); return; }
      const layoutModal = document.getElementById('layoutStudioModal');
      if (layoutModal && layoutModal.classList.contains('open')) { closeModal('layoutStudioModal'); return; }
      const drw = document.getElementById('manarahDrawerBackdrop');
      if (drw && drw.classList.contains('open')) { closeManarahDrawer(); return; }
      const qTabEl = document.getElementById('tab-quran');
      if (qTabEl && qTabEl.classList.contains('active') && window.__activeQuranSubScreen && window.__activeQuranSubScreen !== 'hub') {
        closeQuranSubScreen(); return;
      }
      const quranReader = document.getElementById('quranReaderBox');
      if (quranReader && quranReader.style.display === 'block') { closeSurahReader(); return; }
      const activeSec = document.querySelector('.tab-section.active');
      if (activeSec && activeSec.id !== 'tab-home') { switchTab('home'); return; }
      cap.Plugins.App.exitApp();
    });
  }
})();



/* =================== V6 MUSLIMUNA COMPLETE ENGINE =================== */
(function initMuslimunaV6() {
  const $ = id => document.getElementById(id);

  // ---- Navigation Helper to specific tool cards ----
  window.jumpToCitySettings = function() {
    switchTab('more');
    setTimeout(() => {
      const box = $('prayerCityBox') || ($('city') && $('city').closest('.tool-box'));
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const inp = $('city');
      if (inp) setTimeout(() => inp.focus(), 350);
    }, 180);
  };

  window.jumpToTool = function(cardId) {
    switchTab('more');
    setTimeout(() => {
      const el = $(cardId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  window.openNearestMosque = function() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          window.open(`https://www.google.com/maps/search/mosque/@${coords.latitude},${coords.longitude},15z`, '_blank', 'noopener');
        },
        () => window.open('https://www.google.com/maps/search/مسجد+قريب+مني', '_blank', 'noopener'),
        { timeout: 5000 }
      );
    } else {
      window.open('https://www.google.com/maps/search/مسجد+قريب+مني', '_blank', 'noopener');
    }
  };

  // ---- 1. HOME PRAYER COUNTDOWN, LIVE DATE AUTO-SYNC & HIJRI OFFSET (v9.2.5 FIX) ----
  let homeTimings = null;
  let lastRenderedHomeDateKey = '';
  let lastFetchedPrayerDateKey = '';
  const STRIP_PRAYERS = [
    ['Fajr', 'الفجر'], ['Sunrise', 'الشروق'], ['Dhuhr', 'الظهر'],
    ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']
  ];

  function getLocalDateKeyNow() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function getAladhanDateStrNow() {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  }
  function getHijriOffsetDays() {
    const v = Number(localStorage.getItem('manarah_hijri_offset') || '0');
    return isNaN(v) ? 0 : Math.max(-2, Math.min(2, v));
  }
  function computeLocalHijriParts(offsetDays) {
    const dt = new Date();
    if (offsetDays) dt.setDate(dt.getDate() + offsetDays);
    try {
      const fullStr = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
        day: 'numeric', month: 'long', year: 'numeric'
      }).format(dt);
      const dayNumStr = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', { day: 'numeric' }).format(dt);
      const dayNum = parseInt(String(dayNumStr).replace(/[^\d]/g, ''), 10) || 0;
      return { text: fullStr, dayNum };
    } catch (e) {
      return { text: '', dayNum: 0 };
    }
  }

  window.adjustHijriDayOffset = function(delta) {
    const next = Math.max(-2, Math.min(2, getHijriOffsetDays() + delta));
    localStorage.setItem('manarah_hijri_offset', String(next));
    updateHomeDateLine('');
    const sign = next > 0 ? '+' + next : String(next);
    if ($('homeDateLine')) {
      const orig = $('homeDateLine').textContent;
      $('homeDateLine').title = `تعديل الهجري: ${sign} يوم`;
    }
  };

  function updateDailyHadithAndDua() {
    const d = new Date();
    const localDayNum = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    if (typeof DAILY_HADITHS_DB !== 'undefined' && DAILY_HADITHS_DB.length) {
      const h = DAILY_HADITHS_DB[localDayNum % DAILY_HADITHS_DB.length];
      if ($('homeHadithText')) $('homeHadithText').textContent = h.text;
      if ($('homeHadithRef')) $('homeHadithRef').textContent = h.ref;
    }
    if (typeof DAILY_DUAS_DB !== 'undefined' && DAILY_DUAS_DB.length) {
      const du = DAILY_DUAS_DB[localDayNum % DAILY_DUAS_DB.length];
      if ($('homeDuaText')) $('homeDuaText').textContent = du;
    }
  }

  function updateHomeDateLine(hijriStrFromApi, apiHijriDayNum) {
    const now = new Date();
    lastRenderedHomeDateKey = getLocalDateKeyNow();
    const greg = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const offset = getHijriOffsetDays();
    const localH = computeLocalHijriParts(offset);

    let hText = '';
    let hDayNum = 0;
    if (offset === 0 && hijriStrFromApi) {
      hText = hijriStrFromApi;
      hDayNum = Number(apiHijriDayNum) || localH.dayNum;
    } else {
      hText = localH.text || hijriStrFromApi || '';
      hDayNum = localH.dayNum || Number(apiHijriDayNum) || 0;
    }

    if ($('homeDateLine')) {
      const offTag = offset !== 0 ? ` (${offset > 0 ? '+' : ''}${offset})` : '';
      $('homeDateLine').textContent = `📅 ${hText ? hText + offTag + ' • ' : ''}${greg}`;
    }

    // Special Day Banner (Clean & concise: Friday / Monday-Thursday / White Days 13-14-15 without duplication)
    const banner = $('homeSpecialBanner');
    if (banner) {
      const notes = [];
      const dow = now.getDay();
      const isWhiteDay = (hDayNum === 13 || hDayNum === 14 || hDayNum === 15);
      if (dow === 5) {
        notes.push('🌿 اليوم الجمعة: لا تنسَ قراءة سورة الكهف والإكثار من الصلاة على النبي ﷺ.');
        if (isWhiteDay) notes.push('🌕 اليوم من الأيام البيض — يُستحب صيامه.');
      } else if (dow === 1) {
        notes.push(isWhiteDay ? '🌙 اليوم الإثنين وهو من الأيام البيض — يُستحب صيامه.' : '🌙 اليوم الإثنين — يُستحب صيامه.');
      } else if (dow === 4) {
        notes.push(isWhiteDay ? '🌙 اليوم الخميس وهو من الأيام البيض — يُستحب صيامه.' : '🌙 اليوم الخميس — يُستحب صيامه.');
      } else if (isWhiteDay) {
        notes.push('🌕 اليوم من الأيام البيض — يُستحب صيامه.');
      }
      if (notes.length) {
        banner.style.display = 'block';
        banner.textContent = notes.join('  •  ');
      } else {
        banner.style.display = 'none';
        banner.textContent = '';
      }
    }
  }
  updateHomeDateLine('');
  updateDailyHadithAndDua();

  window.syncHomePrayerDashboard = function(apiData) {
    const todayKey = getLocalDateKeyNow();
    if (apiData && apiData.timings) {
      homeTimings = apiData.timings;
      lastFetchedPrayerDateKey = todayKey;
      localStorage.setItem('manarah_last_timings_date', todayKey);
      if (apiData.date && apiData.date.hijri) {
        const h = apiData.date.hijri;
        // Verify API response date matches today before adopting API Hijri string
        const g = apiData.date.gregorian;
        const apiKey = g ? `${g.year}-${String(g.month && g.month.number || '').padStart(2,'0')}-${String(g.day || '').padStart(2,'0')}` : todayKey;
        if (apiKey === todayKey) {
          updateHomeDateLine(`${h.day} ${h.month.ar} ${h.year} هـ`, Number(h.day));
        } else {
          updateHomeDateLine('');
        }
      } else {
        updateHomeDateLine('');
      }
    } else if (window.prayerTimes) {
      homeTimings = window.prayerTimes;
      updateHomeDateLine('');
    }
    const loc = JSON.parse(localStorage.getItem('manarah_prayer_loc') || '{"city":"Cairo","country":"Egypt"}');
    if ($('homeLocPill')) {
      $('homeLocPill').textContent = loc.mode === 'gps' ? '📍 موقعك (GPS)' : `📍 ${loc.city || 'Cairo'}, ${loc.country || 'Egypt'}`;
    }
    tickNextPrayerCountdown();
  };

  window.refreshTodayDateAndPrayers = async function(forceFetch) {
    const todayKey = getLocalDateKeyNow();
    updateHomeDateLine('');
    updateDailyHadithAndDua();
    if (typeof renderIbadah === 'function') { try { renderIbadah(); } catch (e) {} }
    if (typeof renderHifzTrackerUI === 'function') { try { renderHifzTrackerUI(); } catch (e) {} }

    const savedDate = localStorage.getItem('manarah_last_timings_date') || '';
    if (!forceFetch && lastFetchedPrayerDateKey === todayKey && homeTimings) return;
    if (window.prayerTimes && savedDate === todayKey && !forceFetch) {
      homeTimings = window.prayerTimes;
      window.syncHomePrayerDashboard(null);
      return;
    }

    const loc = JSON.parse(localStorage.getItem('manarah_prayer_loc') || '{"mode":"city","city":"Cairo","country":"Egypt"}');
    const dateParam = getAladhanDateStrNow();
    const isEgypt = /egypt|مصر/i.test(String(loc.country || 'Egypt'));
    const methodQ = isEgypt ? '&method=5' : '';
    try {
      const url = (loc.mode === 'gps' && loc.lat && loc.lon)
        ? `https://api.aladhan.com/v1/timings/${dateParam}?latitude=${loc.lat}&longitude=${loc.lon}${methodQ}`
        : `https://api.aladhan.com/v1/timingsByCity/${dateParam}?city=${encodeURIComponent(loc.city || 'Cairo')}&country=${encodeURIComponent(loc.country || 'Egypt')}${methodQ}`;
      const res = await fetch(url, { cache: 'no-store' }).then(r => r.json());
      if (res && res.data) {
        window.prayerTimes = res.data.timings;
        localStorage.setItem('manarah_last_timings', JSON.stringify(res.data.timings));
        localStorage.setItem('manarah_last_timings_date', todayKey);
        window.syncHomePrayerDashboard(res.data);
      }
    } catch (e) {
      if (window.prayerTimes) window.syncHomePrayerDashboard(null);
    }
  };

  function tickNextPrayerCountdown() {
    // AUTOMATIC MIDNIGHT / NEW-DAY ROLLOVER DETECTION!
    const currentKey = getLocalDateKeyNow();
    if (currentKey !== lastRenderedHomeDateKey) {
      window.refreshTodayDateAndPrayers(true);
    }
    if (!homeTimings) return;
    const now = new Date();
    const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const fard = [['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
    let nextKey = null, nextName = '', diffSec = 0;

    for (const [k, ar] of fard) {
      const raw = String(homeTimings[k] || '').split(' ')[0];
      const [h, m] = raw.split(':').map(Number);
      if (isNaN(h) || isNaN(m)) continue;
      const pSec = h * 3600 + m * 60;
      if (pSec > nowSec) {
        nextKey = k; nextName = ar; diffSec = pSec - nowSec;
        break;
      }
    }
    if (!nextKey) {
      const raw = String(homeTimings.Fajr || '05:00').split(' ')[0];
      const [h, m] = raw.split(':').map(Number);
      nextKey = 'Fajr'; nextName = 'الفجر (غداً)';
      diffSec = (24 * 3600 - nowSec) + (h * 3600 + m * 60);
    }

    const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
    const ss = String(diffSec % 60).padStart(2, '0');
    if ($('homeNextPrayerLabel')) $('homeNextPrayerLabel').textContent = `🕌 المتبقي على أذان ${nextName}`;
    if ($('homeCountdown')) $('homeCountdown').textContent = `${hh}:${mm}:${ss}`;

    const strip = $('homePrayerStrip');
    if (strip) {
      strip.innerHTML = STRIP_PRAYERS.map(([k, ar]) => {
        const tm = formatTime12(homeTimings[k]);
        const isNext = (k === nextKey);
        return `<div class="prayer-pill ${isNext ? 'next' : ''}">${ar}<b>${tm}</b></div>`;
      }).join('');
    }
  }
  setInterval(tickNextPrayerCountdown, 1000);

  // Auto-sync whenever the user wakes the phone or returns to Manarah on a new day!
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) window.refreshTodayDateAndPrayers(getLocalDateKeyNow() !== lastFetchedPrayerDateKey);
  });
  window.addEventListener('focus', () => {
    if (getLocalDateKeyNow() !== lastRenderedHomeDateKey) window.refreshTodayDateAndPrayers(true);
  });
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
    window.Capacitor.Plugins.App.addListener('appStateChange', st => {
      if (st && st.isActive) window.refreshTodayDateAndPrayers(getLocalDateKeyNow() !== lastFetchedPrayerDateKey);
    });
  }

  // Initial boot fetch for today's exact prayer times & Hijri date
  window.refreshTodayDateAndPrayers(true);

// ---- 3. DEDICATED "ميزان يومك" (MIZAN YOUMAK — SELF-ACCOUNTABILITY & SPIRITUAL GROWTH ENGINE v9.2.7) ----
  const MIZAN_PRAYERS = [
    { id: 'fajr', label: 'صلاة الفجر', short: 'الفجر', ico: '🌅' },
    { id: 'dhuhr', label: 'صلاة الظهر', short: 'الظهر', ico: '☀️' },
    { id: 'asr', label: 'صلاة العصر', short: 'العصر', ico: '🌤️' },
    { id: 'maghrib', label: 'صلاة المغرب', short: 'المغرب', ico: '🌇' },
    { id: 'isha', label: 'صلاة العشاء', short: 'العشاء', ico: '🌙' }
  ];

  const MIZAN_CATEGORIES = {
    nawafil: [
      { id: 'sunnah', label: '🕌 السنن الرواتب (12 ركعة)' },
      { id: 'duha', label: '☀️ صلاة الضحى' },
      { id: 'witr', label: '✨ الوتر وقيام الليل' },
      { id: 'fasting', label: '🌙 صيام التطوع' }
    ],
    quranZikr: [
      { id: 'quran', label: '📖 ورد القرآن الكريم' },
      { id: 'sabah', label: '🌅 أذكار الصباح' },
      { id: 'masaa', label: '🌆 أذكار المساء' },
      { id: 'sleep_azkar', label: '🛌 أذكار النوم والملك' },
      { id: 'salawat', label: '🕌 الصلاة على النبي ﷺ' },
      { id: 'istighfar100', label: '💧 استغفار اليوم (100×)' }
    ],
    hearts: [
      { id: 'sadaqah', label: '🤝 صدقة اليوم (ولو يسيرة)' },
      { id: 'parents', label: '❤️ برّ الوالدين أو الدعاء لهما' },
      { id: 'silah', label: '📞 صلة رحم أو إدخال سرور' },
      { id: 'tongue', label: '🤐 حفظ اللسان والسمع والبصر' },
      { id: 'khabeeah', label: '🌿 عمل خبيئة بينك وبين الله' }
    ]
  };

  const MIZAN_CHALLENGES = [
    'صلِّ ركعتين خفيفتين في جوف الليل أو قبل النوم وادعُ الله بما في قلبك.',
    'تصدّق اليوم بصدقة خفية لا يعلم بها أحد، ولو بمبلغ يسير أو إطعام طائر.',
    'استغفر الله 100 مرة بقلب حاضر واستشعر مغفرته ورحمته.',
    'اتصل بأحد والديك أو رحمك وأدخل السرور على قلبه بكلمة طيبة.',
    'اقرأ سورة الملك بتدبّر قبل النوم واجعلها ورداً ثابتاً كل ليلة.',
    'صلِّ على النبي ﷺ 100 مرة اليوم بنية تفريج الهمّ ونيل الشفاعة.',
    'احفظ لسانك اليوم كاملاً عن أي غيبة أو سخرية أو كلمة تجرح أحداً.',
    'بكّر لصلاة واحدة على الأقل اليوم واجلس بعدها تذكر الله 5 دقائق.',
    'اعفُ بقلبك عن شخص أساء إليك ابتغاء وجه الله ومغفرته.',
    'احفظ 3 آيات جديدة من كتاب الله وكررها في صلاتك اليوم.',
    'حافظ على الوضوء طوال اليوم، وكلما أحدثت توضأ وصلِّ ركعتين.',
    'ادعُ لثلاثة من أهلك أو أصدقائك بظهر الغيب — ولك بمثلٍ بإذن الله.',
    'اقرأ أذكار الصباح والمساء بتأنٍّ وتدبّر لمعانيها دون عجلة.',
    'تعلّم اليوم حديثاً نبوياً واحداً وطبّقه عملياً في يومك.',
    'أغلق هاتفك 20 دقيقة واجلس في خلوة مع القرآن والذكر فقط.',
    'امشِ إلى المسجد على طهارة واستشعر أن كل خطوة ترفع درجة وتحطّ خطيئة.',
    'ردّد «سبحان الله وبحمده» 100 مرة — تُحطّ بها الخطايا وإن كانت مثل زبد البحر.',
    'قلّل من فضول الكلام والنظر اليوم واستبدله بالتسبيح والتحميد.',
    'أعن شخصاً في حاجة أو يسّر على متعثّر بابتسامة أو خدمة صادقة.',
    'صلِّ صلاة الضحى اليوم فهي صدقة عن كل مفصل من مفاصل جسدك.'
  ];

  let mizanSelectedDateKey = getLocalDateKeyNow();
  let mizanChallengeOffset = 0;

  function getMizanStore() {
    let st = {};
    try { st = JSON.parse(localStorage.getItem('manarah_mizan_v1') || '{}'); } catch (e) { st = {}; }
    if (!st.days) st.days = {};
    if (!Array.isArray(st.customHabits)) st.customHabits = [];
    if (!st.qada) st.qada = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };

    // One-time seamless migration from legacy manarah_ibadah_log so users keep their past progress & streaks!
    if (!st._migratedLegacy) {
      try {
        const legacy = JSON.parse(localStorage.getItem('manarah_ibadah_log') || '{}');
        Object.keys(legacy).forEach(dk => {
          const arr = Array.isArray(legacy[dk]) ? legacy[dk] : [];
          if (!arr.length) return;
          const dayObj = st.days[dk] || { prayers: {}, checks: {}, custom: {}, istighfar: 0, challengeDone: false, reflection: {} };
          arr.forEach(id => {
            if (['fajr','dhuhr','asr','maghrib','isha'].includes(id)) {
              if (!dayObj.prayers[id]) dayObj.prayers[id] = 'ontime';
            } else {
              dayObj.checks[id] = true;
            }
          });
          st.days[dk] = dayObj;
        });
      } catch (e) {}
      st._migratedLegacy = true;
      saveMizanStore(st);
    }
    return st;
  }

  function saveMizanStore(st) {
    try { localStorage.setItem('manarah_mizan_v1', JSON.stringify(st)); } catch (e) {}
  }

  function getMizanDay(st, dateKey) {
    if (!st.days[dateKey]) {
      st.days[dateKey] = { prayers: {}, checks: {}, custom: {}, istighfar: 0, challengeDone: false, reflection: {} };
    }
    const d = st.days[dateKey];
    if (!d.prayers) d.prayers = {};
    if (!d.checks) d.checks = {};
    if (!d.custom) d.custom = {};
    if (!d.reflection) d.reflection = {};
    return d;
  }

  function shiftDateKey(baseKey, deltaDays) {
    const [y, m, d] = baseKey.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function computeMizanDayScore(st, dateKey) {
    const d = st.days && st.days[dateKey];
    if (!d) return { pct: 0, fardDone: 0, jamaahCount: 0, checksCount: 0 };
    // Weighted score: 5 Fard prayers = 50 pts (jamaah=10, ontime=8, qada=4), Worship & Heart deeds + custom + challenge = 50 pts
    let fardPts = 0, fardDone = 0, jamaahCount = 0;
    MIZAN_PRAYERS.forEach(p => {
      const v = d.prayers && d.prayers[p.id];
      if (v === 'jamaah') { fardPts += 10; fardDone++; jamaahCount++; }
      else if (v === 'ontime') { fardPts += 8; fardDone++; }
      else if (v === 'qada') { fardPts += 4; fardDone++; }
    });
    const allCheckIds = [
      ...MIZAN_CATEGORIES.nawafil.map(x => x.id),
      ...MIZAN_CATEGORIES.quranZikr.map(x => x.id),
      ...MIZAN_CATEGORIES.hearts.map(x => x.id)
    ];
    let doneChecks = 0;
    allCheckIds.forEach(id => { if (d.checks && d.checks[id]) doneChecks++; });
    (st.customHabits || []).forEach(h => { if (d.custom && d.custom[h.id]) doneChecks++; });
    const bonusPts = Math.min(50, Math.round((doneChecks / Math.max(8, Math.min(12, allCheckIds.length))) * 44) + (d.challengeDone ? 6 : 0));
    const pct = Math.min(100, fardPts + bonusPts);
    return { pct, fardDone, jamaahCount, checksCount: doneChecks };
  }

  function computeMizanStreaks(st) {
    const today = getLocalDateKeyNow();
    let current = 0;
    for (let i = 0; i < 365; i++) {
      const dk = shiftDateKey(today, -i);
      const sc = computeMizanDayScore(st, dk);
      if (sc.pct >= 40) current++;
      else if (i > 0) break;
    }
    // Best streak across stored dates
    const keys = Object.keys(st.days || {}).sort();
    let best = current, run = 0, prev = '';
    keys.forEach(k => {
      const sc = computeMizanDayScore(st, k);
      if (sc.pct >= 40) {
        run = (prev && shiftDateKey(prev, 1) === k) ? run + 1 : 1;
        if (run > best) best = run;
        prev = k;
      } else {
        run = 0; prev = '';
      }
    });
    return { current, best };
  }

  function getSpiritualRankTitle(pct) {
    if (pct >= 90) return '🏆 مُحسن مُثابر';
    if (pct >= 75) return '🌟 مُقبِل على الله';
    if (pct >= 55) return '🌿 صاحب همّة';
    if (pct >= 30) return '✨ سائر على الطريق';
    return '🌱 بداية طيبة';
  }

  function getChallengeTextForDate(dateKey) {
    const [y, m, d] = dateKey.split('-').map(Number);
    const idx = (Math.floor(Date.UTC(y, m - 1, d) / 864e5) + mizanChallengeOffset) % MIZAN_CHALLENGES.length;
    return MIZAN_CHALLENGES[(idx + MIZAN_CHALLENGES.length) % MIZAN_CHALLENGES.length];
  }

  // Sync today's Mizan summary card on Home Screen
  function renderIbadahTracker() {
    const st = getMizanStore();
    const today = getLocalDateKeyNow();
    const sc = computeMizanDayScore(st, today);
    const streaks = computeMizanStreaks(st);

    if ($('ibadahPctBadge')) $('ibadahPctBadge').textContent = `${sc.pct}%`;
    if ($('ibadahProgressFill')) $('ibadahProgressFill').style.width = sc.pct + '%';
    if ($('ibadahStreakBadge')) $('ibadahStreakBadge').textContent = `🔥 ثبات: ${streaks.current} يوم`;
    if ($('mizanHomeSubtitle')) {
      $('mizanHomeSubtitle').textContent = sc.pct > 0
        ? `${getSpiritualRankTitle(sc.pct)} • أتممت ${sc.fardDone}/5 فرائض و ${sc.checksCount} من النوافل والأذكار اليوم.`
        : 'سجّل صلواتك، نوافل يومك، تحدي اليوم، ووقفة ما قبل النوم.';
    }

    const mini = $('mizanHomeMiniPrayers');
    if (mini) {
      const dayObj = st.days[today] || { prayers: {} };
      mini.innerHTML = MIZAN_PRAYERS.map(p => {
        const v = (dayObj.prayers && dayObj.prayers[p.id]) || '';
        const cls = v ? ('st-' + v) : '';
        const mark = v === 'jamaah' ? '🕌' : (v === 'ontime' ? '✅' : (v === 'qada' ? '⏳' : '⬜'));
        return `<div class="mizan-mini-dot ${cls}">${mark} ${p.short}</div>`;
      }).join('');
    }

    // Show yesterday's intention for today on the Home Card if present!
    const yestKey = shiftDateKey(today, -1);
    const yestIntention = st.days[yestKey] && st.days[yestKey].reflection && st.days[yestKey].reflection.tomorrow;
    const noteEl = $('mizanHomeIntentionNote');
    if (noteEl) {
      if (yestIntention) {
        noteEl.style.display = 'block';
        noteEl.textContent = '🎯 نيتك لليوم (كتبتها أمس): ' + yestIntention;
      } else {
        noteEl.style.display = 'none';
      }
    }
  }
  window.renderIbadah = renderIbadahTracker;

  window.renderMizanPage = function() {
    const st = getMizanStore();
    const today = getLocalDateKeyNow();
    if (!mizanSelectedDateKey) mizanSelectedDateKey = today;
    const dk = mizanSelectedDateKey;
    const dayObj = getMizanDay(st, dk);
    const sc = computeMizanDayScore(st, dk);
    const yestSc = computeMizanDayScore(st, shiftDateKey(dk, -1));
    const streaks = computeMizanStreaks(st);

    // Date heading
    const [yy, mm, dd] = dk.split('-').map(Number);
    const dtObj = new Date(yy, mm - 1, dd);
    const arDate = dtObj.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
    if ($('mizanViewingDateLbl')) $('mizanViewingDateLbl').textContent = (dk === today ? 'اليوم • ' : 'مراجعة يوم • ') + arDate;
    if ($('mizanBackToTodayBtn')) $('mizanBackToTodayBtn').style.display = (dk === today) ? 'none' : 'inline-block';

    // Hero stats
    if ($('mizanHeroPct')) $('mizanHeroPct').textContent = sc.pct + '%';
    if ($('mizanHeroRank')) $('mizanHeroRank').textContent = getSpiritualRankTitle(sc.pct);
    if ($('mizanHeroBar')) $('mizanHeroBar').style.width = sc.pct + '%';
    if ($('mizanStreakPill')) $('mizanStreakPill').textContent = `🔥 ثبات: ${streaks.current} يوم`;
    if ($('mizanBestStreakPill')) $('mizanBestStreakPill').textContent = `🏆 أفضل سلسلة: ${streaks.best}`;
    if ($('mizanDeltaPill')) {
      const diff = sc.pct - yestSc.pct;
      $('mizanDeltaPill').textContent = diff > 0 ? `📈 +${diff}% عن اليوم السابق` : (diff < 0 ? `📉 ${diff}% عن اليوم السابق` : '⚖️ مساوٍ لليوم السابق');
    }

    // 7-Day Heatmap
    const hm = $('mizanWeekHeatmap');
    if (hm) {
      const cells = [];
      for (let i = 6; i >= 0; i--) {
        const k = shiftDateKey(today, -i);
        const [cy, cm, cd] = k.split('-').map(Number);
        const cdt = new Date(cy, cm - 1, cd);
        const dShort = i === 0 ? 'اليوم' : cdt.toLocaleDateString('ar-EG', { weekday: 'short' });
        const csc = computeMizanDayScore(st, k);
        const lv = csc.pct >= 75 ? 'lv-high' : (csc.pct >= 45 ? 'lv-mid' : (csc.pct > 0 ? 'lv-low' : ''));
        cells.push(`<button type="button" class="mizan-day-cell ${lv} ${k === dk ? 'selected' : ''}" onclick="selectMizanDateKey('${k}')"><span class="d-name">${dShort}</span><span class="d-pct">${csc.pct}%</span></button>`);
      }
      hm.innerHTML = cells.join('');
    }

    // Carried Intention from previous night
    const prevKey = shiftDateKey(dk, -1);
    const carried = st.days[prevKey] && st.days[prevKey].reflection && st.days[prevKey].reflection.tomorrow;
    const cBox = $('mizanCarriedIntentionBox');
    if (cBox) {
      if (carried) {
        cBox.style.display = 'block';
        cBox.innerHTML = `<strong style="color:#059669;font-size:0.86rem;">🎯 نيتك لهذا اليوم (من خلوتك الليلة الماضية):</strong><div style="font-weight:700;margin-top:3px;">«${carried}»</div>`;
      } else {
        cBox.style.display = 'none';
      }
    }

    // Daily Challenge
    if ($('mizanChallengeText')) $('mizanChallengeText').textContent = getChallengeTextForDate(dk);
    const chBtn = $('mizanChallengeBtn');
    if (chBtn) {
      chBtn.textContent = dayObj.challengeDone ? '🏆 تم إنجاز التحدي ✓' : '✅ أتممت تحدي اليوم';
      chBtn.className = dayObj.challengeDone ? 'btn btn-sm' : 'btn btn-sm btn-gold';
    }

    // 5 Fard Prayers with 4 Quality Levels
    if ($('mizanFardSummaryBadge')) $('mizanFardSummaryBadge').textContent = `${sc.fardDone} / 5 صلوات (${sc.jamaahCount} جماعة)`;
    const pList = $('mizanPrayersList');
    if (pList) {
      pList.innerHTML = MIZAN_PRAYERS.map(p => {
        const cur = dayObj.prayers[p.id] || '';
        const rowCls = cur ? ('st-' + cur) : '';
        return `<div class="mizan-prayer-row ${rowCls}">
          <div class="mizan-prayer-title"><span>${p.ico}</span><span>${p.label}</span></div>
          <div class="mizan-prayer-btns">
            <button type="button" class="mp-lvl-btn ${cur === 'jamaah' ? 'active-jamaah' : ''}" onclick="setMizanPrayerLevel('${p.id}','jamaah')">🕌 جماعة</button>
            <button type="button" class="mp-lvl-btn ${cur === 'ontime' ? 'active-ontime' : ''}" onclick="setMizanPrayerLevel('${p.id}','ontime')">✅ بوقتها</button>
            <button type="button" class="mp-lvl-btn ${cur === 'qada' ? 'active-qada' : ''}" onclick="setMizanPrayerLevel('${p.id}','qada')">⏳ قضاء</button>
            <button type="button" class="mp-lvl-btn ${cur === 'missed' ? 'active-missed' : ''}" onclick="setMizanPrayerLevel('${p.id}','missed')">✕ فاتت</button>
          </div>
        </div>`;
      }).join('');
    }

    // Categorized Worship & Heart Deeds
    const renderCat = (elId, items) => {
      const el = $(elId);
      if (!el) return;
      el.innerHTML = items.map(it => {
        const on = !!dayObj.checks[it.id];
        return `<button type="button" class="mizan-check-tile ${on ? 'checked' : ''}" onclick="toggleMizanCheck('${it.id}')"><span>${it.label}</span><span>${on ? '✅' : '⬜'}</span></button>`;
      }).join('');
    };
    renderCat('mizanCatNawafil', MIZAN_CATEGORIES.nawafil);
    renderCat('mizanCatQuranZikr', MIZAN_CATEGORIES.quranZikr);
    renderCat('mizanCatHearts', MIZAN_CATEGORIES.hearts);

    // Custom Personal Habits
    const cList = $('mizanCustomHabitsList');
    if (cList) {
      if (!st.customHabits.length) {
        cList.innerHTML = '<div class="meta" style="font-size:0.8rem;grid-column:1/-1;">لم تُضف عادات خاصة بعد — أضف وردك أو عادتك الإيمانية بالأعلى لتظهر هنا يومياً.</div>';
      } else {
        cList.innerHTML = st.customHabits.map(h => {
          const on = !!dayObj.custom[h.id];
          return `<div class="mizan-check-tile ${on ? 'checked' : ''}" onclick="toggleMizanCustomHabit('${h.id}')">
            <span>${on ? '✅' : '⬜'} ${h.label}</span>
            <button type="button" style="background:none;border:none;color:#DC2626;cursor:pointer;font-size:0.82rem;padding:0 4px;" onclick="event.stopPropagation();deleteMizanCustomHabit('${h.id}')" title="حذف">✕</button>
          </div>`;
        }).join('');
      }
    }

    // Istighfar Counter
    if ($('mizanIstighfarBadge')) $('mizanIstighfarBadge').textContent = `استغفارك: ${dayObj.istighfar || 0}`;

    // Qada Prayers Bank
    const qTotal = Object.values(st.qada || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    if ($('mizanQadaTotalBadge')) $('mizanQadaTotalBadge').textContent = `المتبقي: ${qTotal} صلاة`;
    const qGrid = $('mizanQadaGrid');
    if (qGrid) {
      qGrid.innerHTML = MIZAN_PRAYERS.map(p => {
        const cnt = Number((st.qada && st.qada[p.id]) || 0);
        return `<div class="mizan-qada-box">
          <div style="font-weight:800;font-size:0.84rem;">${p.ico} ${p.short}</div>
          <div class="mizan-qada-cnt">${cnt}</div>
          <div style="display:flex;gap:4px;justify-content:center;">
            <button type="button" class="btn btn-sm btn-gold" style="padding:3px 7px;font-size:0.72rem;" onclick="adjustMizanQada('${p.id}',-1)">✅ قضيتُ</button>
            <button type="button" class="btn btn-sm btn-outline" style="padding:3px 7px;font-size:0.72rem;" onclick="adjustMizanQada('${p.id}',1)">+1</button>
          </div>
        </div>`;
      }).join('');
    }

    // Bedtime Reflection inputs
    const ref = dayObj.reflection || {};
    if ($('mizanGratitudeInp')) $('mizanGratitudeInp').value = ref.gratitude || '';
    if ($('mizanRepentInp')) $('mizanRepentInp').value = ref.repent || '';
    if ($('mizanTomorrowInp')) $('mizanTomorrowInp').value = ref.tomorrow || '';
    if ($('mizanReminderTimeInp')) $('mizanReminderTimeInp').value = localStorage.getItem('manarah_mizan_rem_time') || '22:00';

    // Reflection Archive
    const arch = $('mizanReflectionArchive');
    if (arch) {
      const entries = Object.keys(st.days || {}).sort().reverse().filter(k => {
        const r = st.days[k] && st.days[k].reflection;
        return r && (r.gratitude || r.repent || r.tomorrow);
      }).slice(0, 14);
      arch.innerHTML = entries.length ? entries.map(k => {
        const r = st.days[k].reflection;
        return `<div class="fed-box" style="margin-bottom:7px;padding:8px 10px;font-size:0.82rem;">
          <strong style="color:var(--gold);">📅 ${k}</strong>
          ${r.gratitude ? `<div>🌟 <b>نعمة:</b> ${r.gratitude}</div>` : ''}
          ${r.repent ? `<div>💭 <b>استغفار:</b> ${r.repent}</div>` : ''}
          ${r.tomorrow ? `<div>🎯 <b>نية الغد:</b> ${r.tomorrow}</div>` : ''}
        </div>`;
      }).join('') : '<span class="meta" style="font-size:0.8rem;">لا توجد وقفات محفوظة بعد — اكتب أول وقفة امتنان ونية لغدٍ!</span>';
    }

    // Weekly Analytics Grid
    const wGrid = $('mizanWeeklyStatsGrid');
    if (wGrid) {
      let wAvg = 0, wJamaah = 0, wFard = 0, wQuranDays = 0, wAzkarDays = 0, wIstighfar = 0;
      for (let i = 0; i < 7; i++) {
        const k = shiftDateKey(today, -i);
        const s7 = computeMizanDayScore(st, k);
        const d7 = st.days[k];
        wAvg += s7.pct; wJamaah += s7.jamaahCount; wFard += s7.fardDone;
        if (d7 && d7.checks && d7.checks.quran) wQuranDays++;
        if (d7 && d7.checks && (d7.checks.sabah || d7.checks.masaa)) wAzkarDays++;
        if (d7 && d7.istighfar) wIstighfar += Number(d7.istighfar) || 0;
      }
      wAvg = Math.round(wAvg / 7);
      wGrid.innerHTML = [
        ['متوسط الهمّة', wAvg + '%'],
        ['صلوات الفرض', `${wFard} / 35`],
        ['صلوات الجماعة', `${wJamaah} صلاة`],
        ['أيام ورد القرآن', `${wQuranDays} / 7`],
        ['أيام الأذكار', `${wAzkarDays} / 7`],
        ['استغفار الأسبوع', wIstighfar.toLocaleString('ar-EG')]
      ].map(([l, v]) => `<div class="mizan-stat-card"><div class="mizan-stat-val">${v}</div><div class="mizan-stat-lbl">${l}</div></div>`).join('');
    }

    renderIbadahTracker();
  };

  window.selectMizanDateKey = function(dk) {
    mizanSelectedDateKey = dk;
    renderMizanPage();
  };

  window.setMizanPrayerLevel = function(pId, lvl) {
    const st = getMizanStore();
    const d = getMizanDay(st, mizanSelectedDateKey);
    const prev = d.prayers[pId] || '';
    d.prayers[pId] = (prev === lvl) ? '' : lvl;
    // If marked missed, gently offer to increment Qada counter? Better: auto-log only if user explicitly taps +1 in Qada
    saveMizanStore(st);
    if (navigator.vibrate) navigator.vibrate(18);
    renderMizanPage();
  };

  window.toggleMizanCheck = function(id) {
    const st = getMizanStore();
    const d = getMizanDay(st, mizanSelectedDateKey);
    d.checks[id] = !d.checks[id];
    saveMizanStore(st);
    if (navigator.vibrate) navigator.vibrate(15);
    renderMizanPage();
  };

  window.toggleMizanChallengeDone = function() {
    const st = getMizanStore();
    const d = getMizanDay(st, mizanSelectedDateKey);
    d.challengeDone = !d.challengeDone;
    saveMizanStore(st);
    if (d.challengeDone && navigator.vibrate) navigator.vibrate([30, 30, 50]);
    renderMizanPage();
  };

  window.cycleMizanChallenge = function() {
    mizanChallengeOffset = (mizanChallengeOffset + 1) % MIZAN_CHALLENGES.length;
    renderMizanPage();
  };

  window.addMizanCustomHabit = function() {
    const inp = $('mizanNewHabitInp');
    const txt = (inp && inp.value || '').trim();
    if (!txt) return;
    const st = getMizanStore();
    st.customHabits.push({ id: 'ch_' + Date.now(), label: txt });
    saveMizanStore(st);
    if (inp) inp.value = '';
    renderMizanPage();
  };

  window.toggleMizanCustomHabit = function(id) {
    const st = getMizanStore();
    const d = getMizanDay(st, mizanSelectedDateKey);
    d.custom[id] = !d.custom[id];
    saveMizanStore(st);
    renderMizanPage();
  };

  window.deleteMizanCustomHabit = function(id) {
    const st = getMizanStore();
    st.customHabits = (st.customHabits || []).filter(x => x.id !== id);
    saveMizanStore(st);
    renderMizanPage();
  };

  window.tapMizanIstighfar = function(inc) {
    const st = getMizanStore();
    const d = getMizanDay(st, mizanSelectedDateKey);
    d.istighfar = (Number(d.istighfar) || 0) + (inc || 1);
    if (d.istighfar >= 100) d.checks.istighfar100 = true;
    saveMizanStore(st);
    if (navigator.vibrate) navigator.vibrate(12);
    renderMizanPage();
  };

  window.resetMizanIstighfarToday = function() {
    const st = getMizanStore();
    const d = getMizanDay(st, mizanSelectedDateKey);
    d.istighfar = 0;
    saveMizanStore(st);
    renderMizanPage();
  };

  window.adjustMizanQada = function(pId, delta) {
    const st = getMizanStore();
    st.qada[pId] = Math.max(0, (Number(st.qada[pId]) || 0) + delta);
    saveMizanStore(st);
    if (navigator.vibrate) navigator.vibrate(18);
    renderMizanPage();
  };

  window.saveMizanReflection = function() {
    const st = getMizanStore();
    const d = getMizanDay(st, mizanSelectedDateKey);
    d.reflection = {
      gratitude: ($('mizanGratitudeInp') && $('mizanGratitudeInp').value || '').trim(),
      repent: ($('mizanRepentInp') && $('mizanRepentInp').value || '').trim(),
      tomorrow: ($('mizanTomorrowInp') && $('mizanTomorrowInp').value || '').trim()
    };
    saveMizanStore(st);
    renderMizanPage();
    alert('🌙 تم حفظ وقفة المحاسبة ونية الغد بنجاح — بارك الله في يومك.');
  };

  window.scheduleMizanNightReminder = async function() {
    const tVal = ($('mizanReminderTimeInp') && $('mizanReminderTimeInp').value) || '22:00';
    localStorage.setItem('manarah_mizan_rem_time', tVal);
    const [hh, mm] = tVal.split(':').map(Number);
    const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (!LN) {
      alert(`✅ تم ضبط موعد تذكير «ميزان يومك» يومياً الساعة ${tVal}.`);
      return;
    }
    try {
      await LN.requestPermissions();
      await LN.cancel({ notifications: [{ id: 9205 }] }).catch(() => {});
      await LN.schedule({
        notifications: [{
          id: 9205,
          title: '⚖️ وقفة ميزان يومك — منارة',
          body: 'خصّص دقيقة قبل النوم لمراجعة صلواتك وأذكارك وتجديد نيتك لغدٍ 🌙',
          channelId: 'manarah_alerts_v1',
          schedule: { on: { hour: isNaN(hh) ? 22 : hh, minute: isNaN(mm) ? 0 : mm }, repeats: true, allowWhileIdle: true }
        }]
      });
      alert(`✅ تم تفعيل تذكير محاسبة ما قبل النوم يومياً الساعة ${tVal}!`);
    } catch (e) {
      alert(`✅ تم حفظ وقت التذكير (${tVal}).`);
    }
  };

  window.shareMizanMotivationCard = function() {
    const st = getMizanStore();
    const sc = computeMizanDayScore(st, mizanSelectedDateKey);
    const streaks = computeMizanStreaks(st);
    const txt = `«حَاسِبُوا أَنْفُسَكُمْ قَبْلَ أَنْ تُحَاسَبُوا»\n\nالحمد لله — همّتي اليوم في «ميزان يومك»: ${sc.pct}% (${getSpiritualRankTitle(sc.pct)})\n🔥 سلسلة الثبات: ${streaks.current} يوم`;
    if (typeof openCardWithText === 'function') openCardWithText(txt, '⚖️ ميزان يومك — تطبيق منارة');
    else copyText(txt);
  };

  // Backward-compatible toggleIbadah alias
  window.toggleIbadah = function(id) {
    if (['fajr','dhuhr','asr','maghrib','isha'].includes(id)) window.setMizanPrayerLevel(id, 'ontime');
    else window.toggleMizanCheck(id);
  };

  renderIbadahTracker();

// ---- 4. QURAN KHATMAH PLANNER & LAST READ & FONT/SEPIA ----
  let quranFontPx = parseInt(localStorage.getItem('manarah_quran_font') || '26', 10);
  window.changeQuranFont = function(delta) {
    quranFontPx = Math.min(40, Math.max(18, quranFontPx + delta));
    localStorage.setItem('manarah_quran_font', String(quranFontPx));
    document.querySelectorAll('#surahAyahs .quran-text').forEach(el => el.style.fontSize = quranFontPx + 'px');
  };
  window.toggleQuranSepia = function() {
    const el = $('surahAyahs');
    if (el) el.classList.toggle('quran-sepia');
  };
  window.saveLastQuranRead = function(surahNum, surahName, ayahNum) {
    const obj = { surahNum, surahName, ayahNum: ayahNum || 1, date: new Date().toLocaleDateString('ar-EG') };
    localStorage.setItem('manarah_last_quran', JSON.stringify(obj));
    renderLastQuranUI();
  };
  function renderLastQuranUI() {
    const obj = JSON.parse(localStorage.getItem('manarah_last_quran') || 'null');
    const txt = obj ? `آخر موضع: سورة ${obj.surahName} — آية ${obj.ayahNum} (${obj.date})` : 'لم تسجل موضع قراءة بعد — ابدأ الآن!';
    if ($('quranLastReadBanner')) $('quranLastReadBanner').textContent = txt;
    if ($('homeLastReadText')) $('homeLastReadText').textContent = obj ? `سورة ${obj.surahName} — آية ${obj.ayahNum}` : 'ابدأ قراءة القرآن الكريم اليوم';
  }
  window.resumeLastQuranRead = function() {
    const obj = JSON.parse(localStorage.getItem('manarah_last_quran') || 'null');
    switchTab('quran');
    if (obj && obj.surahNum) {
      openSurah(obj.surahNum, obj.surahName);
    } else {
      openSurah(1, 'الفاتحة');
    }
  };

  function getKhatmahSet() {
    try { return new Set(JSON.parse(localStorage.getItem('manarah_khatmah_juz') || '[]')); } catch (e) { return new Set(); }
  }
  window.updateKhatmahSummary = function() {
    const done = getKhatmahSet();
    const days = parseInt(($('khatmahDaysSelect') && $('khatmahDaysSelect').value) || '30', 10);
    localStorage.setItem('manarah_khatmah_days', String(days));
    const pagesPerDay = Math.ceil(604 / days);
    const pct = Math.round((done.size / 30) * 100);
    if ($('khatmahPlanText')) $('khatmahPlanText').textContent = `أنجزت ${done.size} من 30 جزءاً (${pct}%) • وردك اليومي المقترح: ${pagesPerDay} صفحة (~${Math.ceil(pagesPerDay / 5)} صفحات بعد كل صلاة)`;
    if ($('khatmahProgressFill')) $('khatmahProgressFill').style.width = pct + '%';
    if ($('homeKhatmahSummary')) $('homeKhatmahSummary').textContent = `أنجزت ${done.size} من 30 جزءاً (${pct}%) • الورد اليومي: ${pagesPerDay} صفحة`;
    const grid = $('khatmahJuzGrid');
    if (grid) {
      grid.innerHTML = Array.from({ length: 30 }, (_, i) => {
        const j = i + 1;
        return `<div class="juz-cell ${done.has(j) ? 'done' : ''}" onclick="toggleKhatmahJuz(${j})">الجزء ${j}</div>`;
      }).join('');
    }
  };
  window.toggleKhatmahJuz = function(j) {
    const done = getKhatmahSet();
    if (done.has(j)) done.delete(j); else done.add(j);
    localStorage.setItem('manarah_khatmah_juz', JSON.stringify(Array.from(done)));
    updateKhatmahSummary();
  };
  window.resetKhatmah = function() {
    if (!confirm('هل تريد تصفير الختمة والبدء من جديد؟')) return;
    localStorage.setItem('manarah_khatmah_juz', '[]');
    updateKhatmahSummary();
  };
  const savedKDays = localStorage.getItem('manarah_khatmah_days');
  if (savedKDays && $('khatmahDaysSelect')) $('khatmahDaysSelect').value = savedKDays;
  renderLastQuranUI();
  updateKhatmahSummary();

  // ---- 5. LIVE ISLAMIC RADIO PLAYER (FIXED v9.3.4 — PINNED OFFICIAL CAIRO/MAKKAH STREAMS + RACE-FREE FAILOVER) ----
  let allRadioStations = (typeof ISLAMIC_RADIOS_DB !== 'undefined') ? ISLAMIC_RADIOS_DB.map(r => ({ ...r, urls: Array.isArray(r.urls) ? [...r.urls] : [] })) : [];
  let activeRadioId = null;
  let activeRadioMirrorIdx = 0;
  let radioConnectTimer = null;
  let radioReqToken = 0;
  let continuousSurahIdx = 1;
  const CONTINUOUS_RECITERS = ['ar.husary', 'ar.minshawi', 'ar.abdulbasitmurattal', 'ar.alafasy', 'ar.mahermuaiqly'];

  function getStationUrls(st) {
    if (!st) return [];
    if (Array.isArray(st.urls) && st.urls.length) return st.urls;
    if (st.url) {
      const httpsUrl = st.url.replace(/^http:\/\//i, 'https://');
      return httpsUrl === st.url ? [st.url] : [httpsUrl, st.url];
    }
    return [];
  }

  function updateRadioMediaSession(title, subtitle) {
    try {
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: title || 'إذاعة القرآن الكريم — منارة',
          artist: subtitle || 'تطبيق منارة — بث مباشر',
          artwork: [{ src: 'icon.png', sizes: '512x512', type: 'image/png' }]
        });
      }
    } catch (e) {}
  }

  function renderRadioMirrorsBar(station) {
    const row = $('radioMirrorsRow');
    if (!row) return;
    const urls = getStationUrls(station);
    if (!station || station.mode === 'continuous_surahs' || urls.length <= 1) {
      row.style.display = 'none';
      row.innerHTML = '';
      return;
    }
    row.style.display = 'flex';
    row.innerHTML = '<span class="meta" style="font-size:0.74rem;font-weight:800;align-self:center;">📡 تبديل السيرفر:</span>' +
      urls.map((_, i) => `<button type="button" class="chip ${i === activeRadioMirrorIdx ? 'active' : ''}" style="font-size:0.73rem;padding:3px 9px;" onclick="switchActiveRadioMirror(${i})">خادم ${i + 1}</button>`).join('');
  }

  window.renderRadiosList = function() {
    const grid = $('radioListGrid');
    if (!grid) return;
    const badge = $('radioCountBadge');
    if (badge) badge.textContent = allRadioStations.length;
    const q = normalizeAr(($('radioSearchInput') && $('radioSearchInput').value) || '');
    const list = q
      ? allRadioStations.filter(r => normalizeAr(`${r.name} ${r.cat}`).includes(q))
      : allRadioStations;

    grid.innerHTML = list.slice(0, 80).map(r => `
      <div class="radio-card ${activeRadioId === r.id ? 'playing' : ''}" onclick="playIslamicRadio('${escapeJs(r.id)}')">
        <div>
          <div style="font-weight:800;font-size:0.86rem;">${r.name}</div>
          <div class="meta" style="font-size:0.75rem;">${r.cat}</div>
        </div>
        <span style="font-size:1.25rem;">${activeRadioId === r.id ? '🔊' : '▶️'}</span>
      </div>
    `).join('') || '<div class="loader">لا توجد إذاعة مطابقة لبحثك.</div>';
  };

  function clearRadioTimer() {
    if (radioConnectTimer) { clearTimeout(radioConnectTimer); radioConnectTimer = null; }
  }

  function playContinuousSurah(surahNumber) {
    const player = $('radioAudioPlayer');
    if (!player) return;
    const myToken = ++radioReqToken;
    clearRadioTimer();
    continuousSurahIdx = ((surahNumber - 1) % 114) + 1;
    const reciter = (document.getElementById('reciterSelect') && document.getElementById('reciterSelect').value) || CONTINUOUS_RECITERS[0];
    const surahName = (typeof SURAHS !== 'undefined' && SURAHS[continuousSurahIdx - 1]) ? SURAHS[continuousSurahIdx - 1] : String(continuousSurahIdx);
    const url = `https://cdn.islamic.network/quran/audio-surah/128/${reciter}/${continuousSurahIdx}.mp3`;
    player.pause();
    player.src = url;
    player.load();
    $('radioNowPlaying').textContent = `⏳ جاري تشغيل سورة ${surahName} (بث منارة المتواصل)...`;
    player.play().then(() => {
      if (myToken !== radioReqToken) return;
      $('radioNowPlaying').textContent = `🔴 يبث الآن: سورة ${surahName} — إذاعة منارة المتواصلة`;
      updateRadioMediaSession(`سورة ${surahName}`, 'إذاعة منارة المتواصلة');
    }).catch(() => {
      if (myToken !== radioReqToken) return;
      $('radioNowPlaying').textContent = `⚠️ اضغط زر التشغيل ▶️ في المشغّل أعلاه لبدء تلاوة سورة ${surahName}.`;
    });
  }

  function tryRadioMirror(station, mirrorIdx) {
    const player = $('radioAudioPlayer');
    if (!player || !station) return;
    clearRadioTimer();
    const myToken = ++radioReqToken;

    if (station.mode === 'continuous_surahs') {
      if ($('radioRetryBtn')) $('radioRetryBtn').style.display = 'none';
      renderRadioMirrorsBar(station);
      const randStart = Math.floor(Math.random() * 114) + 1;
      playContinuousSurah(randStart);
      return;
    }

    const urls = getStationUrls(station);
    if (!urls.length || mirrorIdx >= urls.length) {
      $('radioNowPlaying').textContent = `⚠️ تعذّر الاتصال بـ «${station.name}» حالياً على كل السيرفرات — اضغط «🔁 تجربة خادم آخر» أو جرّب «إذاعة منارة المتواصلة».`;
      if ($('radioRetryBtn')) $('radioRetryBtn').style.display = 'inline-flex';
      renderRadioMirrorsBar(station);
      return;
    }

    activeRadioMirrorIdx = mirrorIdx;
    const rawUrl = urls[mirrorIdx];
    // Bypass stale mobile cache for live radio edge redirects without breaking query strings
    const sep = rawUrl.includes('?') ? '&' : '?';
    const streamUrl = rawUrl.includes('radiojar.com') ? `${rawUrl}${sep}_r=${Date.now()}` : rawUrl;
    const mirrorNote = urls.length > 1 ? ` (خادم ${mirrorIdx + 1}/${urls.length})` : '';
    $('radioNowPlaying').textContent = `⏳ جاري الاتصال بـ: ${station.name}${mirrorNote}...`;
    if ($('radioRetryBtn')) $('radioRetryBtn').style.display = urls.length > 1 ? 'inline-flex' : 'none';
    renderRadioMirrorsBar(station);

    player.pause();
    player.src = streamUrl;
    player.load();

    // Auto-failover ONLY if this exact request token stalls > 9 seconds
    radioConnectTimer = setTimeout(() => {
      if (myToken !== radioReqToken || activeRadioId !== station.id) return;
      if (player.readyState < 2 || player.paused) {
        tryRadioMirror(station, mirrorIdx + 1);
      }
    }, 9000);

    const playPromise = player.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (myToken !== radioReqToken) return;
        // Let error event handle real failures; if blocked by autoplay policy, user can tap ▶️
      });
    }
  }

  const radioPlayerEl = $('radioAudioPlayer');
  if (radioPlayerEl) {
    radioPlayerEl.addEventListener('playing', () => {
      clearRadioTimer();
      const st = allRadioStations.find(x => x.id === activeRadioId);
      if (st && st.mode !== 'continuous_surahs') {
        const urls = getStationUrls(st);
        const srv = urls.length > 1 ? ` (خادم ${activeRadioMirrorIdx + 1})` : '';
        $('radioNowPlaying').textContent = `🔴 يبث الآن: ${st.name}${srv}`;
        updateRadioMediaSession(st.name, st.cat);
      }
    });
    radioPlayerEl.addEventListener('error', () => {
      if (!activeRadioId) return;
      const errToken = radioReqToken;
      clearRadioTimer();
      const st = allRadioStations.find(x => x.id === activeRadioId);
      if (!st) return;
      setTimeout(() => {
        if (errToken !== radioReqToken || activeRadioId !== st.id) return;
        if (st.mode === 'continuous_surahs') {
          playContinuousSurah(continuousSurahIdx + 1);
        } else {
          tryRadioMirror(st, activeRadioMirrorIdx + 1);
        }
      }, 300);
    });
    radioPlayerEl.addEventListener('ended', () => {
      const st = allRadioStations.find(x => x.id === activeRadioId);
      if (!st) return;
      if (st.mode === 'continuous_surahs') {
        playContinuousSurah(continuousSurahIdx + 1);
      } else {
        // Live stream dropped -> auto-reconnect cleanly on next mirror
        const urls = getStationUrls(st);
        const nextIdx = urls.length ? ((activeRadioMirrorIdx + 1) % urls.length) : 0;
        tryRadioMirror(st, nextIdx);
      }
    });
  }

  window.playIslamicRadio = function(id) {
    const st = allRadioStations.find(x => x.id === id);
    if (!st) return;
    activeRadioId = id;
    activeRadioMirrorIdx = 0;
    renderRadiosList();
    tryRadioMirror(st, 0);
  };

  window.switchActiveRadioMirror = function(mirrorIdx) {
    const st = allRadioStations.find(x => x.id === activeRadioId);
    if (!st) return;
    tryRadioMirror(st, mirrorIdx);
  };

  window.retryActiveRadio = function() {
    const st = allRadioStations.find(x => x.id === activeRadioId);
    if (!st) return;
    const urls = getStationUrls(st);
    const nextIdx = urls.length ? ((activeRadioMirrorIdx + 1) % urls.length) : 0;
    tryRadioMirror(st, nextIdx);
  };

  window.stopIslamicRadio = function() {
    radioReqToken++;
    clearRadioTimer();
    activeRadioId = null;
    const player = $('radioAudioPlayer');
    if (player) { player.pause(); player.removeAttribute('src'); player.load(); }
    if ($('radioRetryBtn')) $('radioRetryBtn').style.display = 'none';
    if ($('radioMirrorsRow')) { $('radioMirrorsRow').style.display = 'none'; $('radioMirrorsRow').innerHTML = ''; }
    $('radioNowPlaying').textContent = '⏹️ تم إيقاف البث المباشر.';
    renderRadiosList();
  };

  window.loadMoreLiveRadios = async function(btn) {
    if (btn) { btn.disabled = true; btn.textContent = '⏳ جاري الجلب...'; }
    try {
      let data = null;
      const H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
      if (H) {
        try {
          const r = await H.request({ url: 'https://www.mp3quran.net/api/v3/radios?language=ar', method: 'GET', headers: { Accept: 'application/json' }, connectTimeout: 10000, readTimeout: 12000 });
          if (r && r.status < 400 && r.data) data = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
        } catch (e) {}
      }
      if (!data) {
        const res = await fetch('https://www.mp3quran.net/api/v3/radios?language=ar');
        if (!res.ok) throw 0;
        data = await res.json();
      }
      const liveList = (data && data.radios) ? data.radios : [];
      if (!liveList.length) throw 0;

      // Track existing normalized names & exact URLs — NEVER overwrite pinned official stations (Cairo 98.2 FM / Makkah)!
      const existingNames = new Set(allRadioStations.map(r => normalizeAr(r.name)));
      const existingUrls = new Set(allRadioStations.flatMap(r => getStationUrls(r)));
      let added = 0;

      liveList.forEach(item => {
        if (!item || !item.url || !item.name) return;
        const cleanHttps = item.url.replace(/^http:\/\//i, 'https://');
        const normItemName = normalizeAr(item.name);
        if (existingNames.has(normItemName) || existingUrls.has(cleanHttps)) return;

        existingNames.add(normItemName);
        existingUrls.add(cleanHttps);
        allRadioStations.push({
          id: 'mp3q_' + item.id,
          name: item.name,
          cat: 'إذاعات القرآن الحية',
          urls: cleanHttps === item.url ? [item.url] : [cleanHttps, item.url]
        });
        added++;
      });
      renderRadiosList();
      if (btn) btn.textContent = `✅ تم التحديث (+${added} إذاعة)`;
    } catch (e) {
      if (btn) { btn.disabled = false; btn.textContent = '🔄 جلب +100 إذاعة حية'; }
      $('radioNowPlaying').textContent = '⚠️ تعذر تحديث القائمة الإضافية الآن — إذاعة القاهرة والمحطات الأساسية جاهزة.';
    }
  };

  renderRadiosList();
  if (navigator.onLine) {
    setTimeout(() => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => loadMoreLiveRadios(null), { timeout: 6000 }); else loadMoreLiveRadios(null); }, 4500);
  }

  // ---- 6. SHAREABLE ISLAMIC CARD GENERATOR (HTML5 CANVAS) ----
  let currentCardTheme = 'navy';
  const CARD_THEMES = {
    navy:    { bg1: '#092136', bg2: '#154975', border: '#DFB14B', text: '#FAF8F4', sub: '#F3D27A' },
    emerald: { bg1: '#0A3327', bg2: '#135943', border: '#E3B958', text: '#FFFFFF', sub: '#EBD18E' },
    night:   { bg1: '#0C0F18', bg2: '#1B2234', border: '#C89B3C', text: '#F4F6FA', sub: '#DFB14B' },
    ivory:   { bg1: '#FAF5E8', bg2: '#EFE4CC', border: '#B8860B', text: '#1B2632', sub: '#8A6314' }
  };

  window.setCardTheme = function(t, btn) {
    currentCardTheme = t;
    document.querySelectorAll('#cardThemeChips .chip').forEach(c => c.classList.remove('active'));
    if (btn) btn.classList.add('active');
    drawIslamicCard();
  };
  window.presetCard = function(text, src) {
    $('cardTextInput').value = text;
    $('cardSourceInput').value = src;
    drawIslamicCard();
  };
  window.openCardWithText = function(text, src) {
    $('cardTextInput').value = text;
    $('cardSourceInput').value = src || 'منصة منارة';
    jumpToTool('cardGenToolCard');
    setTimeout(drawIslamicCard, 150);
  };

  function wrapCanvasText(ctx, text, maxWidth) {
    const paragraphs = text.split('\n');
    const lines = [];
    paragraphs.forEach(p => {
      const words = p.trim().split(/\s+/);
      let line = '';
      words.forEach(w => {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = w;
        } else {
          line = test;
        }
      });
      if (line) lines.push(line);
    });
    return lines;
  }

  window.drawIslamicCard = function() {
    const canvas = $('islamicCardCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const th = CARD_THEMES[currentCardTheme] || CARD_THEMES.navy;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, th.bg1);
    grad.addColorStop(1, th.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle Islamic dots background
    ctx.fillStyle = th.border;
    ctx.globalAlpha = 0.08;
    for (let x = 40; x < W; x += 48) {
      for (let y = 40; y < H; y += 48) {
        ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Ornate double border
    ctx.strokeStyle = th.border;
    ctx.lineWidth = 6;
    ctx.strokeRect(32, 32, W - 64, H - 64);
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // Top emblem
    ctx.fillStyle = th.sub;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px Cairo, sans-serif';
    ctx.fillText('✦  منارة للعلم الشرعي  ✦', W / 2, 115);

    // Main wrapped text
    const mainTxt = ($('cardTextInput').value || '').trim() || '﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾';
    const fontSize = mainTxt.length > 160 ? 34 : mainTxt.length > 90 ? 42 : 50;
    ctx.font = `bold ${fontSize}px Amiri, serif`;
    ctx.fillStyle = th.text;
    const lines = wrapCanvasText(ctx, mainTxt, W - 180);
    const lineH = fontSize * 1.65;
    const startY = (H / 2) - ((lines.length - 1) * lineH) / 2;
    lines.forEach((ln, i) => ctx.fillText(ln, W / 2, startY + i * lineH));

    // Source line
    const srcTxt = ($('cardSourceInput').value || '').trim();
    ctx.font = 'bold 28px Cairo, sans-serif';
    ctx.fillStyle = th.sub;
    if (srcTxt) ctx.fillText(srcTxt, W / 2, H - 155);

    // Bottom divider & signature
    ctx.strokeStyle = th.border;
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.moveTo(220, H - 115); ctx.lineTo(W - 220, H - 115); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.font = '600 22px Cairo, sans-serif';
    ctx.fillStyle = th.sub;
    ctx.fillText('تطبيق منارة • Engineer Mohamed Basem', W / 2, H - 82);
  };

  window.downloadIslamicCard = function() {
    drawIslamicCard();
    const canvas = $('islamicCardCanvas');
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `manarah-card-${Date.now()}.png`;
    a.click();
  };

  window.shareIslamicCard = async function() {
    drawIslamicCard();
    const canvas = $('islamicCardCanvas');
    if (navigator.share && canvas.toBlob) {
      canvas.toBlob(async blob => {
        try {
          const file = new File([blob], 'manarah-card.png', { type: 'image/png' });
          await navigator.share({ title: 'بطاقة من تطبيق منارة', files: [file] });
        } catch (e) { downloadIslamicCard(); }
      });
    } else {
      downloadIslamicCard();
    }
  };
  setTimeout(drawIslamicCard, 400);

  // ---- 7. HIJRI OCCASIONS & CONVERTER ----
  function renderOccasions() {
    const box = $('occasionsList');
    if (!box || typeof HIJRI_OCCASIONS_DB === 'undefined') return;
    // Estimate current Hijri month/day via Intl or fallback
    let curM = 1, curD = 1;
    try {
      const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' }).formatToParts(new Date());
      curM = parseInt(parts.find(p => p.type === 'month').value, 10) || 1;
      curD = parseInt(parts.find(p => p.type === 'day').value, 10) || 1;
    } catch (e) {}

    const list = HIJRI_OCCASIONS_DB.map(o => {
      let diffDays = (o.m - curM) * 29.53 + (o.d - curD);
      if (diffDays < 0) diffDays += 354.36;
      return { ...o, daysLeft: Math.round(diffDays) };
    }).sort((a, b) => a.daysLeft - b.daysLeft);

    box.innerHTML = list.map(o => `
      <div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg);padding:7px 10px;border-radius:9px;border:1px solid var(--border);font-size:0.83rem;">
        <span>${o.ico} <strong>${o.name}</strong></span>
        <span class="badge">${o.daysLeft === 0 ? 'اليوم 🎉' : 'بعد ~' + o.daysLeft + ' يوم'}</span>
      </div>
    `).join('');
  }
  renderOccasions();

  window.convertGregToHijri = async function() {
    const val = $('convDateInp').value;
    if (!val) return ($('convDateOut').textContent = '⚠️ اختر تاريخاً ميلادياً أولاً.');
    const [y, m, d] = val.split('-');
    $('convDateOut').textContent = '⏳ جاري التحويل...';
    try {
      const res = await fetch(`https://api.aladhan.com/v1/gToH/${d}-${m}-${y}`).then(r => r.json());
      const h = res.data.hijri;
      $('convDateOut').textContent = `📅 الموافق هجرياً: ${h.weekday.ar}، ${h.day} ${h.month.ar} ${h.year} هـ`;
    } catch (e) {
      try {
        const dt = new Date(`${y}-${m}-${d}T12:00:00`);
        const loc = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(dt);
        $('convDateOut').textContent = `📅 الموافق هجرياً (تقريبي): ${loc}`;
      } catch (e2) {
        $('convDateOut').textContent = '⚠️ تعذر التحويل، تأكد من الاتصال.';
      }
    }
  };

  // ---- 8. INTERACTIVE ISLAMIC QUIZ (30 QUESTIONS) ----
  let quizPool = [], quizIdx = 0, quizCorrect = 0, quizAnswered = 0;
  window.startQuizCategory = function(cat, btn) {
    document.querySelectorAll('#quizCatChips .chip').forEach(c => c.classList.remove('active'));
    if (btn) btn.classList.add('active');
    const all = (typeof ISLAMIC_QUIZ_DB !== 'undefined') ? ISLAMIC_QUIZ_DB : [];
    quizPool = (cat === 'الكل' ? [...all] : all.filter(x => x.cat === cat)).sort(() => Math.random() - 0.5);
    quizIdx = 0; quizCorrect = 0; quizAnswered = 0;
    renderQuizQuestion();
  };
  function renderQuizQuestion() {
    const box = $('quizBodyBox');
    if (!box) return;
    $('quizScoreBadge').textContent = `النقاط: ${quizCorrect} / ${quizAnswered}`;
    if (!quizPool.length) { box.innerHTML = '<div class="loader">لا توجد أسئلة.</div>'; return; }
    if (quizIdx >= quizPool.length) {
      const pct = Math.round((quizCorrect / quizPool.length) * 100);
      box.innerHTML = `
        <div class="fed-box" style="text-align:center;">
          <h3>🏆 أحسنت! أنهيت المسابقة</h3>
          <p style="font-size:1.1rem;font-weight:800;color:var(--gold);margin:8px 0;">نتيجتك: ${quizCorrect} من ${quizPool.length} (${pct}%)</p>
          <button class="btn btn-gold btn-sm" onclick="startQuizCategory('الكل')">🔄 العب مجدداً</button>
        </div>`;
      return;
    }
    const q = quizPool[quizIdx];
    box.innerHTML = `
      <div style="margin-bottom:8px;"><span class="badge">${q.cat} • سؤال ${quizIdx + 1} من ${quizPool.length}</span></div>
      <h3 style="margin-bottom:12px;font-size:1.02rem;">${q.q}</h3>
      <div id="quizOptsWrap">
        ${q.opts.map((o, i) => `<button class="quiz-opt" onclick="answerQuizOpt(${i}, this)">${i + 1}. ${o}</button>`).join('')}
      </div>
      <div id="quizExpBox" style="display:none;margin-top:10px;" class="ai-output"></div>
    `;
  }
  window.answerQuizOpt = function(chosen, btn) {
    const q = quizPool[quizIdx];
    const btns = document.querySelectorAll('#quizOptsWrap .quiz-opt');
    if (btns[0] && btns[0].disabled) return;
    btns.forEach((b, i) => {
      b.disabled = true;
      if (i === q.ans) b.classList.add('correct');
      else if (i === chosen) b.classList.add('wrong');
    });
    quizAnswered++;
    if (chosen === q.ans) quizCorrect++;
    $('quizScoreBadge').textContent = `النقاط: ${quizCorrect} / ${quizAnswered}`;
    const exp = $('quizExpBox');
    exp.style.display = 'block';
    exp.innerHTML = `<strong>${chosen === q.ans ? '✅ إجابة صحيحة!' : '❌ إجابة غير صحيحة — الصواب: ' + q.opts[q.ans]}</strong>\n${q.exp}<div style="margin-top:10px;"><button class="btn btn-gold btn-sm" onclick="nextQuizQuestion()">السؤال التالي ⬅️</button></div>`;
  };
  window.nextQuizQuestion = function() { quizIdx++; renderQuizQuestion(); };
  startQuizCategory('الكل');

  // ---- 9. PRACTICAL STEP-BY-STEP GUIDES ----
  const guidesGrid = $('practicalGuidesGrid');
  if (guidesGrid && typeof PRACTICAL_GUIDES_DB !== 'undefined') {
    guidesGrid.innerHTML = PRACTICAL_GUIDES_DB.map(g => `
      <details class="acc-box">
        <summary>${g.title}</summary>
        <div class="acc-body" style="display:flex;flex-direction:column;gap:6px;">
          ${g.steps.map(s => `<div>${s}</div>`).join('')}
        </div>
      </details>
    `).join('');
  }
})();

/* Footer developer channel & username preserved */


/* ===== مكتبات الكتب المدمجة داخل منارة v9.1.0 (أغلفة + بدائل PDF مضمونة + قارئ PDF عالي الدقة بـ CMap) ===== */
window.EMBED_SITES = [
  { name: 'مكتبة التراث الشاملة', ico: '🏛️', url: 'https://shamela.ws/', search: 'https://shamela.ws/search?q={q}', host: 'shamela.ws', archQ: 'المكتبة الشاملة' },
  { name: 'خزانة الكتب المصوّرة (الوقفية)', ico: '📄', url: 'https://waqfeya.net/', search: 'https://waqfeya.net/search.php?q={q}', host: 'waqfeya.net', archQ: 'المكتبة الوقفية' },
  { name: 'مكتبة هنداوي النصية', ico: '📖', url: 'https://www.hindawi.org/books/', search: 'https://www.hindawi.org/search/keyword/{q}/', host: 'hindawi.org', archQ: 'مؤسسة هنداوي' },
  { name: 'دار الإسلام للكتب', ico: '🕌', url: 'https://islamhouse.com/ar/', search: 'https://islamhouse.com/ar/search?q={q}', host: 'islamhouse.com', archQ: 'دار الإسلام islamhouse' },
  { name: 'مكتبة طريق الإسلام', ico: '📚', url: 'https://ar.islamway.net/books', search: 'https://ar.islamway.net/search?query={q}&type=book', host: 'islamway.net', archQ: 'طريق الإسلام كتب' },
  { name: 'مكتبة الدرر العلمية', ico: '📜', url: 'https://dorar.net/feqhia', search: 'https://dorar.net/feqhia/search?q={q}', host: 'dorar.net', archQ: 'الدرر السنية' },
  { name: 'مكتبة الألوكة', ico: '✍️', url: 'https://www.alukah.net/library/', search: 'https://www.alukah.net/search/?q={q}', host: 'alukah.net', archQ: 'شبكة الألوكة' },
  { name: 'مكتبة ابن باز والبحوث', ico: '⚖️', url: 'https://binbaz.org.sa/books', search: 'https://binbaz.org.sa/search?q={q}', host: 'binbaz.org.sa', archQ: 'ابن باز' }
];

const siteHist = [];
let activeEmbedCfg = null;
let pdfZoomMultiplier = 1.0;

function isAllowedLibraryHost(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^www\./, '');
  if (h === 'archive.org' || h.endsWith('.archive.org')) return true;
  return window.EMBED_SITES.some(cfg => h === cfg.host || h.endsWith('.' + cfg.host));
}

async function siteFetch(url) { return await manarahLiveFetchText(url, 13000); }

function resolveImgUrl(imgEl, baseUrl) {
  if (!imgEl) return '';
  const raw = imgEl.getAttribute('data-src') || imgEl.getAttribute('data-lazy-src') || imgEl.getAttribute('src') || '';
  if (!raw || raw.startsWith('data:') || /logo|icon|avatar|spinner|placeholder/i.test(raw)) return '';
  try {
    const u = new URL(raw, baseUrl);
    return /^https?:$/.test(u.protocol) ? u.href : '';
  } catch (e) { return ''; }
}

function parseEmbeddedLibraryPage(html, baseUrl) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,nav,header,footer,aside,form,iframe,noscript,svg,select,input,video,audio,.navbar,.footer,.header,.hero-banner,.stats,.counter,.ads,.ad,.social,.share,.comments,.breadcrumb,.related,.sidebar').forEach(e => e.remove());

  const pageTitle = manarahSanitizeBrand((doc.querySelector('h1') && doc.querySelector('h1').textContent) || doc.title || '');
  const root = doc.querySelector('main,article,#content,.content,#main,.books-list,.book-content,.nass') || doc.body;

  const pdfLinks = [], bookCards = [], catLinks = [];
  const navLinks = { next: '', prev: '' };
  const seenUrls = new Set();

  for (const a of root.querySelectorAll('a[href]')) {
    const rawHref = (a.getAttribute('href') || '').trim();
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) continue;
    let u; try { u = new URL(rawHref, baseUrl); } catch (e) { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    const href = u.href;
    const text = manarahSanitizeBrand((a.textContent || a.getAttribute('title') || '').replace(/\s+/g, ' ').trim());
    const isPdf = /\.pdf(\?|#|$)/i.test(href) || /archive\.org\/download\/.+\.pdf/i.test(href);
    const isArchiveItem = /archive\.org\/(details|stream|embed)\/([^/?#]+)/i.exec(href);

    if (isPdf) {
      if (!seenUrls.has('pdf:' + href)) {
        seenUrls.add('pdf:' + href);
        pdfLinks.push({ url: href, label: text && text.length > 3 ? text : 'قراءة نسخة PDF الكاملة' });
      }
      continue;
    }
    if (isArchiveItem) {
      const archId = isArchiveItem[2];
      if (!seenUrls.has('arch:' + archId)) {
        seenUrls.add('arch:' + archId);
        pdfLinks.push({ archiveId: archId, url: href, label: text && text.length > 3 ? text : 'فتح الكتاب في قارئ منارة' });
      }
      continue;
    }

    if (!isAllowedLibraryHost(u.hostname) || !text || text.length < 2) continue;
    if (/^(التالي|الصفحة التالية|الفصل التالي|الجزء التالي|»|›|next)$/i.test(text) || /next/i.test(a.getAttribute('rel') || '')) { if (!navLinks.next) navLinks.next = href; continue; }
    if (/^(السابق|الصفحة السابقة|الفصل السابق|الجزء السابق|«|‹|prev|previous)$/i.test(text) || /prev/i.test(a.getAttribute('rel') || '')) { if (!navLinks.prev) navLinks.prev = href; continue; }
    if (/^(الرئيسية|اتصل بنا|عن الموقع|تسجيل|دخول|حساب|الشروط|الخصوصية|المزيد|تطبيق|تويتر|فيسبوك|تيليجرام|يوتيوب|الموقع الرسمي|اسأل الشاملة|تصفح|بحث)/.test(text)) continue;
    if (seenUrls.has(href)) continue;
    seenUrls.add(href);

    const isBookUrl = /\/(book|books|fatwa|article|feqhia|library|read|download|item|page)\b/i.test(u.pathname) || /\/\d+\/?$/.test(u.pathname);
    const isCatUrl = /\/(category|categories|section|sections|cat|tag)\b/i.test(u.pathname);
    let sub = '', img = '';
    const cardWrap = a.closest('article, .book, .card, .item, .book_item, .media, li, tr');
    if (cardWrap) {
      img = resolveImgUrl(cardWrap.querySelector('img'), baseUrl);
      const pEl = cardWrap.querySelector('p, .author, .desc, .summary, small, .meta');
      if (pEl && pEl !== a) {
        const st = manarahSanitizeBrand(pEl.textContent || '');
        if (st && st !== text && st.length > 4) sub = st.slice(0, 120);
      }
    }
    if (isCatUrl && text.length >= 3 && text.length <= 50) catLinks.push({ title: text, url: href });
    else if ((isBookUrl && text.length >= 5) || text.length >= 10) bookCards.push({ title: text.slice(0, 150), sub, img, url: href });
    else if (text.length >= 3 && text.length <= 36) catLinks.push({ title: text, url: href });
  }

  const paragraphs = [];
  const seenP = new Set();
  const textRoot = root.querySelector('.nass, .book-text, .chapter-content, .article-body, .entry-content, .book_content, article') || root;
  textRoot.querySelectorAll('h1,h2,h3,h4,p,blockquote').forEach(el => {
    const t = manarahSanitizeBrand(el.textContent || '');
    if (t.length < 22 || seenP.has(t)) return;
    if (/^(الموقع الرسمي|اسأل الشاملة|جميع الحقوق|تسجيل الدخول|أقسام المكتبة|شارك|طباعة)/.test(t)) return;
    const linkChars = Array.from(el.querySelectorAll('a')).reduce((s, x) => s + (x.textContent || '').length, 0);
    if (linkChars > t.length * 0.72) return;
    seenP.add(t);
    paragraphs.push({ isHeading: /^H[1-4]$/.test(el.tagName), text: t });
  });

  const totalReadingChars = paragraphs.reduce((s, p) => s + p.text.length, 0);
  return {
    pageTitle,
    isReadingPage: totalReadingChars >= 450 && (paragraphs.length >= 3 || bookCards.length < 8),
    pdfLinks: pdfLinks.slice(0, 8),
    bookCards: bookCards.slice(0, 50),
    catLinks: catLinks.slice(0, 36),
    paragraphs: paragraphs.slice(0, 220),
    navLinks
  };
}

function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve();
  return new Promise((ok, no) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; ok(); };
    sc.onerror = no;
    document.head.append(sc);
  });
}

async function openPdfReader(url, title, preloadedBytes, cacheKey, pdfVolumes, archiveId) {
  if (!preloadedBytes && !/^https?:\/\//.test(url)) return;
  document.getElementById('modalTitle').textContent = '📄 ' + (title || 'قارئ PDF — منارة');
  document.getElementById('modalToolbar').style.display = 'none';
  const body = document.getElementById('modalBody');
  body.innerHTML = '<div class="loader">⏳ جاري تجهيز الكتاب بدقة فائقة (4K Ultra-HD)...</div>';
  openModal('readerModal');

  const pdfBaseOpts = {
    cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/standard_fonts/',
    useSystemFonts: true
  };

  try {
    await loadPdfJs();
    let pdf = null;
    if (preloadedBytes) {
      pdf = await window.pdfjsLib.getDocument({ ...pdfBaseOpts, data: preloadedBytes }).promise;
    } else {
      try {
        pdf = await window.pdfjsLib.getDocument({ ...pdfBaseOpts, url, rangeChunkSize: 65536, disableAutoFetch: true, disableStream: false }).promise;
      } catch (streamErr) {
        let data;
        try {
          const r = await fetch(url);
          if (!r.ok) throw 0;
          data = new Uint8Array(await r.arrayBuffer());
        } catch (fErr) {
          const H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
          if (!H) throw streamErr;
          const r = await H.request({ url, method: 'GET', responseType: 'arraybuffer', headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36' }, connectTimeout: 20000, readTimeout: 45000 });
          if (!r || r.status >= 400 || !r.data) throw streamErr;
          if (typeof r.data === 'string') {
            const bin = atob(r.data);
            data = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
          } else data = new Uint8Array(r.data);
        }
        pdf = await window.pdfjsLib.getDocument({ ...pdfBaseOpts, data }).promise;
      }
    }

    let pdfQualityMode = localStorage.getItem('manarah_pdf_quality') || '4k';
    let pdfSharpEnhance = localStorage.getItem('manarah_pdf_sharp') !== '0';

    const volHtml = (Array.isArray(pdfVolumes) && pdfVolumes.length > 1)
      ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
           ${pdfVolumes.slice(0, 12).map((v, idx) => `<button type="button" class="chip ${v.url === url ? 'active' : ''}" onclick="openPdfReader('${escapeJs(v.url)}', '${escapeJs(title + ' — جزء ' + (idx + 1))}', null, '${escapeJs((cacheKey || '') + '_' + idx)}', null, '${escapeJs(archiveId || '')}')">📕 جزء ${idx + 1}${v.sizeMB ? ' (' + v.sizeMB + 'MB)' : ''}</button>`).join('')}
         </div>` : '';

    body.innerHTML = `
      <div class="lib-nav-bar" style="position:sticky;top:0;z-index:5;margin-top:0;gap:5px;">
        <span class="badge">📖 ${pdf.numPages} صفحة${preloadedBytes ? ' • أوفلاين ✅' : ''}</span>
        <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
          <select id="pdfQualitySel" style="padding:4px 6px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text);font-size:0.78rem;font-weight:700;">
            <option value="hd" ${pdfQualityMode === 'hd' ? 'selected' : ''}>HD (سريع)</option>
            <option value="2k" ${pdfQualityMode === '2k' ? 'selected' : ''}>2K (عالي)</option>
            <option value="4k" ${pdfQualityMode === '4k' ? 'selected' : ''}>4K ✨ (فائق)</option>
          </select>
          <button type="button" class="btn btn-sm ${pdfSharpEnhance ? 'btn-gold' : 'btn-outline'}" id="pdfSharpBtn" title="توضيح الحبر للكتب المصوّرة">✨ توضيح</button>
          <button type="button" class="btn btn-sm btn-outline" onclick="setPdfZoom(0.25)">🔍+</button>
          <button type="button" class="btn btn-sm btn-outline" onclick="setPdfZoom(-0.25)">🔍-</button>
          <input id="pdfJumpInp" type="number" min="1" max="${pdf.numPages}" placeholder="صفحة" style="width:60px;padding:4px 6px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text);font-size:0.8rem;" onkeydown="if(event.key==='Enter') jumpToPdfPage()" />
          <button type="button" class="btn btn-sm btn-outline" onclick="jumpToPdfPage()">انتقال</button>
          ${!preloadedBytes && url ? `<button type="button" class="btn btn-sm btn-gold" id="savePdfOfflineBtn">💾 أوفلاين</button>` : ''}
        </div>
      </div>
      ${volHtml}
      <div id="pdfPagesWrap" style="overflow-x:auto;"></div>
    `;

    const wrap = document.getElementById('pdfPagesWrap');
    const getTargetPixelWidth = () => {
      const z = Math.max(1, pdfZoomMultiplier);
      if (pdfQualityMode === '4k') return Math.min(2400, Math.round(2160 * Math.min(z, 1.2)));
      if (pdfQualityMode === '2k') return Math.min(1800, Math.round(1440 * z));
      return Math.min(1200, Math.round(960 * z));
    };

    const applySharpStyle = (cv) => {
      if (!cv) return;
      cv.style.filter = pdfSharpEnhance ? 'contrast(1.16) brightness(1.02)' : 'none';
    };

    const renderedMap = new Map();
    const renderingSet = new Set();

    async function renderPdfPageBox(box, force) {
      const pageNum = +box.dataset.n;
      const targetPx = getTargetPixelWidth();
      if (!force && box.dataset.renderedPx && Number(box.dataset.renderedPx) >= targetPx) return;
      if (renderingSet.has(pageNum)) return;
      renderingSet.add(pageNum);
      try {
        const page = await pdf.getPage(pageNum);
        const vp0 = page.getViewport({ scale: 1 });
        const scaleByW = targetPx / vp0.width;
        const scaleByH = 3400 / vp0.height;
        const finalScale = Math.min(scaleByW, scaleByH);
        const vp = page.getViewport({ scale: finalScale });

        const cv = document.createElement('canvas');
        cv.width = Math.floor(vp.width);
        cv.height = Math.floor(vp.height);
        cv.style.cssText = `width:${Math.round(100 * pdfZoomMultiplier)}%;display:block;border-radius:6px;background:#fff;`;
        applySharpStyle(cv);

        const ctx = cv.getContext('2d', { alpha: false });
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cv.width, cv.height);

        await page.render({ canvasContext: ctx, viewport: vp, intent: 'display' }).promise;
        box.style.minHeight = '';
        box.replaceChildren(cv);
        box.dataset.renderedPx = String(targetPx);
        renderedMap.set(pageNum, box);

        if (renderedMap.size > 7) {
          for (const [oldNum, oldBox] of renderedMap.entries()) {
            if (Math.abs(oldNum - pageNum) > 4) {
              const oldCv = oldBox.querySelector('canvas');
              if (oldCv) { oldCv.width = 1; oldCv.height = 1; }
              oldBox.style.minHeight = '440px';
              oldBox.textContent = `صفحة ${oldNum} من ${pdf.numPages}...`;
              delete oldBox.dataset.renderedPx;
              renderedMap.delete(oldNum);
              if (renderedMap.size <= 6) break;
            }
          }
        }
      } catch (e) {} finally {
        renderingSet.delete(pageNum);
      }
    }

    const rerenderVisiblePages = () => {
      for (const box of renderedMap.values()) renderPdfPageBox(box, true);
    };

    const qSel = document.getElementById('pdfQualitySel');
    if (qSel) {
      qSel.onchange = () => {
        pdfQualityMode = qSel.value;
        localStorage.setItem('manarah_pdf_quality', pdfQualityMode);
        rerenderVisiblePages();
      };
    }

    const sharpBtn = document.getElementById('pdfSharpBtn');
    if (sharpBtn) {
      sharpBtn.onclick = () => {
        pdfSharpEnhance = !pdfSharpEnhance;
        localStorage.setItem('manarah_pdf_sharp', pdfSharpEnhance ? '1' : '0');
        sharpBtn.className = pdfSharpEnhance ? 'btn btn-sm btn-gold' : 'btn btn-sm btn-outline';
        document.querySelectorAll('#pdfPagesWrap canvas').forEach(applySharpStyle);
      };
    }

    const saveBtn = document.getElementById('savePdfOfflineBtn');
    if (saveBtn && url) {
      saveBtn.onclick = async () => {
        saveBtn.disabled = true; saveBtn.textContent = '⏳ جاري الحفظ...';
        try {
          const r = await fetch(url);
          if (!r.ok) throw 0;
          const bytes = new Uint8Array(await r.arrayBuffer());
          const ok = await saveCachedPdf(cacheKey || ('pdf_' + normalizeAr(title).slice(0, 60)), { title, url, bytes, savedAt: Date.now() });
          if (!ok) throw 0;
          saveBtn.textContent = '✅ محفوظ';
        } catch (e) { saveBtn.disabled = false; saveBtn.textContent = '⚠️ حاول مجدداً'; }
      };
    }

    window.jumpToPdfPage = function() {
      const n = Number((document.getElementById('pdfJumpInp') && document.getElementById('pdfJumpInp').value) || 0);
      if (n >= 1 && n <= pdf.numPages) {
        const el = document.querySelector(`#pdfPagesWrap [data-n="${n}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    let zoomTimer = null;
    window.setPdfZoom = function(delta) {
      pdfZoomMultiplier = Math.max(0.8, Math.min(2.5, pdfZoomMultiplier + delta));
      document.querySelectorAll('#pdfPagesWrap canvas').forEach(cv => {
        cv.style.width = Math.round(100 * pdfZoomMultiplier) + '%';
      });
      clearTimeout(zoomTimer);
      zoomTimer = setTimeout(rerenderVisiblePages, 250);
    };

    const obs = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) renderPdfPageBox(en.target, false);
    }), { root: null, rootMargin: '550px' });

    for (let n = 1; n <= pdf.numPages; n++) {
      const box = document.createElement('div');
      box.dataset.n = n;
      box.style.cssText = 'min-height:440px;margin:8px 0;background:#fff;border-radius:8px;display:grid;place-items:center;color:#777;font-size:0.85rem;';
      box.textContent = `صفحة ${n} من ${pdf.numPages}...`;
      wrap.append(box);
      obs.observe(box);
    }
  } catch (e) {
    if (archiveId) {
      body.innerHTML = `<iframe src="https://archive.org/embed/${encodeURIComponent(archiveId)}" style="width:100%;height:72vh;border:none;border-radius:10px;background:#fff;" allowfullscreen></iframe>`;
    } else {
      body.innerHTML = `<div class="fed-box" style="text-align:center;">
        <p class="meta" style="margin-bottom:10px;">⚠️ تعذّر تحميل ملف الـ PDF الآن — تأكد من سرعة الإنترنت أو جرّب نسخة أخرى من الكتاب.</p>
        <button type="button" class="btn btn-sm btn-gold" onclick="closeModal('readerModal');switchTab('books');quickSearchBook('${escapeJs(String(title || '').replace(/📄|📖/g, '').trim())}')">🔍 عرض نسخ أخرى للكتاب</button>
      </div>`;
    }
  }
}

async function renderLibraryArchiveFallback(body, searchBarHtml, queryStr, libName) {
  const esc = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const one = v => (Array.isArray(v) ? v[0] : v) || '';
  const E = encodeURIComponent;
  body.innerHTML = searchBarHtml + `<div class="loader">⏳ جاري جلب كتب «${esc(libName)}» الجاهزة للقراءة (PDF)...</div>`;
  try {
    const qExpr = `(${smartQuery(queryStr)}) AND mediatype:texts AND format:("Text PDF" OR "Additional Text PDF" OR "Image Container PDF") AND NOT access-restricted-item:true`;
    const r = await fetch(`https://archive.org/advancedsearch.php?q=${E(qExpr)}&fl[]=identifier,title,creator&sort[]=downloads+desc&rows=24&output=json`);
    if (!r.ok) throw 0;
    const d = await r.json();
    const docs = ((d && d.response && d.response.docs) || []).filter(x => x.identifier && one(x.title));
    if (!docs.length) throw 0;
    body.innerHTML = searchBarHtml +
      `<div class="fed-box" style="margin-bottom:10px;"><strong style="color:var(--gold);">📚 كتب «${esc(libName)}» الجاهزة للقراءة الفورية (${docs.length} كتاباً — اضغط لفتح PDF):</strong></div>` +
      `<div class="lib-cards-grid">` +
      docs.map(x => {
        const t = one(x.title), by = one(x.creator);
        return `<div class="lib-card-rich" onclick="openArchiveReader('${escapeJs(x.identifier)}', '${escapeJs(t)}')">
          <img class="lib-cover" src="https://archive.org/services/img/${encodeURIComponent(x.identifier)}" loading="lazy" alt="" onerror="this.outerHTML='<div class=lib-cover-fallback>📖</div>'" />
          <div class="lib-card-info">
            <span class="badge" style="align-self:flex-start;">📄 PDF كامل</span>
            <div class="lib-card-title">${esc(t)}</div>
            ${by ? `<div class="lib-card-sub">✍️ ${esc(by)}</div>` : ''}
          </div>
        </div>`;
      }).join('') + `</div>`;
    body.scrollTop = 0;
  } catch (e) {
    body.innerHTML = searchBarHtml + `<div class="fed-box" style="text-align:center;">
      <p class="meta" style="margin-bottom:10px;">⚠️ تأكد من اتصال الإنترنت ثم أعد المحاولة.</p>
      <button type="button" class="btn btn-sm btn-gold" onclick="closeModal('readerModal');switchTab('books');document.getElementById('bookSearchInput').focus();">🔎 البحث في قارئ PDF</button>
    </div>`;
  }
}

async function openEmbeddedSite(url, name, cfgObj, fallbackQuery) {
  if (/\.pdf(\?|#|$)/i.test(url)) return openPdfReader(url, name);
  const archMatch = /archive\.org\/(details|stream|embed)\/([^/?#]+)/i.exec(url);
  if (archMatch) return openArchiveReader(archMatch[2], name || 'كتاب');
  if (!/^https?:\/\//.test(url)) return;

  if (cfgObj) activeEmbedCfg = cfgObj;
  if (name && cfgObj) siteHist.length = 0;
  if (siteHist[siteHist.length - 1] !== url) siteHist.push(url);

  const headerTitle = name || (activeEmbedCfg && activeEmbedCfg.name) || 'مكتبة منارة';
  document.getElementById('modalTitle').textContent = '📚 ' + headerTitle;
  document.getElementById('modalToolbar').style.display = 'flex';
  const body = document.getElementById('modalBody');

  const searchBarHtml = (activeEmbedCfg && activeEmbedCfg.search)
    ? `<div class="search-row" style="margin-bottom:10px;">
         <input id="embedSiteSearchInp" class="input" type="text" placeholder="ابحث باسم أي كتاب داخل ${activeEmbedCfg.name}..." onkeydown="if(event.key==='Enter') runEmbedSiteSearch()" />
         <button type="button" class="btn btn-sm btn-gold" onclick="runEmbedSiteSearch()">🔍 بحث</button>
       </div>` : '';

  body.innerHTML = searchBarHtml + '<div class="loader">⏳ جاري تجهيز الكتب والأغلفة داخل «منارة»...</div>';
  openModal('readerModal');

  try {
    const rawHtml = await siteFetch(url);
    const parsed = parseEmbeddedLibraryPage(rawHtml, url);
    if (!parsed.isReadingPage && !parsed.bookCards.length && !parsed.catLinks.length && !parsed.pdfLinks.length) {
      throw new Error('empty_parsed');
    }
    const esc = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    let out = searchBarHtml;

    if (siteHist.length > 1 || parsed.navLinks.prev || parsed.navLinks.next) {
      out += `<div class="lib-nav-bar">
        <div>${siteHist.length > 1 ? '<button type="button" class="btn btn-sm btn-outline" id="siteBack">↩ رجوع</button>' : ''}</div>
        <div style="display:flex;gap:6px;">
          ${parsed.navLinks.prev ? `<button type="button" class="btn btn-sm btn-outline" onclick="openEmbeddedSite('${escapeJs(parsed.navLinks.prev)}')">➡️ السابق</button>` : ''}
          ${parsed.navLinks.next ? `<button type="button" class="btn btn-sm btn-gold" onclick="openEmbeddedSite('${escapeJs(parsed.navLinks.next)}')">التالي ⬅️</button>` : ''}
        </div>
      </div>`;
    }

    if (parsed.pdfLinks.length) {
      out += `<div class="fed-box" style="margin-bottom:12px;">
        <strong style="color:var(--gold);display:block;margin-bottom:8px;">📄 نسخ PDF جاهزة للقراءة الفورية داخل «منارة»:</strong>
        <div class="card-actions">
          ${parsed.pdfLinks.map(p => p.archiveId
            ? `<button type="button" class="btn btn-sm btn-gold" onclick="openArchiveReader('${escapeJs(p.archiveId)}', '${escapeJs(parsed.pageTitle || headerTitle)}')">📖 ${esc(p.label)}</button>`
            : `<button type="button" class="btn btn-sm btn-gold" onclick="openPdfReader('${escapeJs(p.url)}', '${escapeJs(parsed.pageTitle || headerTitle)}')">📄 ${esc(p.label)}</button>`
          ).join('')}
        </div>
      </div>`;
    }

    if (parsed.isReadingPage && parsed.paragraphs.length) {
      out += `<div style="margin-bottom:14px;">` +
        parsed.paragraphs.map(p => p.isHeading
          ? `<h4 class="book-clean-h">${esc(p.text)}</h4>`
          : `<p class="story-para" style="font-size:${readerFontSize}px;">${esc(p.text)}</p>`
        ).join('') + `</div>`;
      const plain = parsed.paragraphs.map(p => p.text).join('\n\n');
      document.getElementById('modalSaveBtn').onclick = () => saveItem('كتاب', parsed.pageTitle || headerTitle, plain.slice(0, 15000));
    }

    if (parsed.catLinks.length) {
      out += `<h4 class="book-clean-h">🗂️ الأقسام والتصنيفات (${parsed.catLinks.length}):</h4>
        <div class="lib-chips-wrap">
          ${parsed.catLinks.map(c => `<button type="button" class="chip" onclick="openEmbeddedSite('${escapeJs(c.url)}', '${escapeJs(c.title)}')">📂 ${esc(c.title)}</button>`).join('')}
        </div>`;
    }

    if (parsed.bookCards.length) {
      out += `<h4 class="book-clean-h">📚 الكتب المتاحة (${parsed.bookCards.length}):</h4>
        <div class="lib-cards-grid">
          ${parsed.bookCards.map(b => `
            <div class="lib-card-rich" onclick="openEmbeddedSite('${escapeJs(b.url)}', '${escapeJs(b.title)}')">
              ${b.img ? `<img class="lib-cover" src="${esc(b.img)}" loading="lazy" alt="" onerror="this.outerHTML='<div class=lib-cover-fallback>📖</div>'" />` : `<div class="lib-cover-fallback">📖</div>`}
              <div class="lib-card-info">
                <div class="lib-card-title">${esc(b.title)}</div>
                ${b.sub ? `<div class="lib-card-sub">${esc(b.sub)}</div>` : ''}
                <span class="badge" style="align-self:flex-start;margin-top:4px;">افتح للقراءة ⬅️</span>
              </div>
            </div>
          `).join('')}
        </div>`;
    }

    if (parsed.navLinks.prev || parsed.navLinks.next) {
      out += `<div class="lib-nav-bar" style="margin-top:16px;">
        ${parsed.navLinks.prev ? `<button type="button" class="btn btn-sm btn-outline" onclick="openEmbeddedSite('${escapeJs(parsed.navLinks.prev)}')">➡️ السابق</button>` : '<span></span>'}
        ${parsed.navLinks.next ? `<button type="button" class="btn btn-sm btn-gold" onclick="openEmbeddedSite('${escapeJs(parsed.navLinks.next)}')">التالي ⬅️</button>` : '<span></span>'}
      </div>`;
    }

    body.innerHTML = out;
    const back = document.getElementById('siteBack');
    if (back) back.onclick = () => { siteHist.pop(); const prev = siteHist.pop(); if (prev) openEmbeddedSite(prev); };
    body.scrollTop = 0;
  } catch (e) {
    siteHist.pop();
    const fbQ = fallbackQuery || (activeEmbedCfg && activeEmbedCfg.archQ) || headerTitle;
    await renderLibraryArchiveFallback(body, searchBarHtml, fbQ, headerTitle);
  }
}

window.runEmbedSiteSearch = function() {
  const inp = document.getElementById('embedSiteSearchInp');
  if (!inp || !inp.value.trim() || !activeEmbedCfg || !activeEmbedCfg.search) return;
  const q = inp.value.trim();
  const target = activeEmbedCfg.search.replace('{q}', encodeURIComponent(q));
  openEmbeddedSite(target, 'نتائج: ' + q, activeEmbedCfg, q);
};

;(() => {
  const tab = document.getElementById('tab-books');
  if (!tab || document.getElementById('embedShelf')) return;
  const box = document.createElement('div');
  box.id = 'embedShelf';
  box.className = 'card';
  box.innerHTML = `<h2 class="section-title" style="margin-bottom:6px;">🏛️ خزائن ومكتبات الكتب المدمجة</h2>
    <p class="section-sub">تصفّح الكتب بأغلفتها واقرأ الفصول وملفات PDF بدقة عالية مباشرة داخل «منارة».</p>
    <div class="book-sections-grid" style="margin:6px 0 0;"></div>`;
  const grid = box.querySelector('.book-sections-grid');
  window.EMBED_SITES.forEach(cfg => {
    const card = document.createElement('div');
    card.className = 'book-sec-card';
    card.innerHTML = `<div class="sec-top"><span class="sec-ico">${cfg.ico || '📚'}</span><span class="badge">قراءة مدمجة</span></div><div class="sec-title">${cfg.name}</div>`;
    card.onclick = () => openEmbeddedSite(cfg.url, cfg.name, cfg);
    grid.append(card);
  });
  tab.append(box);
})();

/* =================== MANARAH MEGA THEME, SHAPES, LIVE ANIMATED & WORLD WALLPAPER STUDIO ENGINE =================== */
const MANARAH_LIVE_WALLPAPERS = [
  { id: 'live_stars', cat: 'live', name: 'نجوم الليل المتلألئة', bg: 'linear-gradient(180deg,#030712,#0B1930,#112642)', g1: '#030712', g2: '#0B1930', g3: '#153154', pColor: '#FDE68A', mode: 'stars' },
  { id: 'live_aurora', cat: 'live', name: 'الشفق القطبي المتحرك', bg: 'linear-gradient(135deg,#041418,#0A2E2A,#10213D)', g1: '#041418', g2: '#0B3A35', g3: '#16284F', pColor: '#34D399', mode: 'aurora' },
  { id: 'live_gold_islamic', cat: 'live', name: 'بريق إسلامي ذهبي', bg: 'linear-gradient(135deg,#0A1B2E,#122D48,#0C1F33)', g1: '#071424', g2: '#133152', g3: '#1D466E', pColor: '#FACC15', mode: 'bokeh' },
  { id: 'live_ramadan', cat: 'live', name: 'أضواء رمضانية دافئة', bg: 'linear-gradient(135deg,#1B0F08,#3A1F0D,#1E1109)', g1: '#1A0D06', g2: '#47230C', g3: '#6B3410', pColor: '#FBBF24', mode: 'lanterns' },
  { id: 'live_emerald', cat: 'live', name: 'نسيم الروضة الزمردي', bg: 'linear-gradient(135deg,#041C14,#0D3B2A,#07261B)', g1: '#041C14', g2: '#0E4531', g3: '#166649', pColor: '#6EE7B7', mode: 'float_up' },
  { id: 'live_ocean', cat: 'live', name: 'أعماق المحيط الهادئ', bg: 'linear-gradient(180deg,#051923,#003554,#006494)', g1: '#041724', g2: '#003B5C', g3: '#0070A6', pColor: '#7DD3FC', mode: 'waves' },
  { id: 'live_snow', cat: 'live', name: 'ثلوج هادئة متساقطة', bg: 'linear-gradient(180deg,#0F172A,#1E293B,#334155)', g1: '#0F172A', g2: '#1E293B', g3: '#3B4D6B', pColor: '#F8FAFC', mode: 'snow' },
  { id: 'live_nebula', cat: 'live', name: 'مجرة بنفسجية متوهجة', bg: 'linear-gradient(135deg,#120824,#261147,#0E071B)', g1: '#120824', g2: '#2F1459', g3: '#4C1D95', pColor: '#D8B4FE', mode: 'stars' },
  { id: 'live_sunset', cat: 'live', name: 'شفق الغروب المضيء', bg: 'linear-gradient(180deg,#2B1028,#7C2D12,#B45309)', g1: '#2B1028', g2: '#882914', g3: '#D97706', pColor: '#FDE68A', mode: 'bokeh' },
  { id: 'live_desert', cat: 'live', name: 'رمال الصحراء الذهبية', bg: 'linear-gradient(135deg,#24150B,#4A2B16,#2C1A0E)', g1: '#24150B', g2: '#5C3419', g3: '#8C5228', pColor: '#FCD34D', mode: 'float_up' }
];

const MANARAH_WORLD_WALLPAPERS = [
  { id: 'kaaba', cat: 'holy', name: 'المسجد الحرام — مكة', url: 'https://images.unsplash.com/photo-1591604129939-f1efa4d9f7fa?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#1A1610,#3B2F1D,#0E0B07)' },
  { id: 'madinah', cat: 'holy', name: 'المسجد النبوي — المدينة', url: 'https://images.unsplash.com/photo-1565552645632-d725f8bfc19a?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#0B361C,#1D703E,#082614)' },
  { id: 'aqsa', cat: 'holy', name: 'قبة الصخرة — القدس', url: 'https://images.unsplash.com/photo-1552423314-cf29ab68ad73?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#132640,#2B5285,#0B1829)' },
  { id: 'zayed', cat: 'holy', name: 'جامع الشيخ زايد — أبوظبي', url: 'https://images.unsplash.com/photo-1512632578888-169bbbc64f33?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#1E3A8A,#38BDF8,#0F172A)' },
  { id: 'istanbul', cat: 'holy', name: 'مساجد إسطنبول العريقة', url: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#5B3E22,#9E6240,#2C1C0E)' },
  { id: 'arch_islamic', cat: 'holy', name: 'أقواس وزخارف أندلسية', url: 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#4C1A09,#A33B17,#2A0E04)' },
  { id: 'cairo_mosque', cat: 'holy', name: 'مآذن القاهرة التاريخية', url: 'https://images.unsplash.com/photo-1572252009286-268acec5ca0a?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#3D2814,#7B5530,#1E1308)' },
  { id: 'morocco', cat: 'holy', name: 'العمارة الإسلامية بالمغرب', url: 'https://images.unsplash.com/photo-1539020140153-e479b8c22e70?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#0F4C5C,#16697A,#082830)' },
  { id: 'lanterns', cat: 'holy', name: 'فوانيس وأجواء رمضانية', url: 'https://images.unsplash.com/photo-1532635241-17e820acc59f?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#2B1B0E,#78350F,#120A05)' },
  { id: 'quran_light', cat: 'holy', name: 'مصحف ونور هادئ', url: 'https://images.unsplash.com/photo-1609599006353-e629aaabfeae?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#132A40,#284D7D,#091520)' },
  { id: 'pyramids', cat: 'world', name: 'أهرامات الجيزة — مصر', url: 'https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#5B341E,#C78A3B)' },
  { id: 'petra', cat: 'world', name: 'البتراء — الأردن', url: 'https://images.unsplash.com/photo-1579606032821-4e6161c81bd3?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#7C2D12,#B45309)' },
  { id: 'dubai', cat: 'world', name: 'أفق دبي وبرج خليفة', url: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#0F172A,#2563EB)' },
  { id: 'fuji', cat: 'world', name: 'جبل فوجي — اليابان', url: 'https://images.unsplash.com/photo-1490806843957-31f4c9a91c65?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#1E3A5F,#38BDF8)' },
  { id: 'santorini', cat: 'world', name: 'سانتوريني — اليونان', url: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#0369A1,#38BDF8)' },
  { id: 'venice', cat: 'world', name: 'البندقية — إيطاليا', url: 'https://images.unsplash.com/photo-1514890547357-a9ee288728e0?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#1E3A8A,#C89B3C)' },
  { id: 'paris', cat: 'world', name: 'باريس وقت الغروب', url: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#1E293B,#64748B)' },
  { id: 'switzerland', cat: 'world', name: 'قرى سويسرا الخضراء', url: 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#065F46,#10B981)' },
  { id: 'cappadocia', cat: 'world', name: 'كبادوكيا — تركيا', url: 'https://images.unsplash.com/photo-1641128324972-af3212f0f6bd?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#7C2D12,#D97706)' },
  { id: 'machu', cat: 'world', name: 'جبال الأنديز — بيرو', url: 'https://images.unsplash.com/photo-1526392060635-9d6019884377?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#065F46,#34D399)' },
  { id: 'milkyway', cat: 'nature', name: 'مجرة درب التبانة والنجوم', url: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#050B18,#193A57)' },
  { id: 'aurora', cat: 'nature', name: 'الشفق القطبي — النرويج', url: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#061C15,#174E3D)' },
  { id: 'alps', cat: 'nature', name: 'قمم الجبال الثلجية', url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#0F172A,#2563EB)' },
  { id: 'desert_dunes', cat: 'nature', name: 'الصحراء والكثبان الذهبية', url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#4F2C19,#9E6240)' },
  { id: 'waterfall', cat: 'nature', name: 'شلالات الطبيعة الخضراء', url: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#082E23,#196B52)' },
  { id: 'ocean_sunset', cat: 'nature', name: 'غروب المحيط الهادئ', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#5C2607,#D97706)' },
  { id: 'mist_forest', cat: 'nature', name: 'غابة الضباب الصباحي', url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#043D2D,#059669)' },
  { id: 'maldives', cat: 'nature', name: 'شواطئ جزر المالديف', url: 'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#0369A1,#2DD4BF)' },
  { id: 'lake', cat: 'nature', name: 'بحيرة جبلية صافية', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#0E3442,#0284C7)' },
  { id: 'sakura', cat: 'nature', name: 'أزهار الربيع الهادئة', url: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#831843,#F472B6)' },
  { id: 'clouds', cat: 'nature', name: 'سحب السماء الهادئة', url: 'https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#0369A1,#93C5FD)' },
  { id: 'moon', cat: 'nature', name: 'القمر وليالي السكينة', url: 'https://images.unsplash.com/photo-1532693322450-2cb5c511067d?auto=format&fit=crop&w=1080&q=80', fallback: 'linear-gradient(135deg,#05070E,#1E293B)' }
];

const MANARAH_THEME_PRESETS = [
  { id: 'royal', cat: 'islamic', name: 'منارة الملكي', tag: 'إسلامي • كحلي وذهبي', dark: false, primary: '#0E3454', primaryLight: '#164873', gold: '#C89B3C', bg: '#FAF8F4', card: '#FFFFFF', text: '#1B2632', muted: '#5C6B7A', border: '#E6E0D4', heroBg: 'linear-gradient(135deg, #092136 0%, #0E3454 55%, #154975 100%)', prayerBg: 'linear-gradient(135deg, #0A253D 0%, #113D63 60%, #175280 100%)' },
  { id: 'emerald', cat: 'islamic', name: 'الحرم الزمردي', tag: 'إسلامي • أخضر وذهبي', dark: false, primary: '#0F4C3A', primaryLight: '#166B52', gold: '#C99B3B', bg: '#F4F8F5', card: '#FFFFFF', text: '#162822', muted: '#546E65', border: '#D7E5DC', heroBg: 'linear-gradient(135deg, #082E23 0%, #0F4C3A 55%, #196B52 100%)', prayerBg: 'linear-gradient(135deg, #0A3529 0%, #135A45 60%, #1B755A 100%)' },
  { id: 'makkah_kiswah', cat: 'islamic', name: 'كسوة الكعبة', tag: 'إسلامي ليلي • أسود وذهبي', dark: true, primary: '#1A1610', primaryLight: '#2B2419', gold: '#E5B84B', bg: '#090806', card: '#14120E', text: '#F7F3E8', muted: '#B5AA92', border: '#2E271B', heroBg: 'linear-gradient(135deg, #050403 0%, #17130C 55%, #292114 100%)', prayerBg: 'linear-gradient(135deg, #0D0B07 0%, #1F1A11 60%, #302819 100%)' },
  { id: 'madinah_dome', cat: 'islamic', name: 'القبة الخضراء', tag: 'إسلامي • أخضر نبوي', dark: false, primary: '#14532D', primaryLight: '#166534', gold: '#D4A024', bg: '#F6FAF6', card: '#FFFFFF', text: '#14291C', muted: '#4D6B57', border: '#D4E7D8', heroBg: 'linear-gradient(135deg, #0B361C 0%, #14532D 55%, #1D703E 100%)', prayerBg: 'linear-gradient(135deg, #0E3F21 0%, #166534 60%, #228047 100%)' },
  { id: 'andalus', cat: 'islamic', name: 'قصر الحمراء', tag: 'تراثي • قرميدي أندلسي', dark: false, primary: '#7C2D12', primaryLight: '#9A3412', gold: '#D97706', bg: '#FDF6F0', card: '#FFFFFF', text: '#2C1810', muted: '#7C5849', border: '#EDD8C9', heroBg: 'linear-gradient(135deg, #4C1A09 0%, #7C2D12 55%, #A33B17 100%)', prayerBg: 'linear-gradient(135deg, #591F0B 0%, #8C3315 60%, #B4441E 100%)' },
  { id: 'aqsa_stone', cat: 'islamic', name: 'قبة الصخرة', tag: 'تراثي • لازوردي وذهبي', dark: false, primary: '#1E3A5F', primaryLight: '#284D7D', gold: '#DDA32B', bg: '#F9F6EE', card: '#FFFFFF', text: '#1F2933', muted: '#616E7C', border: '#E4DEC9', heroBg: 'linear-gradient(135deg, #132640 0%, #1E3A5F 55%, #2B5285 100%)', prayerBg: 'linear-gradient(135deg, #162C4A 0%, #23446E 60%, #305C94 100%)' },
  { id: 'parchment', cat: 'islamic', name: 'ورقي مصحفي', tag: 'تراثي • مريح للقراءة', dark: false, primary: '#5B3E22', primaryLight: '#7A5430', gold: '#B68328', bg: '#F6EFE0', card: '#FBF7EC', text: '#2B2116', muted: '#6F5D48', border: '#DFD2B8', heroBg: 'linear-gradient(135deg, #3D2814 0%, #5B3E22 55%, #7B5530 100%)', prayerBg: 'linear-gradient(135deg, #432C16 0%, #634325 60%, #805934 100%)' },
  { id: 'ottoman_blue', cat: 'islamic', name: 'خزف إزنيق', tag: 'تراثي • فيروزي ونيلي', dark: false, primary: '#0F4C5C', primaryLight: '#16697A', gold: '#E09F3E', bg: '#F2F8F9', card: '#FFFFFF', text: '#132A30', muted: '#4F6D75', border: '#CFE3E8', heroBg: 'linear-gradient(135deg, #08303B 0%, #0F4C5C 55%, #186E85 100%)', prayerBg: 'linear-gradient(135deg, #0B3945 0%, #135B6E 60%, #1C7A94 100%)' },
  { id: 'ramadan_gold', cat: 'islamic', name: 'فانوس رمضان', tag: 'رمضاني • ليلي دافئ', dark: true, primary: '#2B1B0E', primaryLight: '#452B15', gold: '#F59E0B', bg: '#120A05', card: '#1F1209', text: '#FEF3C7', muted: '#D6B88C', border: '#3D2614', heroBg: 'linear-gradient(135deg, #170C05 0%, #361F0D 55%, #543114 100%)', prayerBg: 'linear-gradient(135deg, #1F1107 0%, #422610 60%, #613918 100%)' },
  { id: 'moroccan_zellige', cat: 'islamic', name: 'زليج مغربي', tag: 'تراثي • أزرق فاسي', dark: false, primary: '#1D4ED8', primaryLight: '#2563EB', gold: '#D97706', bg: '#F4F7FB', card: '#FFFFFF', text: '#172554', muted: '#475569', border: '#DBEAFE', heroBg: 'linear-gradient(135deg, #172554 0%, #1D4ED8 55%, #3B82F6 100%)', prayerBg: 'linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 60%, #2563EB 100%)' },
  { id: 'pure_modern', cat: 'light', name: 'أبيض مودرن', tag: 'نهاري • أزرق نقي', dark: false, primary: '#1E40AF', primaryLight: '#2563EB', gold: '#0284C7', bg: '#F8FAFC', card: '#FFFFFF', text: '#0F172A', muted: '#64748B', border: '#E2E8F0', heroBg: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 55%, #2563EB 100%)', prayerBg: 'linear-gradient(135deg, #1E293B 0%, #1E40AF 60%, #0284C7 100%)' },
  { id: 'nordic_slate', cat: 'light', name: 'رمادي احترافي', tag: 'نهاري • هادئ وبسيط', dark: false, primary: '#334155', primaryLight: '#475569', gold: '#D97706', bg: '#F1F5F9', card: '#FFFFFF', text: '#0F172A', muted: '#64748B', border: '#CBD5E1', heroBg: 'linear-gradient(135deg, #1E293B 0%, #334155 55%, #475569 100%)', prayerBg: 'linear-gradient(135deg, #1E293B 0%, #334155 60%, #64748B 100%)' },
  { id: 'teal_breeze', cat: 'light', name: 'نسيم الفيروز', tag: 'نهاري • تركواز منعش', dark: false, primary: '#115E59', primaryLight: '#0F766E', gold: '#14B8A6', bg: '#F0FDFA', card: '#FFFFFF', text: '#134E4A', muted: '#4D7C78', border: '#CCFBF1', heroBg: 'linear-gradient(135deg, #093B38 0%, #115E59 55%, #0D9488 100%)', prayerBg: 'linear-gradient(135deg, #0D4A46 0%, #115E59 60%, #14B8A6 100%)' },
  { id: 'sunset_amber', cat: 'light', name: 'شفق العنبر', tag: 'نهاري • دافئ ومشرق', dark: false, primary: '#92400E', primaryLight: '#B45309', gold: '#F59E0B', bg: '#FFFBEB', card: '#FFFFFF', text: '#291D0E', muted: '#786144', border: '#FDE68A', heroBg: 'linear-gradient(135deg, #5C2607 0%, #92400E 55%, #D97706 100%)', prayerBg: 'linear-gradient(135deg, #6E2E09 0%, #B45309 60%, #D97706 100%)' },
  { id: 'desert', cat: 'light', name: 'صحراوي دافئ', tag: 'نهاري • ترابي رملي', dark: false, primary: '#7C4A2D', primaryLight: '#9A5F3D', gold: '#C78A3B', bg: '#FAF4EE', card: '#FFFFFF', text: '#2E1F16', muted: '#796254', border: '#E8D9CB', heroBg: 'linear-gradient(135deg, #4F2C19 0%, #7C4A2D 55%, #9E6240 100%)', prayerBg: 'linear-gradient(135deg, #5B341E 0%, #865132 60%, #A96B47 100%)' },
  { id: 'forest_sage', cat: 'light', name: 'مريمية الطبيعة', tag: 'نهاري • زيتوني هادي', dark: false, primary: '#3F6212', primaryLight: '#4D7C0F', gold: '#84CC16', bg: '#F7FEE7', card: '#FFFFFF', text: '#1A2E05', muted: '#576B3E', border: '#D9F99D', heroBg: 'linear-gradient(135deg, #273D0B 0%, #3F6212 55%, #65A30D 100%)', prayerBg: 'linear-gradient(135deg, #2F4A0D 0%, #4D7C0F 60%, #65A30D 100%)' },
  { id: 'apple_snow', cat: 'light', name: 'ثلجي ناصع', tag: 'نهاري • أبيض وأسود', dark: false, primary: '#18181B', primaryLight: '#27272A', gold: '#0EA5E9', bg: '#FAFAFA', card: '#FFFFFF', text: '#09090B', muted: '#71717A', border: '#E4E4E7', heroBg: 'linear-gradient(135deg, #09090B 0%, #18181B 55%, #3F3F46 100%)', prayerBg: 'linear-gradient(135deg, #18181B 0%, #27272A 60%, #3F3F46 100%)' },
  { id: 'coffee_cream', cat: 'light', name: 'قهوة وكريم', tag: 'نهاري • كافيه هادئ', dark: false, primary: '#4A2C2A', primaryLight: '#6B3E3B', gold: '#C68B59', bg: '#F9F5F0', card: '#FFFFFF', text: '#2D1E1D', muted: '#7A6361', border: '#E6D8CC', heroBg: 'linear-gradient(135deg, #2E1918 0%, #4A2C2A 55%, #734440 100%)', prayerBg: 'linear-gradient(135deg, #3B2220 0%, #5C3734 60%, #804E4A 100%)' },
  { id: 'rose_calm', cat: 'pastel', name: 'وردي ولافندر', tag: 'ناعم • وردي هادي', dark: false, primary: '#831843', primaryLight: '#9D174D', gold: '#DB2777', bg: '#FDF2F8', card: '#FFFFFF', text: '#3B0D22', muted: '#835268', border: '#FBCFE8', heroBg: 'linear-gradient(135deg, #500D28 0%, #831843 55%, #BE185D 100%)', prayerBg: 'linear-gradient(135deg, #611031 0%, #9D174D 60%, #DB2777 100%)' },
  { id: 'sky_pastel', cat: 'pastel', name: 'سحابة سماوية', tag: 'ناعم • أزرق باستيل', dark: false, primary: '#0369A1', primaryLight: '#0284C7', gold: '#38BDF8', bg: '#F0F9FF', card: '#FFFFFF', text: '#0C2D48', muted: '#4E6E88', border: '#BAE6FD', heroBg: 'linear-gradient(135deg, #074469 0%, #0369A1 55%, #0284C7 100%)', prayerBg: 'linear-gradient(135deg, #094F7A 0%, #0284C7 60%, #38BDF8 100%)' },
  { id: 'mint_soft', cat: 'pastel', name: 'نعناع هادي', tag: 'ناعم • أخضر لطيف', dark: false, primary: '#065F46', primaryLight: '#047857', gold: '#34D399', bg: '#ECFDF5', card: '#FFFFFF', text: '#063729', muted: '#4A7366', border: '#A7F3D0', heroBg: 'linear-gradient(135deg, #043D2D 0%, #065F46 55%, #059669 100%)', prayerBg: 'linear-gradient(135deg, #054A36 0%, #047857 60%, #10B981 100%)' },
  { id: 'lavender_mist', cat: 'pastel', name: 'ضباب اللافندر', tag: 'ناعم • بنفسجي فاتح', dark: false, primary: '#5B21B6', primaryLight: '#6D28D9', gold: '#A78BFA', bg: '#F5F3FF', card: '#FFFFFF', text: '#261447', muted: '#68588A', border: '#DDD6FE', heroBg: 'linear-gradient(135deg, #381373 0%, #5B21B6 55%, #7C3AED 100%)', prayerBg: 'linear-gradient(135deg, #44188A 0%, #6D28D9 60%, #8B5CF6 100%)' },
  { id: 'peach_blossom', cat: 'pastel', name: 'زهر الخوخ', tag: 'ناعم • مشمشي دافئ', dark: false, primary: '#9A3412', primaryLight: '#C2410C', gold: '#FB923C', bg: '#FFF7ED', card: '#FFFFFF', text: '#431407', muted: '#8C5B4A', border: '#FED7AA', heroBg: 'linear-gradient(135deg, #7C2D12 0%, #C2410C 55%, #EA580C 100%)', prayerBg: 'linear-gradient(135deg, #9A3412 0%, #EA580C 60%, #FB923C 100%)' },
  { id: 'sakura_pink', cat: 'pastel', name: 'ساكورا اليابان', tag: 'ناعم • وردي كرزي', dark: false, primary: '#9F1239', primaryLight: '#BE123C', gold: '#FB7185', bg: '#FFF1F2', card: '#FFFFFF', text: '#4C0519', muted: '#884B5B', border: '#FECDD3', heroBg: 'linear-gradient(135deg, #881337 0%, #BE123C 55%, #E11D48 100%)', prayerBg: 'linear-gradient(135deg, #9F1239 0%, #E11D48 60%, #F43F5E 100%)' },
  { id: 'butter_cream', cat: 'pastel', name: 'أصفر كريمي', tag: 'ناعم • دافئ ومبهج', dark: false, primary: '#854D0E', primaryLight: '#A16207', gold: '#EAB308', bg: '#FEFCE8', card: '#FFFFFF', text: '#422006', muted: '#7D6744', border: '#FEF08A', heroBg: 'linear-gradient(135deg, #713F12 0%, #A16207 55%, #CA8A04 100%)', prayerBg: 'linear-gradient(135deg, #854D0E 0%, #CA8A04 60%, #EAB308 100%)' },
  { id: 'lilac_pearl', cat: 'pastel', name: 'لؤلؤي ناعم', tag: 'ناعم • رمادي لؤلؤي', dark: false, primary: '#4C1D95', primaryLight: '#6D28D9', gold: '#EC4899', bg: '#FAF5FF', card: '#FFFFFF', text: '#2E1065', muted: '#715B91', border: '#E9D5FF', heroBg: 'linear-gradient(135deg, #3B0764 0%, #6D28D9 55%, #A855F7 100%)', prayerBg: 'linear-gradient(135deg, #4C1D95 0%, #7E22CE 60%, #C084FC 100%)' },
  { id: 'aurora_grad', cat: 'vibrant', name: 'شفق قطبي', tag: 'تدرج • زمردي وبنفسجي', dark: true, primary: '#0F3D3E', primaryLight: '#166062', gold: '#2DD4BF', bg: '#071319', card: '#0F222B', text: '#ECFEFF', muted: '#8BB3C4', border: '#1B3A47', heroBg: 'linear-gradient(135deg, #0F172A 0%, #0D9488 55%, #6366F1 100%)', prayerBg: 'linear-gradient(135deg, #115E59 0%, #0284C7 60%, #4F46E5 100%)' },
  { id: 'sunset_grad', cat: 'vibrant', name: 'غروب استوائي', tag: 'تدرج • برتقالي وبنفسجي', dark: false, primary: '#9D174D', primaryLight: '#BE185D', gold: '#F59E0B', bg: '#FFF7F5', card: '#FFFFFF', text: '#2D142C', muted: '#7A546D', border: '#F5D0C5', heroBg: 'linear-gradient(135deg, #4C1D95 0%, #DB2777 55%, #F59E0B 100%)', prayerBg: 'linear-gradient(135deg, #701A75 0%, #E11D48 60%, #F97316 100%)' },
  { id: 'ocean_grad', cat: 'vibrant', name: 'أعماق المحيط', tag: 'تدرج • أزرق وفيروزي', dark: false, primary: '#0C4A6E', primaryLight: '#0369A1', gold: '#06B6D4', bg: '#F0F9FF', card: '#FFFFFF', text: '#082F49', muted: '#4A708B', border: '#BAE6FD', heroBg: 'linear-gradient(135deg, #082F49 0%, #0284C7 55%, #06B6D4 100%)', prayerBg: 'linear-gradient(135deg, #0C4A6E 0%, #0369A1 60%, #22D3EE 100%)' },
  { id: 'royal_purple', cat: 'vibrant', name: 'بنفسجي ملكي', tag: 'تدرج • نيلي ووردي', dark: true, primary: '#3B0764', primaryLight: '#581C87', gold: '#F472B6', bg: '#11071C', card: '#1E0E30', text: '#FAF5FF', muted: '#B89BD4', border: '#381B57', heroBg: 'linear-gradient(135deg, #1E1B4B 0%, #6D28D9 55%, #DB2777 100%)', prayerBg: 'linear-gradient(135deg, #312E81 0%, #7C3AED 60%, #EC4899 100%)' },
  { id: 'emerald_gold_grad', cat: 'vibrant', name: 'زمرد وذهب', tag: 'تدرج • أخضر مضيء', dark: true, primary: '#064E3B', primaryLight: '#065F46', gold: '#FACC15', bg: '#051A14', card: '#0B2B21', text: '#ECFDF5', muted: '#86B8A8', border: '#144536', heroBg: 'linear-gradient(135deg, #022C22 0%, #059669 55%, #D97706 100%)', prayerBg: 'linear-gradient(135deg, #064E3B 0%, #10B981 60%, #EAB308 100%)' },
  { id: 'cyber_night', cat: 'vibrant', name: 'نيون ليلي', tag: 'تدرج • سماوي وفوشيا', dark: true, primary: '#1E1B4B', primaryLight: '#312E81', gold: '#22D3EE', bg: '#09091A', card: '#12122E', text: '#EEF2FF', muted: '#94A3B8', border: '#262657', heroBg: 'linear-gradient(135deg, #0F172A 0%, #4338CA 55%, #06B6D4 100%)', prayerBg: 'linear-gradient(135deg, #1E1B4B 0%, #6366F1 60%, #22D3EE 100%)' },
  { id: 'night_navy', cat: 'dark', name: 'ليلي كحلي', tag: 'ليلي • مريح للعين', dark: true, primary: '#132A40', primaryLight: '#1C3D5C', gold: '#DFB14B', bg: '#0B1520', card: '#122030', text: '#EEF2F6', muted: '#9EB0C4', border: '#20344A', heroBg: 'linear-gradient(135deg, #07121D 0%, #0F2438 55%, #193A57 100%)', prayerBg: 'linear-gradient(135deg, #091826 0%, #122E47 60%, #1B4263 100%)' },
  { id: 'night_emerald', cat: 'dark', name: 'ليلي الروضة', tag: 'ليلي • أخضر زمردي', dark: true, primary: '#113B2E', primaryLight: '#195442', gold: '#E0B85A', bg: '#091713', card: '#10241D', text: '#EAF4F0', muted: '#94B3A8', border: '#1E3D32', heroBg: 'linear-gradient(135deg, #061C15 0%, #0E3328 55%, #174E3D 100%)', prayerBg: 'linear-gradient(135deg, #08231B 0%, #123F31 60%, #1B5A46 100%)' },
  { id: 'oled_black', cat: 'dark', name: 'أسود OLED', tag: 'ليلي • توفير بطارية', dark: true, primary: '#18181B', primaryLight: '#27272A', gold: '#EAB308', bg: '#000000', card: '#0D0D10', text: '#F4F4F5', muted: '#A1A1AA', border: '#242429', heroBg: 'linear-gradient(135deg, #000000 0%, #121216 55%, #1E1E24 100%)', prayerBg: 'linear-gradient(135deg, #09090B 0%, #18181B 60%, #27272A 100%)' },
  { id: 'oled_emerald', cat: 'dark', name: 'OLED زمردي', tag: 'ليلي • أسود وأخضر', dark: true, primary: '#091F18', primaryLight: '#113328', gold: '#10B981', bg: '#000000', card: '#08120E', text: '#ECFDF5', muted: '#86B5A3', border: '#153328', heroBg: 'linear-gradient(135deg, #000000 0%, #072118 55%, #0F3B2C 100%)', prayerBg: 'linear-gradient(135deg, #030D0A 0%, #0B2E22 60%, #134A37 100%)' },
  { id: 'night_violet', cat: 'dark', name: 'ليلي ليلكي', tag: 'ليلي • عصري وهادي', dark: true, primary: '#2E1F47', primaryLight: '#422D66', gold: '#C084FC', bg: '#0F0B1A', card: '#19132B', text: '#F3EFFA', muted: '#A99BC2', border: '#2E244A', heroBg: 'linear-gradient(135deg, #120B21 0%, #261842 55%, #3B2563 100%)', prayerBg: 'linear-gradient(135deg, #170F29 0%, #2F1F4E 60%, #442C6E 100%)' },
  { id: 'night_burgundy', cat: 'dark', name: 'ليلي عنابي', tag: 'ليلي • دافئ وفخم', dark: true, primary: '#3F1622', primaryLight: '#591F30', gold: '#FBBF24', bg: '#14080C', card: '#210E14', text: '#F9EEF1', muted: '#C49BA7', border: '#3B1B24', heroBg: 'linear-gradient(135deg, #1A090E 0%, #38131E 55%, #541D2D 100%)', prayerBg: 'linear-gradient(135deg, #210B12 0%, #451825 60%, #632235 100%)' },
  { id: 'night_sepia', cat: 'dark', name: 'ليلي دافئ', tag: 'ليلي • بني بلا إجهاد', dark: true, primary: '#36271A', primaryLight: '#4D3826', gold: '#E5A94C', bg: '#140F0A', card: '#211911', text: '#F5EDE4', muted: '#B8A693', border: '#382B1E', heroBg: 'linear-gradient(135deg, #17110B 0%, #302216 55%, #473321 100%)', prayerBg: 'linear-gradient(135deg, #1F160E 0%, #3B2A1B 60%, #523B26 100%)' },
  { id: 'midnight_cyan', cat: 'dark', name: 'منتصف الليل', tag: 'ليلي • سماوي هادي', dark: true, primary: '#0E3442', primaryLight: '#154B5E', gold: '#38BDF8', bg: '#071318', card: '#0E2028', text: '#EBF6FA', muted: '#8EB3C2', border: '#193744', heroBg: 'linear-gradient(135deg, #051014 0%, #0C2C38 55%, #134457 100%)', prayerBg: 'linear-gradient(135deg, #07171E 0%, #103645 60%, #184E63 100%)' },
  { id: 'charcoal_gold', cat: 'dark', name: 'فحمي وذهبي', tag: 'ليلي • تباين مريح', dark: true, primary: '#262626', primaryLight: '#363636', gold: '#F59E0B', bg: '#121212', card: '#1C1C1C', text: '#F5F5F5', muted: '#A3A3A3', border: '#2E2E2E', heroBg: 'linear-gradient(135deg, #0A0A0A 0%, #1F1F1F 55%, #303030 100%)', prayerBg: 'linear-gradient(135deg, #121212 0%, #262626 60%, #383838 100%)' },
  { id: 'nord_dark', cat: 'dark', name: 'نورد ثلجي', tag: 'ليلي • أزرق رمادي', dark: true, primary: '#2E3440', primaryLight: '#3B4252', gold: '#88C0D0', bg: '#1E222A', card: '#262B35', text: '#ECEFF4', muted: '#A5B1C2', border: '#3B4252', heroBg: 'linear-gradient(135deg, #1A1E26 0%, #2E3440 55%, #434C5E 100%)', prayerBg: 'linear-gradient(135deg, #242933 0%, #2E3440 60%, #4C566A 100%)' }
];

const MANARAH_FONT_OPTIONS = [
  { id: 'Cairo', label: 'كايرو (عصري)', css: "'Cairo', sans-serif" },
  { id: 'Tajawal', label: 'تجوّل (ناعم)', css: "'Tajawal', sans-serif" },
  { id: 'Readex Pro', label: 'ريدكس (أنيق)', css: "'Readex Pro', sans-serif" },
  { id: 'Alexandria', label: 'إسكندرية (حديث)', css: "'Alexandria', sans-serif" },
  { id: 'Almarai', label: 'المراعي (واضح)', css: "'Almarai', sans-serif" },
  { id: 'IBM Plex Sans Arabic', label: 'IBM (احترافي)', css: "'IBM Plex Sans Arabic', sans-serif" },
  { id: 'Rubik', label: 'روبيك (متوازن)', css: "'Rubik', sans-serif" },
  { id: 'Changa', label: 'شانجا (عريض)', css: "'Changa', sans-serif" },
  { id: 'Noto Naskh Arabic', label: 'نسخ (مريح للقراءة)', css: "'Noto Naskh Arabic', serif" },
  { id: 'Amiri', label: 'أميري (تراثي)', css: "'Amiri', serif" }
];

const MANARAH_QUICK_ACCENTS = [
  { name: 'ذهبي ملكي', p: '#0E3454', g: '#C89B3C' },
  { name: 'زمردي', p: '#0F4C3A', g: '#10B981' },
  { name: 'أزرق سماوي', p: '#1E3A8A', g: '#38BDF8' },
  { name: 'بنفسجي', p: '#4C1D95', g: '#A78BFA' },
  { name: 'عنابي دافئ', p: '#7F1D1D', g: '#F59E0B' },
  { name: 'وردي ناعم', p: '#831843', g: '#F472B6' },
  { name: 'زيتوني', p: '#365314', g: '#84CC16' },
  { name: 'فيروزي', p: '#0F4C5C', g: '#2DD4BF' },
  { name: 'بني مصحفي', p: '#5B3E22', g: '#D97706' },
  { name: 'رمادي فحمي', p: '#1F2937', g: '#EAB308' },
  { name: 'نيلي', p: '#312E81', g: '#818CF8' },
  { name: 'كاكاو', p: '#4A2C2A', g: '#E09F3E' },
  { name: 'مرجاني', p: '#9F1239', g: '#FB7185' },
  { name: 'كهرماني', p: '#78350F', g: '#FBBF24' }
];

let activeThemeCatFilter = 'all';
let activeWpCatFilter = 'all';
let cachedUserWallpaperDataUrl = '';
let liveWpRafId = null;

function showThemeToast(msg) {
  const el = document.getElementById('themeApplyToast');
  if (!el) return;
  el.textContent = '✅ تم التطبيق: ' + msg;
  el.style.display = 'block';
  clearTimeout(window.__themeToastTimer);
  window.__themeToastTimer = setTimeout(() => { el.style.display = 'none'; }, 2400);
}

function ensureManarahFontsLoaded() {
  if (document.getElementById('manarahExtraFontsLink')) return;
  const lnk = document.createElement('link');
  lnk.id = 'manarahExtraFontsLink';
  lnk.rel = 'stylesheet';
  lnk.href = 'https://fonts.googleapis.com/css2?family=Alexandria:wght@400;600;700&family=Almarai:wght@400;700;800&family=Amiri:wght@400;700&family=Cairo:wght@400;600;700;800&family=Changa:wght@400;600;700&family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=Noto+Naskh+Arabic:wght@400;600;700&family=Readex+Pro:wght@400;600;700&family=Rubik:wght@400;600;700&family=Tajawal:wght@400;500;700;800&display=swap';
  document.head.appendChild(lnk);
}

function ensureWallpaperLayers() {
  let wpLayer = document.getElementById('manarahWallpaperLayer');
  let liveCv = document.getElementById('manarahLiveWpCanvas');
  let overlay = document.getElementById('manarahWallpaperOverlay');
  if (!wpLayer) { wpLayer = document.createElement('div'); wpLayer.id = 'manarahWallpaperLayer'; document.body.prepend(wpLayer); }
  if (!liveCv) { liveCv = document.createElement('canvas'); liveCv.id = 'manarahLiveWpCanvas'; wpLayer.after(liveCv); }
  if (!overlay) { overlay = document.createElement('div'); overlay.id = 'manarahWallpaperOverlay'; liveCv.after(overlay); }
  return { wpLayer, liveCv, overlay };
}

function openWpDb() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no_idb'));
    const req = indexedDB.open('manarah_wallpapers_db', 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('wp')) req.result.createObjectStore('wp'); };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function saveUserWallpaperIdb(dataUrl) {
  cachedUserWallpaperDataUrl = dataUrl || '';
  try {
    const db = await openWpDb();
    await new Promise(res => {
      const tx = db.transaction('wp', 'readwrite');
      if (dataUrl) tx.objectStore('wp').put(dataUrl, 'user_wp');
      else tx.objectStore('wp').delete('user_wp');
      tx.oncomplete = () => res(); tx.onerror = () => res();
    });
  } catch (e) {}
}

async function loadUserWallpaperIdb() {
  try {
    const db = await openWpDb();
    return await new Promise(res => {
      const r = db.transaction('wp', 'readonly').objectStore('wp').get('user_wp');
      r.onsuccess = () => res(r.result || ''); r.onerror = () => res('');
    });
  } catch (e) { return ''; }
}

function stopLiveWallpaper() {
  if (liveWpRafId) { cancelAnimationFrame(liveWpRafId); liveWpRafId = null; }
  document.body.classList.remove('has-live-wp');
}

function startLiveWallpaper(liveId) {
  stopLiveWallpaper();
  const cfg = MANARAH_LIVE_WALLPAPERS.find(x => x.id === liveId);
  const { liveCv: cv } = ensureWallpaperLayers();
  if (!cfg || !cv) return;
  document.body.classList.add('has-live-wp');
  cv.style.display = 'block';

  const ctx = cv.getContext('2d');
  const resize = () => {
    cv.width = window.innerWidth || document.documentElement.clientWidth || 360;
    cv.height = window.innerHeight || document.documentElement.clientHeight || 740;
  };
  resize();
  window.addEventListener('resize', resize);

  const count = cfg.mode === 'stars' ? 90 : cfg.mode === 'snow' ? 70 : 40;
  const pts = Array.from({ length: count }, () => ({
    x: Math.random() * cv.width, y: Math.random() * cv.height,
    r: cfg.mode === 'bokeh' || cfg.mode === 'lanterns' ? (10 + Math.random() * 24) : (1.8 + Math.random() * 3.5),
    vx: (Math.random() - 0.5) * 0.5,
    vy: cfg.mode === 'snow' ? (0.5 + Math.random() * 1.2) : cfg.mode === 'float_up' || cfg.mode === 'lanterns' ? -(0.35 + Math.random() * 0.75) : (Math.random() - 0.5) * 0.35,
    ph: Math.random() * Math.PI * 2
  }));

  let t = 0;
  function frame() {
    t += 0.022;
    // Paint rich gradient background directly inside canvas so it NEVER disappears!
    const grd = ctx.createLinearGradient(0, 0, cv.width * 0.6, cv.height);
    grd.addColorStop(0, cfg.g1 || '#0A1B2E');
    grd.addColorStop(0.55, cfg.g2 || '#133152');
    grd.addColorStop(1, cfg.g3 || '#1D466E');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, cv.width, cv.height);

    if (cfg.mode === 'aurora' || cfg.mode === 'waves') {
      for (let b = 0; b < 3; b++) {
        ctx.beginPath();
        const baseY = cv.height * (0.24 + b * 0.22);
        ctx.moveTo(0, cv.height);
        for (let x = 0; x <= cv.width; x += 22) ctx.lineTo(x, baseY + Math.sin(x * 0.008 + t * (1 + b * 0.35) + b) * 42);
        ctx.lineTo(cv.width, cv.height); ctx.closePath();
        ctx.fillStyle = hexToRgba(cfg.pColor, 0.16 + b * 0.05); ctx.fill();
      }
    }
    for (const p of pts) {
      p.x += p.vx + (cfg.mode === 'snow' ? Math.sin(t + p.ph) * 0.45 : 0);
      p.y += p.vy;
      if (p.x < -30) p.x = cv.width + 30;
      if (p.x > cv.width + 30) p.x = -30;
      if (p.y < -30) p.y = cv.height + 30;
      if (p.y > cv.height + 30) p.y = -30;
      const alpha = cfg.mode === 'stars'
        ? (0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + p.ph)))
        : (cfg.mode === 'bokeh' || cfg.mode === 'lanterns' ? 0.25 + 0.18 * Math.sin(t + p.ph) : 0.68);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(cfg.pColor, alpha);
      ctx.fill();
    }
    liveWpRafId = requestAnimationFrame(frame);
  }
  frame();
}

function hexToRgba(hex, alpha) {
  const c = String(hex || '#C89B3C').replace('#', '');
  if (c.length !== 6) return `rgba(200,155,60,${alpha})`;
  return `rgba(${parseInt(c.slice(0,2),16)},${parseInt(c.slice(2,4),16)},${parseInt(c.slice(4,6),16)},${alpha})`;
}
function shadeHex(hex, pct) {
  const c = String(hex || '#0E3454').replace('#', '');
  if (c.length !== 6) return hex;
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(parseInt(c.slice(0,2),16)+255*pct/100), clamp(parseInt(c.slice(2,4),16)+255*pct/100), clamp(parseInt(c.slice(4,6),16)+255*pct/100)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function isHexDark(hex) {
  const c = String(hex || '#FFFFFF').replace('#', '');
  if (c.length !== 6) return false;
  return (0.299 * parseInt(c.slice(0,2),16) + 0.587 * parseInt(c.slice(2,4),16) + 0.114 * parseInt(c.slice(4,6),16)) < 128;
}
function getManarahDesign() {
  const def = {
    preset: localStorage.getItem('manarah_theme') === 'dark' ? 'night_navy' : 'royal',
    customPrimary: '', customGold: '', customBg: '', customCard: '',
    font: 'Cairo', scale: 1, cornerShape: 'balanced', cardStyle: 'soft', btnShape: 'default',
    heroShape: 'classic', patternStyle: 'dots', navStyle: 'classic', compact: false,
    wpType: 'none', wpUrl: '', wpLiveId: '', wpDim: 0.30, wpBlur: 0, cardAlpha: 0.85
  };
  try { const saved = JSON.parse(localStorage.getItem('manarah_custom_design') || 'null'); return saved ? { ...def, ...saved } : def; } catch (e) { return def; }
}
function saveManarahDesign(cfg) { try { localStorage.setItem('manarah_custom_design', JSON.stringify(cfg)); } catch (e) {} }

window.applyManarahDesign = function(cfg) {
  ensureManarahFontsLoaded();
  const { wpLayer, liveCv, overlay } = ensureWallpaperLayers();
  const d = cfg || getManarahDesign();
  const p = MANARAH_THEME_PRESETS.find(x => x.id === d.preset) || MANARAH_THEME_PRESETS[0];

  const primary = d.customPrimary || p.primary;
  const primaryLight = d.customPrimary ? shadeHex(d.customPrimary, 12) : p.primaryLight;
  const gold = d.customGold || p.gold;
  const bg = d.customBg || p.bg;
  const bgIsDark = d.customBg ? isHexDark(d.customBg) : p.dark;

  const baseCardHex = d.customCard || (d.customBg ? (bgIsDark ? shadeHex(bg, 6) : '#FFFFFF') : p.card);
  const text = d.customBg ? (bgIsDark ? '#EEF2F6' : '#1B2632') : p.text;
  const muted = d.customBg ? (bgIsDark ? '#9EB0C4' : '#5C6B7A') : p.muted;
  const border = d.customBg ? (bgIsDark ? shadeHex(bg, 14) : shadeHex(bg, -10)) : p.border;
  const heroBg = d.customPrimary ? `linear-gradient(135deg, ${shadeHex(primary, -10)} 0%, ${primary} 55%, ${primaryLight} 100%)` : p.heroBg;
  const prayerBg = d.customPrimary ? `linear-gradient(135deg, ${shadeHex(primary, -7)} 0%, ${primary} 60%, ${shadeHex(primary, 16)} 100%)` : p.prayerBg;

  let activeWpSrc = '', activeWpFallback = '', hasLive = false;
  if (d.wpType === 'live' && d.wpLiveId) {
    hasLive = true;
    document.body.classList.remove('has-wallpaper');
    wpLayer.innerHTML = ''; wpLayer.style.display = 'none';
    liveCv.style.display = 'block'; overlay.style.display = 'block';
    startLiveWallpaper(d.wpLiveId);
  } else {
    stopLiveWallpaper();
    liveCv.style.display = 'none';
    if (d.wpType === 'user' && cachedUserWallpaperDataUrl) activeWpSrc = cachedUserWallpaperDataUrl;
    else if ((d.wpType === 'world' || d.wpType === 'url') && d.wpUrl) {
      activeWpSrc = d.wpUrl;
      const wpObj = MANARAH_WORLD_WALLPAPERS.find(w => w.url === d.wpUrl);
      activeWpFallback = (wpObj && wpObj.fallback) || p.heroBg;
    }
    const hasImgWp = !!activeWpSrc;
    document.body.classList.toggle('has-wallpaper', hasImgWp);
    wpLayer.style.display = hasImgWp ? 'block' : 'none';
    overlay.style.display = hasImgWp ? 'block' : 'none';
    if (hasImgWp) {
      wpLayer.style.background = activeWpFallback || p.heroBg;
      const curImg = wpLayer.querySelector('img');
      if (!curImg || curImg.dataset.srcUrl !== activeWpSrc) {
        wpLayer.innerHTML = '';
        const im = document.createElement('img');
        im.referrerPolicy = 'no-referrer'; im.alt = '';
        im.dataset.srcUrl = activeWpSrc;
        im.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
        im.onerror = () => { im.style.display = 'none'; };
        im.src = activeWpSrc;
        wpLayer.appendChild(im);
      }
    } else { wpLayer.innerHTML = ''; wpLayer.style.background = 'none'; }
  }

  const hasAnyWp = !!activeWpSrc || hasLive;
  const wpDim = d.wpDim !== undefined ? Number(d.wpDim) : 0.30;
  const wpBlur = Number(d.wpBlur || 0);
  const cardAlpha = hasAnyWp ? (d.cardAlpha !== undefined ? Number(d.cardAlpha) : 0.85) : 1;
  const cardCss = (cardAlpha < 1 && baseCardHex.startsWith('#')) ? hexToRgba(baseCardHex, cardAlpha) : baseCardHex;
  const solidSurface = baseCardHex;
  const goldSoft = hexToRgba(gold, bgIsDark ? 0.18 : 0.14);
  const fontObj = MANARAH_FONT_OPTIONS.find(f => f.id === d.font) || MANARAH_FONT_OPTIONS[0];
  const uiScale = Number(d.scale || 1);

  const shapeMap = {
    sharp: ['0px','0px','0px'], soft: ['8px','8px','6px'], balanced: ['16px','16px','12px'],
    round: ['26px','26px','20px'], ultra_round: ['34px','34px','26px'],
    leaf: ['18px','28px 6px 28px 6px','16px 4px 16px 4px'],
    leaf_rev: ['18px','6px 28px 6px 28px','4px 16px 4px 16px'],
    arch: ['18px','28px 28px 6px 6px','18px 18px 6px 6px'],
    petal: ['18px','28px 28px 28px 4px','18px 18px 18px 4px'],
    ribbon: ['16px','4px 24px 24px 4px','4px 16px 16px 4px']
  };
  const sh = shapeMap[d.cornerShape || 'balanced'] || shapeMap.balanced;

  const pat = d.patternStyle || 'dots';
  let patOp = '0.08', patImg = `radial-gradient(circle at 20px 20px, ${gold} 1.5px, transparent 0)`, patSize = '32px 32px';
  if (pat === 'none') patOp = '0';
  else if (pat === 'stars') { patOp = '0.12'; patImg = `radial-gradient(circle at 16px 16px, ${gold} 1.8px, transparent 0), radial-gradient(circle at 32px 32px, ${gold} 1.2px, transparent 0)`; }
  else if (pat === 'arabesque') { patOp = '0.10'; patImg = `linear-gradient(135deg, ${gold} 12%, transparent 12%), linear-gradient(225deg, ${gold} 12%, transparent 12%), linear-gradient(45deg, ${gold} 12%, transparent 12%), linear-gradient(315deg, ${gold} 12%, transparent 12%)`; patSize = '24px 24px'; }
  else if (pat === 'grid') { patOp = '0.09'; patImg = `linear-gradient(${gold} 1px, transparent 1px), linear-gradient(90deg, ${gold} 1px, transparent 1px)`; patSize = '22px 22px'; }
  else if (pat === 'checker') { patOp = '0.09'; patImg = `repeating-conic-gradient(${gold} 0% 25%, transparent 0% 50%)`; patSize = '24px 24px'; }
  else if (pat === 'rings') { patOp = '0.11'; patImg = `radial-gradient(circle at center, transparent 8px, ${gold} 9px, transparent 10px)`; patSize = '28px 28px'; }
  else if (pat === 'waves') { patOp = '0.09'; patImg = `repeating-linear-gradient(45deg, ${gold} 0, ${gold} 1px, transparent 0, transparent 14px)`; patSize = '20px 20px'; }

  let dyn = document.getElementById('manarahActiveDesignCSS');
  if (!dyn) { dyn = document.createElement('style'); dyn.id = 'manarahActiveDesignCSS'; }
  document.head.appendChild(dyn);
  dyn.textContent = `
    :root, body, body.dark {
      --primary: ${primary} !important; --primary-light: ${primaryLight} !important;
      --gold: ${gold} !important; --gold-soft: ${goldSoft} !important;
      --bg: ${bg} !important; --card: ${cardCss} !important;
      --text: ${text} !important; --muted: ${muted} !important; --border: ${border} !important;
      --hero-bg: ${heroBg} !important; --prayer-bg: ${prayerBg} !important;
      --app-font: ${fontObj.css} !important; --ui-scale: ${uiScale} !important;
      --radius: ${sh[0]} !important; --card-radius-css: ${sh[1]} !important; --btn-radius-css: ${sh[2]} !important;
    }
    html { font-size: ${Math.round(16 * uiScale * 10) / 10}px !important; background: ${hasAnyWp ? '#070E17' : bg} !important; }
    body, body.dark { font-family: ${fontObj.css} !important; background: ${hasAnyWp ? 'transparent' : bg} !important; color: ${text} !important; }
    #manarahAppRoot { position: relative !important; z-index: 2 !important; background: transparent !important; }
    #manarahWallpaperLayer { position: fixed !important; inset: 0 !important; z-index: 0 !important; overflow: hidden !important; pointer-events: none !important; filter: blur(${wpBlur}px) !important; transform: scale(1.04) !important; }
    #manarahLiveWpCanvas { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; z-index: 0 !important; pointer-events: none !important; }
    #manarahWallpaperOverlay { position: fixed !important; inset: 0 !important; z-index: 1 !important; pointer-events: none !important; background: rgba(10, 18, 28, ${hasLive ? (wpDim * 0.25) : wpDim}) !important; }
    .hero { background: ${heroBg} !important; border-bottom-color: ${gold} !important; }
    .hero::before { opacity: ${patOp} !important; background-image: ${patImg} !important; background-size: ${patSize} !important; }
    .next-prayer-card { background: ${prayerBg} !important; border-radius: ${sh[1]} !important; }
    .card, .item-card, .tool-box, .fed-box, .fatwa-hit, .book-sec-card, .lib-card-rich {
      background: ${cardCss} !important; color: ${text} !important; border-color: ${border} !important; border-radius: ${sh[1]} !important;
    }
    /* Keep bottom nav and modal dialogs crisp & solid so text never bleeds through */
    .mobile-nav { background: ${solidSurface} !important; border-color: ${border} !important; }
    .modal, .side-drawer { background: ${solidSurface} !important; color: ${text} !important; border-color: ${border} !important; border-radius: ${sh[1]} !important; }
    .modal-header, .nav-btn.active { background: ${primary} !important; }
    .btn:not(.btn-gold):not(.btn-outline) { background: ${primary} !important; color: #fff !important; }
    .btn-gold, .chip.active { background: ${gold} !important; color: #101820 !important; border-color: ${gold} !important; }
    .btn, .chip, .input, .tool-input, .icon-btn { border-radius: ${sh[2]} !important; }
    #themeStudioModal { background: rgba(5, 14, 24, 0.38) !important; }
    .wp-card img.wp-thumb-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0; pointer-events: none; }
    .wp-card .wp-card-label { position: relative; z-index: 1; }
    .wp-card .wp-live-badge { z-index: 2; }
  `;

  document.body.classList.toggle('dark', bgIsDark);
  document.documentElement.dataset.theme = bgIsDark ? 'dark' : 'light';
  document.body.classList.remove('style-soft','style-bordered','style-islamic_arch','style-glass','style-elevated','style-neon_glow','style-neumorphic','style-accent_side','style-accent_top','style-flat');
  document.body.classList.add('style-' + (d.cardStyle || (hasAnyWp ? 'glass' : 'soft')));
  document.body.classList.remove('btnshape-default','btnshape-pill','btnshape-square','btnshape-leaf_btn','btnshape-outline_3d');
  document.body.classList.add('btnshape-' + (d.btnShape || 'default'));
  document.body.classList.remove('hero-classic','hero-curved','hero-arch','hero-floating','hero-wave_slant','hero-compact_bar');
  document.body.classList.add('hero-' + (d.heroShape || 'classic'));
  document.body.classList.remove('nav-classic','nav-floating','nav-pill','nav-dock_glass','nav-minimal');
  document.body.classList.add('nav-' + (d.navStyle || 'classic'));
  document.body.classList.toggle('ui-compact', !!d.compact);

  const tb = document.getElementById('themeBtn');
  if (tb) tb.innerHTML = bgIsDark ? '<span class="tb-ico">☀️</span><span>نهاري</span>' : '<span class="tb-ico">🌙</span><span>ليلي</span>';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', primary);
  localStorage.setItem('manarah_theme', bgIsDark ? 'dark' : 'light');
};

window.searchWorldWallpapersLive = async function() {
  const inp = document.getElementById('worldWpSearchInp');
  const box = document.getElementById('worldWpSearchResults');
  const q = (inp && inp.value || '').trim();
  if (!q || !box) return;
  box.style.display = 'grid';
  box.innerHTML = '<div class="loader" style="grid-column:1/-1;padding:10px;">⏳ جاري البحث عن صور عالية الدقة من العالم...</div>';
  try {
    const u = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&gsrlimit=12&prop=imageinfo&iiprop=url&iiurlwidth=960&format=json&origin=*`;
    const r = await fetch(u);
    if (!r.ok) throw 0;
    const d = await r.json();
    const pages = d && d.query && d.query.pages ? Object.values(d.query.pages) : [];
    const imgs = pages.map(pg => {
      const info = pg.imageinfo && pg.imageinfo[0];
      const url = info && (info.thumburl || info.url);
      const title = (pg.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '').slice(0, 32);
      return url && /\.(jpe?g|png|webp)/i.test(url) ? { url, title } : null;
    }).filter(Boolean);
    if (!imgs.length) { box.innerHTML = '<div class="meta" style="grid-column:1/-1;text-align:center;">لم يُعثر على صور — جرّب كلمة أخرى.</div>'; return; }
    box.innerHTML = imgs.map(im => `
      <div class="wp-card" style="background:linear-gradient(135deg,#0E3454,#164873);" onclick="applyDirectFoundWallpaper('${escapeJs(im.url)}')">
        <img class="wp-thumb-img" src="${im.url.replace(/"/g, '&quot;')}" referrerpolicy="no-referrer" loading="lazy" alt="" onerror="this.style.display='none'" />
        <div class="wp-card-label">${im.title.replace(/</g, '&lt;')}</div>
      </div>
    `).join('');
  } catch (e) { box.innerHTML = '<div class="meta" style="grid-column:1/-1;text-align:center;">⚠️ تعذر البحث الآن — تأكد من اتصال الإنترنت.</div>'; }
};

window.applyDirectFoundWallpaper = function(url) {
  const d = getManarahDesign(); d.wpType = 'url'; d.wpUrl = url; d.wpLiveId = '';
  if (!d.cardStyle || d.cardStyle === 'soft') d.cardStyle = 'glass';
  saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI(); showThemeToast('خلفية مخصصة');
};
window.filterWorldWallpapers = function(cat, btn) {
  activeWpCatFilter = cat || 'all';
  document.querySelectorAll('#wpCatChips .chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderThemeStudioUI();
};
window.selectLiveWallpaper = function(liveId) {
  const lw = MANARAH_LIVE_WALLPAPERS.find(x => x.id === liveId);
  const d = getManarahDesign(); d.wpType = 'live'; d.wpLiveId = liveId; d.wpUrl = '';
  if (!d.cardStyle || d.cardStyle === 'soft') d.cardStyle = 'glass';
  saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI(); showThemeToast((lw && lw.name) || 'خلفية متحركة');
};
window.selectWorldWallpaper = function(wpId) {
  const wp = MANARAH_WORLD_WALLPAPERS.find(w => w.id === wpId);
  if (!wp) return;
  const d = getManarahDesign(); d.wpType = 'world'; d.wpUrl = wp.url; d.wpLiveId = '';
  if (!d.cardStyle || d.cardStyle === 'soft') d.cardStyle = 'glass';
  saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI(); showThemeToast(wp.name);
};
window.applyWallpaperFromUrl = function() {
  const inp = document.getElementById('customWallpaperUrlInp');
  const u = (inp && inp.value || '').trim();
  if (/^https?:\/\//i.test(u)) applyDirectFoundWallpaper(u);
};
window.handleUserWallpaperUpload = function(inputEl) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function(ev) {
    const rawDataUrl = ev.target.result;
    cachedUserWallpaperDataUrl = rawDataUrl;
    const d = getManarahDesign(); d.wpType = 'user'; d.wpUrl = ''; d.wpLiveId = '';
    if (!d.cardStyle || d.cardStyle === 'soft') d.cardStyle = 'glass';
    saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI(); showThemeToast('صورتك من الجهاز');
    const img = new Image();
    img.onload = async function() {
      try {
        const maxDim = 1280; let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) { if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; } else { w = Math.round(w * maxDim / h); h = maxDim; } }
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        await saveUserWallpaperIdb(cv.toDataURL('image/jpeg', 0.84));
      } catch (e) { await saveUserWallpaperIdb(rawDataUrl); }
    };
    img.onerror = () => saveUserWallpaperIdb(rawDataUrl);
    img.src = rawDataUrl;
  };
  reader.readAsDataURL(file);
};
window.clearManarahWallpaper = async function() {
  const d = getManarahDesign(); d.wpType = 'none'; d.wpUrl = ''; d.wpLiveId = '';
  saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI(); showThemeToast('إزالة الخلفية');
};
window.updateWallpaperOpt = function(key, val) {
  const d = getManarahDesign();
  if (key === 'dim') d.wpDim = val; if (key === 'blur') d.wpBlur = val; if (key === 'cardAlpha') d.cardAlpha = val;
  saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI();
};
window.filterThemePresets = function(cat, btn) {
  activeThemeCatFilter = cat || 'all';
  document.querySelectorAll('#themeCatFilterChips .chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderThemeStudioUI();
};
function getSavedDesignSlots() { try { return JSON.parse(localStorage.getItem('manarah_saved_designs') || '[]'); } catch (e) { return []; } }
window.saveCurrentDesignSlot = function() {
  const inp = document.getElementById('saveCustomDesignNameInp');
  const name = (inp && inp.value || '').trim() || ('تصميمي ' + (getSavedDesignSlots().length + 1));
  const list = getSavedDesignSlots();
  list.unshift({ id: Date.now(), name: name.slice(0, 30), cfg: getManarahDesign() });
  localStorage.setItem('manarah_saved_designs', JSON.stringify(list.slice(0, 12)));
  if (inp) inp.value = ''; renderThemeStudioUI(); showThemeToast('حفظ ' + name);
};
window.applySavedDesignSlot = function(slotId) {
  const item = getSavedDesignSlots().find(x => x.id === slotId);
  if (!item || !item.cfg) return;
  saveManarahDesign(item.cfg); applyManarahDesign(item.cfg); renderThemeStudioUI(); showThemeToast(item.name);
};
window.deleteSavedDesignSlot = function(slotId) {
  localStorage.setItem('manarah_saved_designs', JSON.stringify(getSavedDesignSlots().filter(x => x.id !== slotId)));
  renderThemeStudioUI();
};

window.renderThemeStudioUI = function() {
  const d = getManarahDesign();
  const activePreset = MANARAH_THEME_PRESETS.find(x => x.id === d.preset) || MANARAH_THEME_PRESETS[0];
  const wpGrid = document.getElementById('worldWallpaperGrid');
  if (wpGrid) {
    let cardsHtml = '';
    if (activeWpCatFilter === 'all' || activeWpCatFilter === 'live') {
      cardsHtml += MANARAH_LIVE_WALLPAPERS.map(lw => `
        <div class="wp-card ${d.wpType === 'live' && d.wpLiveId === lw.id ? 'active' : ''}" style="background:${lw.bg};" onclick="selectLiveWallpaper('${lw.id}')">
          <span class="wp-live-badge">✨ حيّ</span>
          <div class="wp-card-label">${lw.name}</div>
        </div>`).join('');
    }
    if (activeWpCatFilter !== 'live') {
      const wpList = activeWpCatFilter === 'all' ? MANARAH_WORLD_WALLPAPERS : MANARAH_WORLD_WALLPAPERS.filter(w => w.cat === activeWpCatFilter);
      cardsHtml += wpList.map(w => `
        <div class="wp-card ${d.wpType === 'world' && d.wpUrl === w.url ? 'active' : ''}" style="background:${w.fallback};" onclick="selectWorldWallpaper('${w.id}')">
          <img class="wp-thumb-img" src="${w.url}" referrerpolicy="no-referrer" loading="lazy" alt="" onerror="this.style.display='none'" />
          <div class="wp-card-label">${w.name}</div>
        </div>`).join('');
    }
    wpGrid.innerHTML = cardsHtml;
  }
  const dimSl = document.getElementById('wpDimSlider'), dimVl = document.getElementById('wpDimVal');
  const dimPct = Math.round((d.wpDim !== undefined ? d.wpDim : 0.30) * 100);
  if (dimSl) dimSl.value = String(dimPct); if (dimVl) dimVl.textContent = dimPct + '%';
  const blSl = document.getElementById('wpBlurSlider'), blVl = document.getElementById('wpBlurVal');
  if (blSl) blSl.value = String(d.wpBlur || 0); if (blVl) blVl.textContent = (d.wpBlur || 0) + 'px';
  const caSl = document.getElementById('wpCardOpSlider'), caVl = document.getElementById('wpCardOpVal');
  const caPct = Math.round((d.cardAlpha !== undefined ? d.cardAlpha : 0.85) * 100);
  if (caSl) caSl.value = String(caPct); if (caVl) caVl.textContent = caPct + '%';

  const list = activeThemeCatFilter === 'all' ? MANARAH_THEME_PRESETS : MANARAH_THEME_PRESETS.filter(p => p.cat === activeThemeCatFilter);
  const pGrid = document.getElementById('themePresetGrid');
  if (pGrid) {
    pGrid.innerHTML = list.map(p => `
      <div class="theme-preset-card ${d.preset === p.id && !d.customPrimary && !d.customBg ? 'active' : ''}" onclick="selectThemePreset('${p.id}')">
        <div class="theme-preview-bar" style="background:${p.heroBg};">
          <div class="theme-swatch-dots"><span style="background:${p.primary};"></span><span style="background:${p.gold};"></span><span style="background:${p.bg};"></span></div>
          <span style="font-size:0.74rem;">${p.dark ? '🌙' : '☀️'}</span>
        </div>
        <div class="theme-preset-name">${p.name}</div>
        <div class="theme-preset-tag">${p.tag}</div>
      </div>`).join('');
  }
  const accRow = document.getElementById('quickAccentRow');
  if (accRow) accRow.innerHTML = MANARAH_QUICK_ACCENTS.map(a => `<button type="button" class="accent-dot-btn" title="${a.name}" style="background:linear-gradient(135deg,${a.p} 50%,${a.g} 50%);" onclick="applyQuickAccent('${a.p}','${a.g}')"></button>`).join('');
  const cp = document.getElementById('custPrimaryColor'), cg = document.getElementById('custGoldColor');
  const cb = document.getElementById('custBgColor'), cc = document.getElementById('custCardColor');
  if (cp) cp.value = d.customPrimary || activePreset.primary; if (cg) cg.value = d.customGold || activePreset.gold;
  if (cb) cb.value = d.customBg || activePreset.bg; if (cc) cc.value = d.customCard || activePreset.card;
  const fChips = document.getElementById('fontFamilyChips');
  if (fChips) fChips.innerHTML = MANARAH_FONT_OPTIONS.map(f => `<button type="button" class="chip ${d.font === f.id ? 'active' : ''}" style="font-family:${f.css};" onclick="updateCustomDesignField('font','${f.id}')">${f.label}</button>`).join('');
  const sl = document.getElementById('uiScaleSlider'), sv = document.getElementById('uiScaleVal');
  const pct = Math.round((d.scale || 1) * 100);
  if (sl) sl.value = String(pct); if (sv) sv.textContent = pct + '%';

  document.querySelectorAll('#radiusStyleChips .chip').forEach(c => c.classList.toggle('active', c.dataset.rad === (d.cornerShape || 'balanced')));
  document.querySelectorAll('#cardStyleChips .chip').forEach(c => c.classList.toggle('active', c.dataset.cs === (d.cardStyle || 'soft')));
  document.querySelectorAll('#btnShapeChips .chip').forEach(c => c.classList.toggle('active', c.dataset.bs === (d.btnShape || 'default')));
  document.querySelectorAll('#heroShapeChips .chip').forEach(c => c.classList.toggle('active', c.dataset.hshape === (d.heroShape || 'classic')));
  document.querySelectorAll('#patternStyleChips .chip').forEach(c => c.classList.toggle('active', c.dataset.pat === (d.patternStyle || 'dots')));
  document.querySelectorAll('#navStyleChips .chip').forEach(c => c.classList.toggle('active', c.dataset.nav === (d.navStyle || 'classic')));
  const cChk = document.getElementById('custCompactChk');
  if (cChk) cChk.checked = !!d.compact;

  const slotsBox = document.getElementById('savedDesignSlotsBox');
  if (slotsBox) {
    const slots = getSavedDesignSlots();
    slotsBox.innerHTML = slots.length
      ? slots.map(sl => `<span class="chip" style="display:inline-flex;align-items:center;gap:6px;"><span onclick="applySavedDesignSlot(${sl.id})">⭐ ${sl.name.replace(/</g, '&lt;')}</span><span style="opacity:0.7;cursor:pointer;" onclick="event.stopPropagation();deleteSavedDesignSlot(${sl.id})">✕</span></span>`).join('')
      : '<span class="meta" style="font-size:0.78rem;">احفظ تشكيلتك المفضلة هنا للعودة إليها بضغطة واحدة.</span>';
  }
};

window.openThemeStudio = function() { renderThemeStudioUI(); openModal('themeStudioModal'); };
window.selectThemePreset = function(presetId) {
  const p = MANARAH_THEME_PRESETS.find(x => x.id === presetId);
  const d = getManarahDesign(); d.preset = presetId; d.customPrimary = ''; d.customGold = ''; d.customBg = ''; d.customCard = '';
  saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI(); showThemeToast((p && p.name) || presetId);
};
window.applyQuickAccent = function(pHex, gHex) {
  const d = getManarahDesign(); d.customPrimary = pHex; d.customGold = gHex;
  saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI(); showThemeToast('ألوان مخصصة');
};
window.updateCustomColor = function(which, hex) {
  const d = getManarahDesign();
  if (which === 'primary') d.customPrimary = hex; if (which === 'gold') d.customGold = hex;
  if (which === 'bg') d.customBg = hex; if (which === 'card') d.customCard = hex;
  saveManarahDesign(d); applyManarahDesign(d);
};
window.updateCustomDesignField = function(key, val) {
  const d = getManarahDesign(); d[key] = val;
  saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI(); showThemeToast('تحديث الشكل');
};
window.randomizeManarahDesign = function() {
  const rp = MANARAH_THEME_PRESETS[Math.floor(Math.random() * MANARAH_THEME_PRESETS.length)];
  const rf = MANARAH_FONT_OPTIONS[Math.floor(Math.random() * MANARAH_FONT_OPTIONS.length)];
  const corners = ['sharp','soft','balanced','round','ultra_round','leaf','leaf_rev','arch','petal','ribbon'];
  const cards = ['soft','bordered','islamic_arch','glass','elevated','neon_glow','neumorphic','accent_side','accent_top','flat'];
  const btns = ['default','pill','square','leaf_btn','outline_3d'];
  const heroes = ['classic','curved','arch','floating','wave_slant','compact_bar'];
  const pats = ['dots','stars','arabesque','grid','checker','rings','waves','none'];
  const navs = ['classic','floating','pill','dock_glass'];
  const roll = Math.random();
  let wpType = 'none', wpUrl = '', wpLiveId = '';
  if (roll < 0.4) { wpType = 'live'; wpLiveId = MANARAH_LIVE_WALLPAPERS[Math.floor(Math.random() * MANARAH_LIVE_WALLPAPERS.length)].id; }
  else if (roll < 0.8) { wpType = 'world'; wpUrl = MANARAH_WORLD_WALLPAPERS[Math.floor(Math.random() * MANARAH_WORLD_WALLPAPERS.length)].url; }
  const d = { preset: rp.id, customPrimary: '', customGold: '', customBg: '', customCard: '', font: rf.id, scale: 1, cornerShape: corners[Math.floor(Math.random()*corners.length)], cardStyle: wpType !== 'none' ? 'glass' : cards[Math.floor(Math.random()*cards.length)], btnShape: btns[Math.floor(Math.random()*btns.length)], heroShape: heroes[Math.floor(Math.random()*heroes.length)], patternStyle: pats[Math.floor(Math.random()*pats.length)], navStyle: navs[Math.floor(Math.random()*navs.length)], compact: false, wpType, wpUrl, wpLiveId, wpDim: 0.30, wpBlur: 0, cardAlpha: 0.85 };
  saveManarahDesign(d); applyManarahDesign(d); renderThemeStudioUI(); showThemeToast(rp.name);
};
window.resetManarahDesign = async function() {
  localStorage.removeItem('manarah_custom_design'); localStorage.setItem('manarah_theme', 'light');
  await saveUserWallpaperIdb(''); stopLiveWallpaper();
  const def = getManarahDesign(); def.preset = 'royal';
  saveManarahDesign(def); applyManarahDesign(def); renderThemeStudioUI(); showThemeToast('التصميم الافتراضي');
};
window.toggleTheme = function() {
  const d = getManarahDesign(); d.preset = document.body.classList.contains('dark') ? 'royal' : 'night_navy';
  d.customBg = ''; d.customCard = ''; saveManarahDesign(d); applyManarahDesign(d);
};

applyManarahDesign();
loadUserWallpaperIdb().then(dataUrl => {
  if (dataUrl) { cachedUserWallpaperDataUrl = dataUrl; const d = getManarahDesign(); if (d.wpType === 'user') applyManarahDesign(d); }
});

/* =================== V9.1.3 MENU & LIST LAYOUT DISPLAY SYSTEM + QURAN HUB + DRAWER =================== */
const MANARAH_MAIN_MENU_ITEMS = [
  { id: 'mizan', ico: '⚖️', title: 'ميزان يومك (حاسب نفسك)', sub: 'الصلوات، النوافل، تحدي اليوم، وخلوة النوم', badge: 'جديد', action: () => switchTab('mizan') },
  { id: 'quran', ico: '📖', title: 'المصحف الشريف والختمة', sub: '25 طبعة عالمية وتجويد ملوّن و10 قراء', badge: 'مُحدّث', action: () => switchTab('quran') },
  { id: 'voice_tasmee', ico: '🎤', title: 'المُسمِّع الصوتي الذكي', sub: 'اقرأ من حفظك ويكشف أخطاءك فوراً', badge: 'جديد', action: () => openVoiceTasmeeModal() },
  { id: 'hifz', ico: '🧠', title: 'رحلة الحفظ المرن', sub: 'جدول حفظ ومراجعة متباعدة وتسميع', badge: '', action: () => jumpToHifzTracker() },
  { id: 'voice_rem', ico: '🗣️', title: 'التذكير الصوتي الناطق', sub: 'صلِّ على محمد وأذكار ناطقة باختيارك', badge: 'جديد', action: () => jumpToTool('voiceReminderToolCard') },
  { id: 'courses', ico: '🎓', title: 'أكاديمية الدورات (1,401+)', sub: '42 أكاديمية • 61+ شيخ • تحميل أوفلاين', badge: 'جديد', action: () => switchTab('courses') },
  { id: 'podcasts', ico: '🎙️', title: 'البودكاستات (مع مين؟)', sub: 'وعي، فاهم، إيه المشكلة، بدون ورق، فنجان', badge: 'جديد', action: () => openPodcastsHubDirectly() },
  { id: 'books', ico: '📚', title: 'مكتبة الكتب PDF', sub: '266 كتاباً + 8 مكتبات بدقة 4K', badge: '4K', action: () => switchTab('books') },
  { id: 'ai', ico: '🔎', title: 'الباحث الشرعي', sub: 'بحث شامل في الفتاوى والآيات والكتب', badge: '', action: () => switchTab('ai') },
  { id: 'azkar', ico: '📿', title: 'الأذكار وحصن المسلم', sub: 'أذكار الصباح والمساء والأسماء الحسنى', badge: '', action: () => switchTab('azkar') },
  { id: 'hadith', ico: '📜', title: 'موسوعة الحديث', sub: '+35,000 حديث مع التخريج والشرح', badge: '', action: () => switchTab('hadith') },
  { id: 'sites', ico: '⚖️', title: 'الموسوعة الفقهية', sub: 'مسائل وفتاوى موثّقة أوفلاين', badge: '', action: () => switchTab('sites') },
  { id: 'stories', ico: '🛡️', title: 'السير والأنبياء', sub: 'الأنبياء الـ 25 وأمهات كتب السيرة', badge: '', action: () => switchTab('stories') },
  { id: 'tasbih', ico: '🔢', title: 'المسبحة الذكية', sub: 'عداد يومي وأعلى رقم ووردك الخاص', badge: 'جديد', action: () => jumpToTool('tasbihToolCard') },
  { id: 'qibla', ico: '🧭', title: 'بوصلة القبلة', sub: 'اتجاه القبلة الحي وأقرب مسجد', badge: '', action: () => jumpToTool('compassToolCard') },
  { id: 'install_ios_pc', ico: '📲', title: 'تثبيت على آيفون والكمبيوتر', sub: 'نسخة iOS والكمبيوتر أوفلاين مجاناً', badge: 'جديد', action: () => openInstallAppModal() },
  { id: 'radio', ico: '📻', title: 'إذاعات القرآن', sub: 'بث مباشر متواصل لأشهر القراء', badge: '', action: () => jumpToTool('radioToolCard') },
  { id: 'more', ico: '🧰', title: 'أدوات وفقه', sub: 'المواقيت والأذان والزكاة والمسابقة', badge: '', action: () => switchTab('more') },
  { id: 'saved', ico: '🔖', title: 'المحفوظات', sub: 'الآيات والأحاديث والكتب المحفوظة', badge: '', action: () => switchTab('saved') }
];

function getManarahLayoutPrefs() {
  const def = { menuMode: 'classic', listMode: 'auto', hideStats: false, showQuranHub: true };
  try {
    const saved = JSON.parse(localStorage.getItem('manarah_layout_prefs') || 'null');
    return saved ? { ...def, ...saved } : def;
  } catch (e) { return def; }
}

function saveManarahLayoutPrefs(p) {
  try { localStorage.setItem('manarah_layout_prefs', JSON.stringify(p)); } catch (e) {}
}

function showLayoutToast(msg) {
  const el = document.getElementById('layoutApplyToast');
  if (!el) return;
  el.textContent = '✅ تم تغيير العرض: ' + msg;
  el.style.display = 'block';
  clearTimeout(window.__layoutToastTimer);
  window.__layoutToastTimer = setTimeout(() => { el.style.display = 'none'; }, 2200);
}

function renderDynamicMenusAndDrawer() {
  const homeGrid = document.getElementById('homeDynamicMenuGrid');
  if (homeGrid) {
    homeGrid.innerHTML = MANARAH_MAIN_MENU_ITEMS.map((item, i) => `
      <button type="button" class="hub-tile" onclick="runManarahMenuItem(${i})">
        ${item.badge ? `<span class="hub-badge">${item.badge}</span>` : ''}
        <span class="hub-ico">${item.ico}</span>
        <div class="hub-text">
          <span class="hub-title">${item.title}</span>
          <span class="hub-sub">${item.sub}</span>
        </div>
      </button>
    `).join('');
  }

  const drawerList = document.getElementById('manarahDrawerList');
  if (drawerList) {
    const homeRow = `<button type="button" class="drawer-item" onclick="closeManarahDrawer();switchTab('home')"><span style="font-size:1.3rem;">🏠</span><div><div>الرئيسية</div><div class="meta" style="font-size:0.72rem;">المواقيت والورد اليومي</div></div></button>`;
    drawerList.innerHTML = homeRow + MANARAH_MAIN_MENU_ITEMS.map((item, i) => `
      <button type="button" class="drawer-item" onclick="closeManarahDrawer();runManarahMenuItem(${i})">
        <span style="font-size:1.3rem;">${item.ico}</span>
        <div style="flex:1;">
          <div>${item.title}</div>
          <div class="meta" style="font-size:0.72rem;">${item.sub}</div>
        </div>
        ${item.badge ? `<span class="badge">${item.badge}</span>` : ''}
      </button>
    `).join('');
  }
}

window.runManarahMenuItem = function(idx) {
  const item = MANARAH_MAIN_MENU_ITEMS[idx];
  if (item && typeof item.action === 'function') item.action();
};

window.openManarahDrawer = function() {
  renderDynamicMenusAndDrawer();
  const el = document.getElementById('manarahDrawerBackdrop');
  if (el) el.classList.add('open');
};

window.closeManarahDrawer = function() {
  const el = document.getElementById('manarahDrawerBackdrop');
  if (el) el.classList.remove('open');
};

window.applyManarahLayoutPrefs = function(prefs) {
  const p = prefs || getManarahLayoutPrefs();
  document.body.classList.remove('menumode-classic', 'menumode-tiles2', 'menumode-tiles3', 'menumode-list_rows', 'menumode-drawer');
  document.body.classList.add('menumode-' + (p.menuMode || 'classic'));

  document.body.classList.remove('listmode-auto', 'listmode-grid2', 'listmode-grid3', 'listmode-list', 'listmode-compact', 'listmode-magazine');
  document.body.classList.add('listmode-' + (p.listMode || 'auto'));

  document.body.classList.toggle('hide-stats-bar', !!p.hideStats);

  const qHub = document.getElementById('quranHubCard');
  if (qHub) qHub.style.display = p.showQuranHub === false ? 'none' : 'block';

  renderDynamicMenusAndDrawer();
};

window.renderLayoutStudioUI = function() {
  const p = getManarahLayoutPrefs();
  document.querySelectorAll('#menuLayoutCards .layout-opt-card').forEach(b => {
    b.classList.toggle('active', b.dataset.menu === (p.menuMode || 'classic'));
  });
  document.querySelectorAll('#listLayoutCards .layout-opt-card').forEach(b => {
    b.classList.toggle('active', b.dataset.list === (p.listMode || 'auto'));
  });
  const hideChk = document.getElementById('layHideStatsChk');
  if (hideChk) hideChk.checked = !!p.hideStats;
  const qHubChk = document.getElementById('layShowQuranHubChk');
  if (qHubChk) qHubChk.checked = p.showQuranHub !== false;

  const isMushaf = localStorage.getItem('manarah_quran_mushaf') !== '0';
  const isTaj = localStorage.getItem('manarah_quran_tajweed') !== '0';
  document.querySelectorAll('#layoutQuranModeChips .chip[data-qview]').forEach(c => {
    c.classList.toggle('active', (c.dataset.qview === 'mushaf') === isMushaf);
  });
  const tChip = document.getElementById('layoutTajweedChip');
  if (tChip) {
    tChip.classList.toggle('active', isTaj);
    tChip.textContent = isTaj ? '🎨 تجويد ملوّن ✓' : '🎨 تجويد ملوّن';
  }
};

window.openLayoutStudio = function() {
  renderLayoutStudioUI();
  openModal('layoutStudioModal');
};

window.setManarahLayoutPref = function(key, val) {
  const p = getManarahLayoutPrefs();
  p[key] = val;
  saveManarahLayoutPrefs(p);
  applyManarahLayoutPrefs(p);
  renderLayoutStudioUI();
  const labels = {
    classic: 'النظام التقليدي', tiles2: 'مربعات كبيرة 2×2', tiles3: 'أيقونات 3×3',
    list_rows: 'قائمة صفوف أفقية', drawer: 'القائمة الجانبية ☰',
    auto: 'تلقائي متجاوب', grid2: 'شبكة عمودين 2×2', grid3: 'شبكة 3 أعمدة',
    list: 'قائمة أفقية', compact: 'قائمة مضغوطة', magazine: 'بطاقات كبيرة'
  };
  showLayoutToast(labels[val] || 'تم التحديث');
};

window.setQuranViewFromLayout = function(mode) {
  const wantMushaf = (mode === 'mushaf');
  localStorage.setItem('manarah_quran_mushaf', wantMushaf ? '1' : '0');
  if (typeof quranMushafMode !== 'undefined') quranMushafMode = wantMushaf;
  if (typeof updateQuranModeButtonsUI === 'function') updateQuranModeButtonsUI();
  if (typeof renderCurrentSurahAyahs === 'function') renderCurrentSurahAyahs();
  renderLayoutStudioUI();
  showLayoutToast(wantMushaf ? 'وضع المصحف المتصل' : 'وضع آية بآية');
};

window.toggleQuranTajweedFromLayout = function() {
  if (typeof window.toggleQuranTajweed === 'function') {
    window.toggleQuranTajweed();
  } else {
    const cur = localStorage.getItem('manarah_quran_tajweed') !== '0';
    localStorage.setItem('manarah_quran_tajweed', cur ? '0' : '1');
  }
  renderLayoutStudioUI();
  showLayoutToast('تحديث ألوان التجويد');
};

window.resetManarahLayoutPrefs = function() {
  localStorage.removeItem('manarah_layout_prefs');
  applyManarahLayoutPrefs();
  renderLayoutStudioUI();
  showLayoutToast('استعادة العرض الافتراضي');
};

/* ---- Quran Quick Hub Actions & Khatm Al-Quran Dua ---- */
window.quranHubAction = function(act) {
  if (act === 'read') {
    if (typeof window.resumeLastQuranRead === 'function') window.resumeLastQuranRead();
    else openSurah(1, 'الفاتحة');
    return;
  }
  if (act === 'listen') {
    const last = JSON.parse(localStorage.getItem('manarah_last_quran') || 'null');
    openSurah((last && last.surahNum) || 1, (last && last.surahName) || 'الفاتحة');
    setTimeout(() => {
      const au = document.getElementById('quranAudio');
      if (au) { au.scrollIntoView({ behavior: 'smooth', block: 'center' }); au.play().catch(() => {}); }
    }, 450);
    return;
  }
  if (act === 'tajweed') {
    localStorage.setItem('manarah_quran_tajweed', '1');
    if (typeof quranTajweedOn !== 'undefined') quranTajweedOn = true;
    const last = JSON.parse(localStorage.getItem('manarah_last_quran') || 'null');
    openSurah((last && last.surahNum) || 1, (last && last.surahName) || 'الفاتحة');
    return;
  }
  if (act === 'search') {
    const inp = document.getElementById('surahSearch');
    if (inp) { inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); inp.focus(); }
    return;
  }
  if (act === 'tafsir') {
    const last = JSON.parse(localStorage.getItem('manarah_last_quran') || 'null');
    openSurah((last && last.surahNum) || 1, (last && last.surahName) || 'الفاتحة');
    setTimeout(() => {
      const el = document.getElementById('tafsirSelect');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 350);
    return;
  }
  if (act === 'hifz') {
    const hc = document.getElementById('quranHifzCard');
    if (hc) hc.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (act === 'khatmah') {
    const det = document.querySelector('#tab-quran details.acc-box');
    if (det) { det.open = true; det.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    return;
  }
};

window.openKhatmQuranDua = function() {
  const duaText = `اللَّهُمَّ ارْحَمْنِي بِالقُرْآنِ، وَاجْعَلْهُ لِي إِمَاماً وَنُوراً وَهُدًى وَرَحْمَةً.

اللَّهُمَّ ذَكِّرْنِي مِنْهُ مَا نَسِيتُ، وَعَلِّمْنِي مِنْهُ مَا جَهِلْتُ، وَارْزُقْنِي تِلَاوَتَهُ آنَاءَ اللَّيْلِ وَأَطْرَافَ النَّهَارِ، وَاجْعَلْهُ لِي حُجَّةً يَا رَبَّ العَالَمِينَ.

اللَّهُمَّ أَصْلِحْ لِي دِينِي الَّذِي هُوَ عِصْمَةُ أَمْرِي، وَأَصْلِحْ لِي دُنْيَايَ الَّتِي فِيهَا مَعَاشِي، وَأَصْلِحْ لِي آخِرَتِي الَّتِي فِيهَا مَعَادِي، وَاجْعَلِ الحَيَاةَ زِيَادَةً لِي فِي كُلِّ خَيْرٍ، وَاجْعَلِ المَوْتَ رَاحَةً لِي مِنْ كُلِّ شَرٍّ.

اللَّهُمَّ اجْعَلْ خَيْرَ عُمْرِي آخِرَهُ، وَخَيْرَ عَمَلِي خَوَاتِيمَهُ، وَخَيْرَ أَيَّامِي يَوْمَ أَلْقَاكَ فِيهِ.

اللَّهُمَّ إِنِّي أَسْأَلُكَ عِيشَةً هَنِيَّةً، وَمِيتَةً سَوِيَّةً، وَمَرَدًّا غَيْرَ مُخْزٍ وَلَا فَاضِحٍ.

اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ المَسْأَلَةِ، وَخَيْرَ الدُّعَاءِ، وَخَيْرَ النَّجَاحِ، وَخَيْرَ العِلْمِ، وَخَيْرَ العَمَلِ، وَخَيْرَ الثَّوَابِ، وَخَيْرَ الحَيَاةِ، وَخَيْرَ المَمَاتِ، وَثَبِّتْنِي وَثَقِّلْ مَوَازِينِي، وَحَقِّقْ إِيمَانِي، وَارْفَعْ دَرَجَتِي، وَتَقَبَّلْ صَلَاتِي، وَاغْفِرْ خَطِيئَاتِي، وَأَسْأَلُكَ العُلَا مِنَ الجَنَّةِ.

اللَّهُمَّ أَحْسِنْ عَاقِبَتَنَا فِي الأُمُورِ كُلِّهَا، وَأَجِرْنَا مِنْ خِزْيِ الدُّنْيَا وَعَذَابِ الآخِرَةِ.

رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ، وَصَلَّى اللَّهُ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ.`;

  document.getElementById('modalTitle').textContent = '🤲 دعاء ختم القرآن الكريم';
  document.getElementById('modalToolbar').style.display = 'flex';
  const body = document.getElementById('modalBody');
  body.innerHTML = duaText.split(/\n\n+/).map(p => `<p class="story-para" style="font-size:${readerFontSize + 2}px;line-height:2.2;">${p}</p>`).join('') +
    `<div class="card-actions" style="margin-top:14px;">
      <button type="button" class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(duaText)}')">📋 نسخ الدعاء</button>
      <button type="button" class="btn btn-sm btn-gold" onclick="saveItem('دعاء', 'دعاء ختم القرآن الكريم', '${escapeJs(duaText)}')">🔖 حفظ في المحفوظات</button>
    </div>`;
  document.getElementById('modalSaveBtn').onclick = () => saveItem('دعاء', 'دعاء ختم القرآن الكريم', duaText);
  openModal('readerModal');
  body.scrollTop = 0;
};

applyManarahLayoutPrefs();

/* =================== V9.1.5 FLEXIBLE QURAN HIFZ TRACKER + AYAH AUDIO REPEATER + AUDIO AZKAR + SMART VOICE REMINDER =================== */
const SURAH_AYAH_COUNTS = [
  7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,
  112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,
  54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,
  14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,
  29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,
  11,8,3,9,5,4,7,3,6,3,5,4,5,6
];
const WEEKDAYS_AR = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const HIFZ_REV_INTERVALS = [1, 3, 7, 14, 30];

function getTodayDateKeyStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addDaysToKey(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

window.jumpToHifzTracker = function() {
  window.__keepQuranSubOnSwitch = true;
  switchTab('quran');
  openQuranSubScreen('hifz', '🧠 متابع الحفظ المرن');
};

// ---------------- 1. DUAL-TRACK FLEXIBLE QURAN MEMORIZATION & INDEPENDENT PAST REVISION ENGINE (v9.2.8) ----------------
const SURAH_START_PAGES = [
  1,2,50,77,106,128,151,177,187,208,221,235,249,255,262,267,282,293,305,312,
  322,332,342,350,359,367,377,385,396,404,411,415,418,428,434,440,446,453,458,467,
  477,483,489,496,499,502,507,511,515,518,520,523,526,528,531,534,537,542,545,549,
  551,553,554,556,558,560,562,564,566,568,570,572,574,575,577,578,580,582,583,585,
  586,587,587,589,590,591,591,592,593,594,595,595,596,596,597,597,598,598,599,599,
  600,600,601,601,601,602,602,602,603,603,603,604,604,604
];
const JUZ_START_PAGES = [
  1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,
  302,322,342,362,382,402,422,442,462,482,502,522,542,562,582
];

function getSurahIdxByPage(p) {
  let idx = 0;
  for (let i = 0; i < SURAH_START_PAGES.length; i++) {
    if (SURAH_START_PAGES[i] <= p) idx = i;
    else break;
  }
  return idx;
}
function getSurahNameByPage(p) { return SURAHS[getSurahIdxByPage(p)] || 'الفاتحة'; }
function getJuzByPage(p) {
  let j = 1;
  for (let i = 0; i < JUZ_START_PAGES.length; i++) {
    if (JUZ_START_PAGES[i] <= p) j = i + 1;
    else break;
  }
  return j;
}
function pageToApproxRub(p) {
  return Math.max(1, Math.min(240, Math.round(((Math.max(1, Math.min(604, p)) - 1) / 603) * 239) + 1));
}
function rubToApproxPage(r) {
  return Math.max(1, Math.min(604, Math.round(((Math.max(1, Math.min(240, r)) - 1) / 239) * 603) + 1));
}
function getSurahStartRub(sNum) {
  const p = SURAH_START_PAGES[Math.max(0, Math.min(113, (Number(sNum) || 1) - 1))] || 1;
  return pageToApproxRub(p);
}

function getHifzState() {
  const def = {
    // Track 1: New Memorization (الحفظ الجديد)
    unit: 'pages',       // 'pages' | 'rub' | 'lines' | 'ayahs'
    dir: 'fatiha_to_nas',// 'fatiha_to_nas' (forward) | 'nas_to_fatiha' (backward)
    customSurah: 1,
    dailyAyahs: 5,
    dailyPages: 1,
    dailyRubs: 1,
    dailyLines: 5,
    pageCursor: 1,
    pageLineOffset: 0,
    rubCursor: 1,
    rubHalfDone: false,
    memorizedPages: [],
    memorizedRubs: [],
    totalLinesDone: 0,
    weekdays: [0, 1, 2, 3, 4, 6],
    remindTime: '06:30',
    memorized: {},
    revisions: [],
    logs: [],
    todayAdjustedTarget: null,
    todayPostponed: '',

    // Track 2: Independent Past Revision (المراجعة الماضي)
    pastRev: {
      unit: 'rub',        // 'rub' | 'pages' | 'juz' | 'surahs'
      dir: 'bottom_up',   // 'bottom_up' (من الناس لأعلى) | 'top_down' (من البقرة لأسفل)
      startSurah: 114,    // 1..114
      endSurah: 0,        // 0 = كامل المصحف، أو رقم سورة للوقوف وإعادة الدورة عندها
      rubCursor: 240,     // 1..240
      pageCursor: 604,    // 1..604
      juzCursor: 30,      // 1..30
      surahCursor: 114,   // 1..114
      dailyRubs: 4,       // مثال: 4 أرباع = حزب يومياً
      dailyPages: 4,
      dailyJuz: 1,
      dailySurahs: 1,
      cycleCount: 1,
      totalDoneUnits: 0,
      todayAdjusted: null,
      todayPostponed: '',
      lastDoneDate: ''
    }
  };
  try {
    const saved = JSON.parse(localStorage.getItem('manarah_hifz_state_v1') || 'null');
    if (!saved) return def;
    const merged = { ...def, ...saved };
    merged.pastRev = { ...def.pastRev, ...(saved.pastRev || {}) };
    if (merged.dir === 'custom_surah') merged.dir = 'fatiha_to_nas';
    return merged;
  } catch (e) { return def; }
}
function saveHifzState(st) {
  try { localStorage.setItem('manarah_hifz_state_v1', JSON.stringify(st)); } catch (e) {}
}

function getHifzOrderList(st) {
  const start = Math.max(1, Math.min(114, Number(st.customSurah) || (st.dir === 'nas_to_fatiha' ? 114 : 1)));
  const arr = [];
  if (st.dir === 'nas_to_fatiha') {
    for (let i = start; i >= 1; i--) arr.push(i);
    for (let i = 114; i > start; i--) arr.push(i);
  } else {
    for (let i = start; i <= 114; i++) arr.push(i);
    for (let i = 1; i < start; i++) arr.push(i);
  }
  return arr;
}

function getTodayEffectiveAmount(st) {
  const todayKey = getTodayDateKeyStr();
  if (st.todayAdjustedTarget && st.todayAdjustedTarget.date === todayKey && st.todayAdjustedTarget.unit === st.unit) {
    return Number(st.todayAdjustedTarget.amount);
  }
  if (st.unit === 'pages') return Number(st.dailyPages) || 1;
  if (st.unit === 'rub') return Number(st.dailyRubs) || 1;
  if (st.unit === 'lines') return Number(st.dailyLines) || 5;
  return Number(st.dailyAyahs) || 5;
}

function computeNextHifzTask(st) {
  const unit = st.unit || 'pages';
  const amt = getTodayEffectiveAmount(st);
  const reverse = st.dir === 'nas_to_fatiha';

  if (unit === 'pages') {
    const doneSet = new Set(st.memorizedPages || []);
    if (doneSet.size >= 604) return null;
    let p = Math.max(1, Math.min(604, Number(st.pageCursor) || (reverse ? 604 : 1)));
    let guard = 0;
    while (doneSet.has(p) && guard < 604) {
      p = reverse ? (p > 1 ? p - 1 : 604) : (p < 604 ? p + 1 : 1);
      guard++;
    }
    const lineOff = Number(st.pageLineOffset) || 0;
    if (amt === 0.5) {
      const fromL = lineOff < 8 ? 1 : 8;
      const toL = lineOff < 8 ? 7 : 15;
      return {
        unit: 'pages', amount: 0.5, page: p, endPage: p, fromLine: fromL, toLine: toL,
        title: `نصف وجه جديد — صفحة ${p} (سورة ${getSurahNameByPage(p)}) • الأسطر ${fromL} ← ${toL}`,
        shortLabel: `صفحة ${p} (أسطر ${fromL}–${toL})`
      };
    }
    const whole = Math.max(1, Math.round(amt));
    const pagesList = [];
    let cur = p;
    for (let i = 0; i < whole; i++) {
      pagesList.push(cur);
      cur = reverse ? Math.max(1, cur - 1) : Math.min(604, cur + 1);
      if (pagesList.includes(cur)) break;
    }
    const pFirst = pagesList[0], pLast = pagesList[pagesList.length - 1];
    const lbl = pagesList.length === 1
      ? `وجه جديد — صفحة ${pFirst} (سورة ${getSurahNameByPage(pFirst)} • جزء ${getJuzByPage(pFirst)})`
      : `${pagesList.length} أوجه جديدة — صفحات ${pFirst} إلى ${pLast} (سورة ${getSurahNameByPage(pFirst)})`;
    return {
      unit: 'pages', amount: whole, page: pFirst, endPage: pLast, pagesList,
      title: lbl,
      shortLabel: pagesList.length === 1 ? `صفحة ${pFirst}` : `صفحات ${pFirst}–${pLast}`
    };
  }

  if (unit === 'lines') {
    const doneSet = new Set(st.memorizedPages || []);
    if (doneSet.size >= 604) return null;
    let p = Math.max(1, Math.min(604, Number(st.pageCursor) || (reverse ? 604 : 1)));
    let guard = 0;
    while (doneSet.has(p) && guard < 604) {
      p = reverse ? (p > 1 ? p - 1 : 604) : (p < 604 ? p + 1 : 1);
      guard++;
    }
    const linesAmt = Math.max(1, Math.min(15, Math.round(amt)));
    const startLine = (Number(st.pageLineOffset) || 0) + 1;
    const endLine = Math.min(15, startLine + linesAmt - 1);
    return {
      unit: 'lines', amount: linesAmt, page: p, fromLine: startLine, toLine: endLine,
      title: `${endLine - startLine + 1} أسطر جديدة — صفحة ${p} (سورة ${getSurahNameByPage(p)}) • سطر ${startLine} ← ${endLine}`,
      shortLabel: `صفحة ${p} (سطر ${startLine}–${endLine})`
    };
  }

  if (unit === 'rub') {
    const doneSet = new Set(st.memorizedRubs || []);
    if (doneSet.size >= 240) return null;
    let r = Math.max(1, Math.min(240, Number(st.rubCursor) || (reverse ? 240 : 1)));
    let guard = 0;
    while (doneSet.has(r) && guard < 240) {
      r = reverse ? (r > 1 ? r - 1 : 240) : (r < 240 ? r + 1 : 1);
      guard++;
    }
    const approxPage = rubToApproxPage(r);
    const juzNum = Math.ceil(r / 8);
    const hizbNum = Math.ceil(r / 4);
    const rubInHizb = ((r - 1) % 4) + 1;
    if (amt === 0.5) {
      const partTxt = st.rubHalfDone ? 'النصف الثاني' : 'النصف الأول';
      return {
        unit: 'rub', amount: 0.5, rub: r, page: approxPage,
        title: `${partTxt} من الربع ${r} (سورة ${getSurahNameByPage(approxPage)} • جزء ${juzNum})`,
        shortLabel: `الربع ${r} (${partTxt})`
      };
    }
    const whole = Math.max(1, Math.round(amt));
    const rubList = [];
    let cur = r;
    for (let i = 0; i < whole; i++) {
      rubList.push(cur);
      cur = reverse ? Math.max(1, cur - 1) : Math.min(240, cur + 1);
      if (rubList.includes(cur)) break;
    }
    const lbl = rubList.length === 1
      ? `ربع جديد — الربع ${r} (سورة ${getSurahNameByPage(approxPage)} • جزء ${juzNum} • حزب ${hizbNum} • ربع ${rubInHizb})`
      : `${rubList.length} أرباع جديدة — من الربع ${rubList[0]} إلى ${rubList[rubList.length - 1]} (جزء ${juzNum})`;
    return {
      unit: 'rub', amount: whole, rub: r, rubList, page: approxPage,
      title: lbl,
      shortLabel: rubList.length === 1 ? `الربع ${r} (جزء ${juzNum})` : `أرباع ${rubList[0]}–${rubList[rubList.length - 1]}`
    };
  }

  const order = getHifzOrderList(st);
  const ayahAmt = Math.max(1, Math.round(amt));
  for (const sNum of order) {
    const total = SURAH_AYAH_COUNTS[sNum - 1] || 7;
    const done = Number(st.memorized[sNum] || 0);
    if (done < total) {
      const from = done + 1;
      const to = Math.min(total, done + ayahAmt);
      return {
        unit: 'ayahs', amount: ayahAmt, surahNum: sNum, surahName: SURAHS[sNum - 1],
        from, to, total, count: to - from + 1, page: SURAH_START_PAGES[sNum - 1] || 1,
        title: `سورة ${SURAHS[sNum - 1]} • آية ${from} ← ${to} (${to - from + 1} آيات)`,
        shortLabel: `سورة ${SURAHS[sNum - 1]} (${from}–${to})`
      };
    }
  }
  return null;
}

// ---------------- INDEPENDENT TRACK 2: PAST REVISION (المراجعة الماضي) ----------------
function getPastRevEffectiveAmount(pr) {
  const todayKey = getTodayDateKeyStr();
  if (pr.todayAdjusted && pr.todayAdjusted.date === todayKey && pr.todayAdjusted.unit === pr.unit) {
    return Number(pr.todayAdjusted.amount);
  }
  if (pr.unit === 'pages') return Number(pr.dailyPages) || 4;
  if (pr.unit === 'juz') return Number(pr.dailyJuz) || 1;
  if (pr.unit === 'surahs') return Number(pr.dailySurahs) || 1;
  return Number(pr.dailyRubs) || 4;
}

function getPastRevRangeBounds(pr) {
  const isUp = pr.dir === 'bottom_up';
  const startS = Math.max(1, Math.min(114, Number(pr.startSurah) || (isUp ? 114 : 1)));
  const endS = Number(pr.endSurah) || 0;
  if (pr.unit === 'rub') {
    const startVal = isUp ? (startS === 114 ? 240 : getSurahStartRub(startS)) : getSurahStartRub(startS);
    const stopVal = endS ? getSurahStartRub(endS) : (isUp ? 1 : 240);
    return { min: 1, max: 240, startVal, stopVal };
  }
  if (pr.unit === 'pages') {
    const startVal = isUp ? (startS === 114 ? 604 : SURAH_START_PAGES[startS - 1]) : SURAH_START_PAGES[startS - 1];
    const stopVal = endS ? SURAH_START_PAGES[endS - 1] : (isUp ? 1 : 604);
    return { min: 1, max: 604, startVal, stopVal };
  }
  if (pr.unit === 'juz') {
    const startVal = getJuzByPage(SURAH_START_PAGES[startS - 1] || 1);
    const stopVal = endS ? getJuzByPage(SURAH_START_PAGES[endS - 1] || 1) : (isUp ? 1 : 30);
    return { min: 1, max: 30, startVal, stopVal };
  }
  return { min: 1, max: 114, startVal: startS, stopVal: endS || (isUp ? 1 : 114) };
}

function computeTodayPastRevTask(st) {
  const pr = st.pastRev;
  const unit = pr.unit || 'rub';
  const amt = Math.max(0.5, getPastRevEffectiveAmount(pr));
  const isUp = pr.dir === 'bottom_up';
  const bounds = getPastRevRangeBounds(pr);

  if (unit === 'rub') {
    const cur = Math.max(1, Math.min(240, Number(pr.rubCursor) || bounds.startVal));
    const count = Math.max(1, Math.round(amt));
    const list = [];
    let c = cur;
    for (let i = 0; i < count; i++) {
      list.push(c);
      if (isUp && c <= bounds.stopVal) break;
      if (!isUp && c >= bounds.stopVal) break;
      c = isUp ? c - 1 : c + 1;
      if (c < 1 || c > 240) break;
    }
    const firstR = list[0], lastR = list[list.length - 1];
    const pFirst = rubToApproxPage(firstR), pLast = rubToApproxPage(lastR);
    const sFirst = getSurahNameByPage(pFirst), sLast = getSurahNameByPage(pLast);
    const jFirst = Math.ceil(firstR / 8);
    const title = list.length === 1
      ? `الربع ${firstR} (جزء ${jFirst} • سورة ${sFirst} • ص ${pFirst})`
      : `${list.length} أرباع (${firstR} ← ${lastR}) • من سورة ${sFirst} إلى ${sLast} (جزء ${jFirst})`;
    return {
      unit: 'rub', list, rub: firstR, endRub: lastR, page: pFirst, endPage: pLast,
      surahNum: getSurahIdxByPage(pFirst) + 1,
      title, shortLabel: list.length === 1 ? `الربع ${firstR}` : `${list.length} أرباع (${firstR}–${lastR})`
    };
  }

  if (unit === 'pages') {
    const cur = Math.max(1, Math.min(604, Number(pr.pageCursor) || bounds.startVal));
    const count = Math.max(1, Math.round(amt));
    const list = [];
    let c = cur;
    for (let i = 0; i < count; i++) {
      list.push(c);
      if (isUp && c <= bounds.stopVal) break;
      if (!isUp && c >= bounds.stopVal) break;
      c = isUp ? c - 1 : c + 1;
      if (c < 1 || c > 604) break;
    }
    const pFirst = list[0], pLast = list[list.length - 1];
    const title = list.length === 1
      ? `وجه واحد — صفحة ${pFirst} (سورة ${getSurahNameByPage(pFirst)} • جزء ${getJuzByPage(pFirst)})`
      : `${list.length} أوجه — صفحات ${pFirst} ← ${pLast} (${getSurahNameByPage(pFirst)} ← ${getSurahNameByPage(pLast)})`;
    return {
      unit: 'pages', list, page: pFirst, endPage: pLast,
      surahNum: getSurahIdxByPage(pFirst) + 1,
      title, shortLabel: list.length === 1 ? `صفحة ${pFirst}` : `صفحات ${pFirst}–${pLast}`
    };
  }

  if (unit === 'juz') {
    const cur = Math.max(1, Math.min(30, Number(pr.juzCursor) || bounds.startVal));
    const count = Math.max(1, Math.round(amt));
    const list = [];
    let c = cur;
    for (let i = 0; i < count; i++) {
      list.push(c);
      if (isUp && c <= bounds.stopVal) break;
      if (!isUp && c >= bounds.stopVal) break;
      c = isUp ? c - 1 : c + 1;
      if (c < 1 || c > 30) break;
    }
    const jFirst = list[0], jLast = list[list.length - 1];
    const pFirst = JUZ_START_PAGES[jFirst - 1] || 1;
    const title = list.length === 1
      ? `الجزء ${jFirst} كاملاً (يبدأ من صفحة ${pFirst} — سورة ${getSurahNameByPage(pFirst)})`
      : `${list.length} أجزاء — من الجزء ${jFirst} إلى الجزء ${jLast}`;
    return {
      unit: 'juz', list, juz: jFirst, page: pFirst,
      surahNum: getSurahIdxByPage(pFirst) + 1,
      title, shortLabel: list.length === 1 ? `الجزء ${jFirst}` : `أجزاء ${jFirst}–${jLast}`
    };
  }

  // Surahs
  const cur = Math.max(1, Math.min(114, Number(pr.surahCursor) || bounds.startVal));
  const count = Math.max(1, Math.round(amt));
  const list = [];
  let c = cur;
  for (let i = 0; i < count; i++) {
    list.push(c);
    if (isUp && c <= bounds.stopVal) break;
    if (!isUp && c >= bounds.stopVal) break;
    c = isUp ? c - 1 : c + 1;
    if (c < 1 || c > 114) break;
  }
  const sFirst = list[0], sLast = list[list.length - 1];
  const pFirst = SURAH_START_PAGES[sFirst - 1] || 1;
  const title = list.length === 1
    ? `سورة ${SURAHS[sFirst - 1]} كاملة (ص ${pFirst})`
    : `${list.length} سور — من سورة ${SURAHS[sFirst - 1]} إلى سورة ${SURAHS[sLast - 1]}`;
  return {
    unit: 'surahs', list, surahNum: sFirst, page: pFirst,
    title, shortLabel: list.length === 1 ? `سورة ${SURAHS[sFirst - 1]}` : `${list.length} سور`
  };
}

function computeHifzStreak(logs) {
  const set = new Set(logs || []);
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (set.has(k)) streak++;
    else if (i > 0) break;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

// ---- Track 1 UI Actions ----
window.switchHifzUnit = function(unit) {
  const st = getHifzState();
  st.unit = unit;
  st.todayAdjustedTarget = null;
  st.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.adjustTodayHifzAmount = function(delta) {
  const st = getHifzState();
  const todayKey = getTodayDateKeyStr();
  const cur = getTodayEffectiveAmount(st);
  let nextVal = cur;
  if (st.unit === 'pages' || st.unit === 'rub') nextVal = Math.max(0.5, Math.min(8, Math.round((cur + delta * 0.5) * 2) / 2));
  else if (st.unit === 'lines') nextVal = Math.max(1, Math.min(15, Math.round(cur + delta)));
  else nextVal = Math.max(1, Math.min(60, Math.round(cur + delta)));
  st.todayAdjustedTarget = { date: todayKey, unit: st.unit, amount: nextVal };
  st.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.setTodayHifzCustomNumber = function(val) {
  const num = parseFloat(val);
  if (isNaN(num) || num <= 0) return;
  const st = getHifzState();
  const clamped = st.unit === 'lines' ? Math.max(1, Math.min(15, Math.round(num)))
    : (st.unit === 'ayahs' ? Math.max(1, Math.min(100, Math.round(num))) : Math.max(0.5, Math.min(10, num)));
  st.todayAdjustedTarget = { date: getTodayDateKeyStr(), unit: st.unit, amount: clamped };
  st.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.onHifzStartSurahPicked = function() {
  const sSel = document.getElementById('hifzStartSurahSel');
  const inpP = document.getElementById('hifzStartPosInp');
  if (!sSel || !inpP) return;
  const sNum = Number(sSel.value) || 1;
  const st = getHifzState();
  if (st.unit === 'rub') inpP.value = String(getSurahStartRub(sNum));
  else inpP.value = String(SURAH_START_PAGES[sNum - 1] || 1);
};

window.onHifzDirChange = function() {
  const st = getHifzState();
  const wrapP = document.getElementById('hifzStartPosWrap');
  const lblP = document.getElementById('hifzStartPosLabel');
  const inpP = document.getElementById('hifzStartPosInp');
  if (!wrapP) return;
  if (st.unit === 'ayahs') {
    wrapP.style.display = 'none';
  } else {
    wrapP.style.display = 'block';
    if (st.unit === 'rub') {
      if (lblP) lblP.textContent = '📍 رقم الربع الحالي (1–240):';
      if (inpP) { inpP.max = '240'; inpP.value = String(st.rubCursor || getSurahStartRub(st.customSurah || 1)); }
    } else {
      if (lblP) lblP.textContent = '📍 رقم الصفحة الحالية بالمصحف (1–604):';
      if (inpP) { inpP.max = '604'; inpP.value = String(st.pageCursor || SURAH_START_PAGES[(st.customSurah || 1) - 1] || 1); }
    }
  }
};

window.toggleHifzWeekday = function(dayIdx) {
  const st = getHifzState();
  const set = new Set(st.weekdays || [0,1,2,3,4,6]);
  if (set.has(dayIdx)) { if (set.size > 1) set.delete(dayIdx); }
  else set.add(dayIdx);
  st.weekdays = Array.from(set).sort();
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.saveHifzPlanFromUI = function() {
  const st = getHifzState();
  const sSel = document.getElementById('hifzStartSurahSel');
  const dirSel = document.getElementById('hifzDirSel');
  const amtSel = document.getElementById('hifzDailyAmtSel');
  const startInp = document.getElementById('hifzStartPosInp');
  const rtInp = document.getElementById('hifzRemindTimeInp');

  const pickedSurah = sSel ? (Number(sSel.value) || 1) : st.customSurah;
  st.customSurah = pickedSurah;
  if (dirSel) st.dir = dirSel.value;

  if (amtSel) {
    const v = parseFloat(amtSel.value);
    if (st.unit === 'pages') st.dailyPages = v || 1;
    else if (st.unit === 'rub') st.dailyRubs = v || 1;
    else if (st.unit === 'lines') st.dailyLines = v || 5;
    else st.dailyAyahs = v || 5;
  }

  // Sync pageCursor & rubCursor directly from picked Surah or manual input!
  const surahPage = SURAH_START_PAGES[pickedSurah - 1] || 1;
  const surahRub = getSurahStartRub(pickedSurah);
  if (startInp && st.unit !== 'ayahs') {
    const sv = Number(startInp.value);
    if (st.unit === 'rub' && sv >= 1 && sv <= 240) {
      st.rubCursor = sv; st.rubHalfDone = false; st.pageCursor = rubToApproxPage(sv);
    } else if (sv >= 1 && sv <= 604) {
      st.pageCursor = sv; st.pageLineOffset = 0; st.rubCursor = pageToApproxRub(sv);
    }
  } else {
    st.pageCursor = surahPage; st.pageLineOffset = 0; st.rubCursor = surahRub;
  }

  if (rtInp) st.remindTime = rtInp.value || '06:30';
  st.todayAdjustedTarget = null;
  st.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
  scheduleHifzDailyNotification(true);
  const det = document.getElementById('hifzPlanDetails');
  if (det) det.open = false;
  alert(`✅ تم ضبط ورد الحفظ الجديد بنجاح بدءاً من سورة ${SURAHS[pickedSurah - 1]} (ص ${st.pageCursor})!`);
};

// ---- Track 2 (Past Revision) UI Actions ----
window.switchPastRevUnit = function(unit) {
  const st = getHifzState();
  st.pastRev.unit = unit;
  st.pastRev.todayAdjusted = null;
  st.pastRev.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.adjustTodayPastRevAmount = function(delta) {
  const st = getHifzState();
  const pr = st.pastRev;
  const cur = getPastRevEffectiveAmount(pr);
  const maxV = pr.unit === 'juz' ? 10 : (pr.unit === 'pages' ? 40 : (pr.unit === 'surahs' ? 20 : 16));
  const next = Math.max(1, Math.min(maxV, Math.round(cur + delta)));
  pr.todayAdjusted = { date: getTodayDateKeyStr(), unit: pr.unit, amount: next };
  pr.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.setTodayPastRevCustomNumber = function(val) {
  const n = Math.round(parseFloat(val));
  if (isNaN(n) || n < 1) return;
  const st = getHifzState();
  st.pastRev.todayAdjusted = { date: getTodayDateKeyStr(), unit: st.pastRev.unit, amount: Math.min(40, n) };
  st.pastRev.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.onPastRevStartSurahPicked = function() {
  const sSel = document.getElementById('pastRevStartSurahSel');
  const curInp = document.getElementById('pastRevCursorInp');
  if (!sSel || !curInp) return;
  const sNum = Number(sSel.value) || 114;
  const st = getHifzState();
  const u = st.pastRev.unit || 'rub';
  if (u === 'rub') curInp.value = String(sNum === 114 ? 240 : getSurahStartRub(sNum));
  else if (u === 'pages') curInp.value = String(sNum === 114 ? 604 : (SURAH_START_PAGES[sNum - 1] || 1));
  else if (u === 'juz') curInp.value = String(getJuzByPage(SURAH_START_PAGES[sNum - 1] || 1));
  else curInp.value = String(sNum);
};

window.onPastRevConfigChange = function() {
  const dirSel = document.getElementById('pastRevDirSel');
  const sSel = document.getElementById('pastRevStartSurahSel');
  if (!dirSel || !sSel) return;
  if (dirSel.value === 'bottom_up' && Number(sSel.value) === 1) {
    sSel.value = '114';
    onPastRevStartSurahPicked();
  } else if (dirSel.value === 'top_down' && Number(sSel.value) === 114) {
    sSel.value = '1';
    onPastRevStartSurahPicked();
  }
};

window.savePastRevPlanFromUI = function() {
  const st = getHifzState();
  const pr = st.pastRev;
  const dirSel = document.getElementById('pastRevDirSel');
  const sSel = document.getElementById('pastRevStartSurahSel');
  const eSel = document.getElementById('pastRevEndSurahSel');
  const curInp = document.getElementById('pastRevCursorInp');
  const amtSel = document.getElementById('pastRevAmtSel');

  if (dirSel) pr.dir = dirSel.value;
  if (sSel) pr.startSurah = Number(sSel.value) || (pr.dir === 'bottom_up' ? 114 : 1);
  if (eSel) pr.endSurah = Number(eSel.value) || 0;
  if (amtSel) {
    const v = Number(amtSel.value) || 1;
    if (pr.unit === 'rub') pr.dailyRubs = v;
    else if (pr.unit === 'pages') pr.dailyPages = v;
    else if (pr.unit === 'juz') pr.dailyJuz = v;
    else pr.dailySurahs = v;
  }
  const cv = curInp ? Number(curInp.value) : 0;
  if (pr.unit === 'rub') pr.rubCursor = Math.max(1, Math.min(240, cv || (pr.startSurah === 114 ? 240 : getSurahStartRub(pr.startSurah))));
  else if (pr.unit === 'pages') pr.pageCursor = Math.max(1, Math.min(604, cv || (pr.startSurah === 114 ? 604 : SURAH_START_PAGES[pr.startSurah - 1])));
  else if (pr.unit === 'juz') pr.juzCursor = Math.max(1, Math.min(30, cv || getJuzByPage(SURAH_START_PAGES[pr.startSurah - 1])));
  else pr.surahCursor = Math.max(1, Math.min(114, cv || pr.startSurah));

  pr.todayAdjusted = null;
  pr.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
  scheduleHifzDailyNotification(true);
  const det = document.getElementById('pastRevPlanDetails');
  if (det) det.open = false;
  alert(`✅ تم ضبط ورد المراجعة الماضي بنجاح بدءاً من سورة ${SURAHS[pr.startSurah - 1]}!`);
};

window.resetPastRevCycleNow = function() {
  const st = getHifzState();
  const pr = st.pastRev;
  const b = getPastRevRangeBounds(pr);
  if (pr.unit === 'rub') pr.rubCursor = b.startVal;
  else if (pr.unit === 'pages') pr.pageCursor = b.startVal;
  else if (pr.unit === 'juz') pr.juzCursor = b.startVal;
  else pr.surahCursor = b.startVal;
  pr.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.openTodayPastRevInMushaf = function() {
  const st = getHifzState();
  const t = computeTodayPastRevTask(st);
  if (!t) return;
  if (t.unit === 'rub' && t.rub) openMushafRubScreen(t.rub, 'مراجعة الماضي: ' + t.title);
  else openMushafPageScreen(t.page || 1, 'مراجعة الماضي: ' + t.title);
};

window.completeTodayPastRev = function() {
  const st = getHifzState();
  const pr = st.pastRev;
  const t = computeTodayPastRevTask(st);
  if (!t) return;
  const isUp = pr.dir === 'bottom_up';
  const b = getPastRevRangeBounds(pr);
  const lastDone = t.list[t.list.length - 1];
  let nextPos = isUp ? lastDone - 1 : lastDone + 1;
  let completedCycle = false;

  if ((isUp && nextPos < b.stopVal) || (!isUp && nextPos > b.stopVal) || nextPos < b.min || nextPos > b.max) {
    nextPos = b.startVal;
    pr.cycleCount = (Number(pr.cycleCount) || 1) + 1;
    completedCycle = true;
  }

  if (pr.unit === 'rub') pr.rubCursor = nextPos;
  else if (pr.unit === 'pages') pr.pageCursor = nextPos;
  else if (pr.unit === 'juz') pr.juzCursor = nextPos;
  else pr.surahCursor = nextPos;

  const todayKey = getTodayDateKeyStr();
  pr.totalDoneUnits = (Number(pr.totalDoneUnits) || 0) + t.list.length;
  pr.lastDoneDate = todayKey;
  pr.todayAdjusted = null;
  pr.todayPostponed = '';
  if (!st.logs.includes(todayKey)) st.logs.push(todayKey);
  saveHifzState(st);
  renderHifzTrackerUI();
  if (navigator.vibrate) navigator.vibrate([45, 35, 75]);
  speakArabicPhrase(completedCycle ? 'ما شاء الله، أتممت دورة المراجعة كاملة وبدأت دورة جديدة' : `بارك الله فيك، تم تسجيل مراجعة ${t.shortLabel}`);
};

window.postponeTodayPastRev = function() {
  const st = getHifzState();
  st.pastRev.todayPostponed = getTodayDateKeyStr();
  saveHifzState(st);
  renderHifzTrackerUI();
};
window.resumeTodayPastRev = function() {
  const st = getHifzState();
  st.pastRev.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};

// ---- Shared Reader / Completion Actions for Track 1 ----
window.openHifzChunkInReader = async function(surahNum, fromAyah, toAyah) {
  activeHifzHighlightRange = { surahNum, from: fromAyah, to: toAyah };
  await openSurah(surahNum, SURAHS[surahNum - 1] || '');
  const fInp = document.getElementById('qLoopFrom');
  const tInp = document.getElementById('qLoopTo');
  if (fInp) fInp.value = String(fromAyah);
  if (tInp) tInp.value = String(toAyah);
  setTimeout(() => {
    const targetEl = document.getElementById('qAyah_' + fromAyah);
    if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 450);
};

window.openCurrentHifzTaskInMushaf = function() {
  const st = getHifzState();
  const task = computeNextHifzTask(st);
  if (!task) return;
  if (task.unit === 'rub') { openMushafRubScreen(task.rub, task.title); return; }
  if (task.unit === 'pages' || task.unit === 'lines') { openMushafPageScreen(task.page, task.title); return; }
  openHifzChunkInReader(task.surahNum, task.from, task.to);
};

window.completeTodayHifzChunk = function() {
  const st = getHifzState();
  const task = computeNextHifzTask(st);
  if (!task) return;
  const todayKey = getTodayDateKeyStr();
  const reverse = st.dir === 'nas_to_fatiha';

  if (task.unit === 'pages') {
    if (!Array.isArray(st.memorizedPages)) st.memorizedPages = [];
    if (task.amount === 0.5) {
      if ((st.pageLineOffset || 0) < 8) {
        st.pageLineOffset = 8;
      } else {
        if (!st.memorizedPages.includes(task.page)) st.memorizedPages.push(task.page);
        st.pageLineOffset = 0;
        st.pageCursor = reverse ? Math.max(1, task.page - 1) : Math.min(604, task.page + 1);
      }
      st.totalLinesDone = (st.totalLinesDone || 0) + 7;
    } else {
      (task.pagesList || [task.page]).forEach(pn => { if (!st.memorizedPages.includes(pn)) st.memorizedPages.push(pn); });
      st.pageLineOffset = 0;
      const lastP = (task.pagesList && task.pagesList[task.pagesList.length - 1]) || task.page;
      st.pageCursor = reverse ? Math.max(1, lastP - 1) : Math.min(604, lastP + 1);
      st.totalLinesDone = (st.totalLinesDone || 0) + (task.pagesList ? task.pagesList.length * 15 : 15);
    }
    st.revisions.unshift({ id: Date.now(), unit: 'pages', page: task.page, label: task.shortLabel, stage: 0, dueDate: addDaysToKey(HIFZ_REV_INTERVALS[0]) });
  } else if (task.unit === 'lines') {
    if (!Array.isArray(st.memorizedPages)) st.memorizedPages = [];
    const cnt = task.toLine - task.fromLine + 1;
    st.totalLinesDone = (st.totalLinesDone || 0) + cnt;
    if (task.toLine >= 15) {
      if (!st.memorizedPages.includes(task.page)) st.memorizedPages.push(task.page);
      st.pageLineOffset = 0;
      st.pageCursor = reverse ? Math.max(1, task.page - 1) : Math.min(604, task.page + 1);
    } else {
      st.pageLineOffset = task.toLine;
    }
    st.revisions.unshift({ id: Date.now(), unit: 'lines', page: task.page, label: task.shortLabel, stage: 0, dueDate: addDaysToKey(HIFZ_REV_INTERVALS[0]) });
  } else if (task.unit === 'rub') {
    if (!Array.isArray(st.memorizedRubs)) st.memorizedRubs = [];
    if (task.amount === 0.5) {
      if (!st.rubHalfDone) { st.rubHalfDone = true; }
      else {
        if (!st.memorizedRubs.includes(task.rub)) st.memorizedRubs.push(task.rub);
        st.rubHalfDone = false;
        st.rubCursor = reverse ? Math.max(1, task.rub - 1) : Math.min(240, task.rub + 1);
      }
    } else {
      (task.rubList || [task.rub]).forEach(rn => { if (!st.memorizedRubs.includes(rn)) st.memorizedRubs.push(rn); });
      st.rubHalfDone = false;
      const lastR = (task.rubList && task.rubList[task.rubList.length - 1]) || task.rub;
      st.rubCursor = reverse ? Math.max(1, lastR - 1) : Math.min(240, lastR + 1);
    }
    st.revisions.unshift({ id: Date.now(), unit: 'rub', rub: task.rub, page: task.page, label: task.shortLabel, stage: 0, dueDate: addDaysToKey(HIFZ_REV_INTERVALS[0]) });
  } else {
    st.memorized[task.surahNum] = Math.max(Number(st.memorized[task.surahNum] || 0), task.to);
    st.revisions.unshift({ id: Date.now(), unit: 'ayahs', surahNum: task.surahNum, surahName: task.surahName, from: task.from, to: task.to, label: task.shortLabel, stage: 0, dueDate: addDaysToKey(HIFZ_REV_INTERVALS[0]) });
  }

  if (!st.logs.includes(todayKey)) st.logs.push(todayKey);
  st.revisions = st.revisions.slice(0, 60);
  st.todayAdjustedTarget = null;
  st.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
  if (navigator.vibrate) navigator.vibrate([50, 40, 80]);
  speakArabicPhrase(`بارك الله فيك، تم تسجيل حفظ ${task.shortLabel} بنجاح`);
};

window.lightenTodayHifz = function() {
  const st = getHifzState();
  const cur = getTodayEffectiveAmount(st);
  const lighter = (st.unit === 'pages' || st.unit === 'rub') ? Math.max(0.5, Math.round((cur / 2) * 2) / 2) : Math.max(2, Math.ceil(cur / 2));
  st.todayAdjustedTarget = { date: getTodayDateKeyStr(), unit: st.unit, amount: lighter };
  st.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};
window.postponeTodayHifz = function() {
  const st = getHifzState();
  st.todayPostponed = getTodayDateKeyStr();
  saveHifzState(st);
  renderHifzTrackerUI();
};
window.resumeTodayHifz = function() {
  const st = getHifzState();
  st.todayPostponed = '';
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.openHifzRevisionItem = function(revId) {
  const st = getHifzState();
  const r = (st.revisions || []).find(x => x.id === revId);
  if (!r) return;
  if (r.unit === 'rub' && r.rub) openMushafRubScreen(r.rub, 'تثبيت: ' + (r.label || ('الربع ' + r.rub)));
  else if ((r.unit === 'pages' || r.unit === 'lines') && r.page) openMushafPageScreen(r.page, 'تثبيت: ' + (r.label || ('صفحة ' + r.page)));
  else if (r.surahNum) openVoiceTasmeeModal(r.surahNum, r.from, r.to, false);
};

window.markHifzRevision = function(revId, passed) {
  const st = getHifzState();
  const r = st.revisions.find(x => x.id === revId);
  if (!r) return;
  if (passed) {
    r.stage = (r.stage || 0) + 1;
    if (r.stage >= HIFZ_REV_INTERVALS.length) st.revisions = st.revisions.filter(x => x.id !== revId);
    else r.dueDate = addDaysToKey(HIFZ_REV_INTERVALS[r.stage]);
  } else {
    r.stage = 0;
    r.dueDate = addDaysToKey(1);
  }
  const todayKey = getTodayDateKeyStr();
  if (!st.logs.includes(todayKey)) st.logs.push(todayKey);
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.toggleFullSurahMemorized = function(sNum) {
  const st = getHifzState();
  const total = SURAH_AYAH_COUNTS[sNum - 1] || 7;
  const cur = Number(st.memorized[sNum] || 0);
  if (cur >= total) delete st.memorized[sNum];
  else st.memorized[sNum] = total;
  saveHifzState(st);
  renderHifzTrackerUI();
};

window.renderHifzSurahMap = function() {
  const grid = document.getElementById('hifzSurahMapGrid');
  if (!grid) return;
  const st = getHifzState();
  const q = normalizeAr((document.getElementById('hifzSurahFilterInp') && document.getElementById('hifzSurahFilterInp').value) || '');
  grid.innerHTML = SURAHS.map((name, i) => {
    const num = i + 1;
    if (q && !normalizeAr(name).includes(q) && String(num) !== q) return '';
    const total = SURAH_AYAH_COUNTS[i];
    const done = Number(st.memorized[num] || 0);
    const cls = done >= total ? 'done' : (done > 0 ? 'partial' : '');
    const icon = done >= total ? '✅' : (done > 0 ? `${done}/${total}` : '');
    return `<button type="button" class="hifz-surah-pill ${cls}" onclick="toggleFullSurahMemorized(${num})">${num}. ${name} ${icon}</button>`;
  }).join('');
};

window.scheduleHifzDailyNotification = async function(silent) {
  const st = getHifzState();
  const [hh, mm] = String(st.remindTime || '06:30').split(':').map(Number);
  const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  if (!LN) {
    if (!silent) alert(`✅ تم ضبط موعد تذكير الحفظ والمراجعة اليومي على الساعة ${st.remindTime}.`);
    return;
  }
  try {
    await LN.requestPermissions();
    await LN.cancel({ notifications: [{ id: 9201 }] }).catch(() => {});
    const tNew = computeNextHifzTask(st);
    const tRev = computeTodayPastRevTask(st);
    const bodyTxt = `الجديد: ${tNew ? tNew.shortLabel : 'مكتمل'} • المراجعة: ${tRev ? tRev.shortLabel : ''}`;
    await LN.schedule({
      notifications: [{
        id: 9201,
        title: '🧠 تذكير رحلة الحفظ والمراجعة — منارة',
        body: bodyTxt,
        channelId: 'manarah_alerts_v1',
        schedule: { on: { hour: isNaN(hh) ? 6 : hh, minute: isNaN(mm) ? 30 : mm }, repeats: true, allowWhileIdle: true }
      }]
    });
    if (!silent) alert(`✅ تم تفعيل تذكير الحفظ والمراجعة اليومي الساعة ${st.remindTime}!`);
  } catch (e) {}
};

window.renderHifzTrackerUI = function() {
  const st = getHifzState();
  const pr = st.pastRev;
  const unit = st.unit || 'pages';
  const todayKey = getTodayDateKeyStr();
  const todayDow = new Date().getDay();

  // Populate Surah dropdowns once
  const surahOpts = SURAHS.map((n, i) => `<option value="${i + 1}">${i + 1}. سورة ${n} (ص ${SURAH_START_PAGES[i]})</option>`).join('');
  ['hifzStartSurahSel', 'pastRevStartSurahSel'].forEach(id => {
    const el = document.getElementById(id);
    if (el && !el.options.length) el.innerHTML = surahOpts;
  });
  const endRevSel = document.getElementById('pastRevEndSurahSel');
  if (endRevSel && !endRevSel.options.length) {
    endRevSel.innerHTML = '<option value="0">بدون حد (كامل المصحف)</option>' + surahOpts;
  }

  // ---- TRACK 1 CONTROLS & RENDER ----
  document.querySelectorAll('#hifzUnitChips .chip').forEach(c => c.classList.toggle('active', c.dataset.hunit === unit));
  if (document.getElementById('hifzStartSurahSel')) document.getElementById('hifzStartSurahSel').value = String(st.customSurah || 1);
  if (document.getElementById('hifzDirSel')) document.getElementById('hifzDirSel').value = st.dir === 'nas_to_fatiha' ? 'nas_to_fatiha' : 'fatiha_to_nas';

  const amtSel = document.getElementById('hifzDailyAmtSel');
  const amtLbl = document.getElementById('hifzDailyAmtLabel');
  if (amtSel) {
    if (unit === 'pages') {
      if (amtLbl) amtLbl.textContent = '📄 مقدار الجديد يومياً (بالوجه):';
      amtSel.innerHTML = `<option value="0.5">نصف وجه (7 أسطر)</option><option value="1">وجه واحد (صفحة كاملة)</option><option value="2">وجهان</option><option value="3">3 أوجه</option>`;
      amtSel.value = String(st.dailyPages || 1);
    } else if (unit === 'rub') {
      if (amtLbl) amtLbl.textContent = '💠 مقدار الجديد يومياً (بالربع):';
      amtSel.innerHTML = `<option value="0.5">نصف ربع</option><option value="1">ربع واحد</option><option value="2">ربعان</option><option value="3">3 أرباع</option><option value="4">4 أرباع (حزب)</option>`;
      amtSel.value = String(st.dailyRubs || 1);
    } else if (unit === 'lines') {
      if (amtLbl) amtLbl.textContent = '📏 مقدار الجديد يومياً (بالأسطر):';
      amtSel.innerHTML = `<option value="3">3 أسطر</option><option value="5">5 أسطر</option><option value="7">7 أسطر (نصف وجه)</option><option value="10">10 أسطر</option><option value="12">12 سطراً</option><option value="15">15 سطراً (وجه كامل)</option>`;
      amtSel.value = String(st.dailyLines || 5);
    } else {
      if (amtLbl) amtLbl.textContent = '🔢 عدد آيات الجديد يومياً:';
      amtSel.innerHTML = `<option value="3">3 آيات</option><option value="5">5 آيات</option><option value="7">7 آيات</option><option value="10">10 آيات</option><option value="15">15 آية</option><option value="20">20 آية</option><option value="30">30 آية</option>`;
      amtSel.value = String(st.dailyAyahs || 5);
    }
  }
  onHifzDirChange();
  if (document.getElementById('hifzRemindTimeInp')) document.getElementById('hifzRemindTimeInp').value = st.remindTime || '06:30';

  const wdBox = document.getElementById('hifzWeekdaysChips');
  if (wdBox) {
    const activeSet = new Set(st.weekdays || [0,1,2,3,4,6]);
    wdBox.innerHTML = WEEKDAYS_AR.map((lbl, idx) =>
      `<button type="button" class="chip ${activeSet.has(idx) ? 'active' : ''}" onclick="toggleHifzWeekday(${idx})">${lbl}</button>`
    ).join('');
  }

  // Overall progress
  let pct = 0, pctLabel = '';
  if (unit === 'pages' || unit === 'lines') {
    const donePages = (st.memorizedPages || []).length;
    const effPages = Math.min(604, donePages + (Number(st.pageLineOffset) || 0) / 15);
    pct = (effPages / 604) * 100;
    pctLabel = `${pct.toFixed(1)}% (${donePages}/604 وجه)`;
  } else if (unit === 'rub') {
    const doneRubs = (st.memorizedRubs || []).length + (st.rubHalfDone ? 0.5 : 0);
    pct = Math.min(100, (doneRubs / 240) * 100);
    pctLabel = `${pct.toFixed(1)}% (${doneRubs}/240 ربع)`;
  } else {
    let totalMem = 0;
    for (let i = 1; i <= 114; i++) totalMem += Math.min(SURAH_AYAH_COUNTS[i - 1], Number(st.memorized[i] || 0));
    pct = Math.min(100, (totalMem / 6236) * 100);
    pctLabel = `${pct.toFixed(1)}% (${totalMem.toLocaleString('ar-EG')} آية)`;
  }

  const streak = computeHifzStreak(st.logs);
  if (document.getElementById('hifzStreakBadge')) document.getElementById('hifzStreakBadge').textContent = `🔥 مواظبة: ${streak} يوم`;
  if (document.getElementById('hifzPctBadge')) document.getElementById('hifzPctBadge').textContent = pctLabel;
  if (document.getElementById('hifzProgressFill')) document.getElementById('hifzProgressFill').style.width = pct.toFixed(1) + '%';

  // Render Today's NEW Memorization Box
  const todayBox = document.getElementById('hifzTodayBox');
  const task = computeNextHifzTask(st);
  if (document.getElementById('hifzNewPosBadge')) {
    document.getElementById('hifzNewPosBadge').textContent = task ? `📍 ص ${task.page || 1} • ${getSurahNameByPage(task.page || 1)}` : '🏆 مكتمل';
  }
  if (todayBox) {
    const isRestDay = !(st.weekdays || []).includes(todayDow);
    const curAmt = getTodayEffectiveAmount(st);
    const unitWord = unit === 'pages' ? 'وجه' : (unit === 'rub' ? 'ربع' : (unit === 'lines' ? 'سطر' : 'آية'));
    if (!task) {
      todayBox.innerHTML = `<div style="text-align:center;font-weight:800;color:var(--gold);">🏆 ما شاء الله! أتممت خطة الحفظ الجديد — واصل المراجعة اليومية!</div>`;
    } else if (st.todayPostponed === todayKey) {
      todayBox.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <span class="meta" style="font-weight:700;">⏸️ تم ترحيل ورد الجديد لغد (يمكنك إتمام المراجعة بالأسفل).</span>
        <button type="button" class="btn btn-sm btn-gold" onclick="resumeTodayHifz()">▶️ استئناف الجديد</button>
      </div>`;
    } else {
      const voiceBtn = task.unit === 'ayahs'
        ? `<button type="button" class="btn btn-outline btn-sm" onclick="openVoiceTasmeeModal(${task.surahNum}, ${task.from}, ${task.to}, true)">🎤 سمّع بصوتك</button>`
        : `<button type="button" class="btn btn-outline btn-sm" onclick="openVoiceTasmeeModal(${getSurahIdxByPage(task.page || 1) + 1})">🎤 سمّع بصوتك</button>`;

      todayBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
          <strong style="color:#059669;font-size:0.93rem;">🟢 ورد الجديد اليوم${isRestDay ? ' (يوم راحة — اختياري)' : ''}:</strong>
          <span class="badge" style="background:rgba(16,185,129,0.16);color:#059669;">${task.title}</span>
        </div>
        <div class="hifz-daily-adjust-bar">
          <span style="font-weight:700;">🎚️ مقدار الجديد اليوم:</span>
          <button type="button" class="btn btn-sm btn-outline" style="padding:2px 9px;" onclick="adjustTodayHifzAmount(-1)">➖</button>
          <input type="number" step="${unit==='pages'||unit==='rub'?'0.5':'1'}" min="${unit==='pages'||unit==='rub'?'0.5':'1'}" value="${curAmt}" style="width:58px;text-align:center;padding:3px 4px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-weight:800;" onchange="setTodayHifzCustomNumber(this.value)" />
          <span class="meta" style="font-weight:700;">${unitWord}</span>
          <button type="button" class="btn btn-sm btn-outline" style="padding:2px 9px;" onclick="adjustTodayHifzAmount(1)">➕</button>
        </div>
        <div class="card-actions" style="gap:6px;">
          <button type="button" class="btn btn-gold btn-sm" onclick="openCurrentHifzTaskInMushaf()">📖 افتح الجديد في المصحف</button>
          ${voiceBtn}
          <button type="button" class="btn btn-sm" onclick="completeTodayHifzChunk()">✅ أتممت الجديد</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="lightenTodayHifz()">🪶 تخفيف</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="postponeTodayHifz()">⏸️ لغد</button>
        </div>`;
    }
  }

  // ---- TRACK 2 (PAST REVISION) CONTROLS & RENDER ----
  const rUnit = pr.unit || 'rub';
  document.querySelectorAll('#pastRevUnitChips .chip').forEach(c => c.classList.toggle('active', c.dataset.runit === rUnit));
  if (document.getElementById('pastRevCycleBadge')) document.getElementById('pastRevCycleBadge').textContent = `🔄 الدورة #${pr.cycleCount || 1} • أتممت ${pr.totalDoneUnits || 0}`;
  if (document.getElementById('pastRevDirSel')) document.getElementById('pastRevDirSel').value = pr.dir || 'bottom_up';
  if (document.getElementById('pastRevStartSurahSel')) document.getElementById('pastRevStartSurahSel').value = String(pr.startSurah || 114);
  if (document.getElementById('pastRevEndSurahSel')) document.getElementById('pastRevEndSurahSel').value = String(pr.endSurah || 0);

  const prCurLbl = document.getElementById('pastRevCursorLabel');
  const prCurInp = document.getElementById('pastRevCursorInp');
  const prAmtLbl = document.getElementById('pastRevAmtLabel');
  const prAmtSel = document.getElementById('pastRevAmtSel');
  if (prAmtSel) {
    if (rUnit === 'rub') {
      if (prAmtLbl) prAmtLbl.textContent = '💠 عدد الأرباع يومياً للمراجعة:';
      prAmtSel.innerHTML = `<option value="1">1 ربع</option><option value="2">ربعان (نصف حزب)</option><option value="3">3 أرباع</option><option value="4">4 أرباع (حزب كامل)</option><option value="6">6 أرباع</option><option value="8">8 أرباع (جزء كامل)</option><option value="12">12 ربعاً</option><option value="16">16 ربعاً (جزآن)</option>`;
      prAmtSel.value = String(pr.dailyRubs || 4);
      if (prCurLbl) prCurLbl.textContent = '📍 رقم الربع الحالي في المراجعة (1–240):';
      if (prCurInp) { prCurInp.max = '240'; prCurInp.value = String(pr.rubCursor || 240); }
    } else if (rUnit === 'pages') {
      if (prAmtLbl) prAmtLbl.textContent = '📄 عدد الأوجه يومياً للمراجعة:';
      prAmtSel.innerHTML = `<option value="1">وجه واحد</option><option value="2">وجهان</option><option value="3">3 أوجه</option><option value="4">4 أوجه</option><option value="5">5 أوجه (ربع جزء)</option><option value="10">10 أوجه (حزب)</option><option value="20">20 وجهاً (جزء كامل)</option>`;
      prAmtSel.value = String(pr.dailyPages || 4);
      if (prCurLbl) prCurLbl.textContent = '📍 رقم الصفحة الحالية في المراجعة (1–604):';
      if (prCurInp) { prCurInp.max = '604'; prCurInp.value = String(pr.pageCursor || 604); }
    } else if (rUnit === 'juz') {
      if (prAmtLbl) prAmtLbl.textContent = '📚 عدد الأجزاء يومياً للمراجعة:';
      prAmtSel.innerHTML = `<option value="1">جزء واحد يومياً</option><option value="2">جزآن يومياً</option><option value="3">3 أجزاء يومياً</option>`;
      prAmtSel.value = String(pr.dailyJuz || 1);
      if (prCurLbl) prCurLbl.textContent = '📍 رقم الجزء الحالي في المراجعة (1–30):';
      if (prCurInp) { prCurInp.max = '30'; prCurInp.value = String(pr.juzCursor || 30); }
    } else {
      if (prAmtLbl) prAmtLbl.textContent = '📖 عدد السور يومياً للمراجعة:';
      prAmtSel.innerHTML = `<option value="1">سورة واحدة يومياً</option><option value="2">سورتان يومياً</option><option value="3">3 سور يومياً</option><option value="5">5 سور يومياً</option>`;
      prAmtSel.value = String(pr.dailySurahs || 1);
      if (prCurLbl) prCurLbl.textContent = '📍 رقم السورة الحالية في المراجعة (1–114):';
      if (prCurInp) { prCurInp.max = '114'; prCurInp.value = String(pr.surahCursor || 114); }
    }
  }

  const pastRevBox = document.getElementById('pastRevTodayBox');
  const revTask = computeTodayPastRevTask(st);
  if (pastRevBox && revTask) {
    const rAmt = getPastRevEffectiveAmount(pr);
    const rWord = rUnit === 'rub' ? 'ربع' : (rUnit === 'pages' ? 'وجه' : (rUnit === 'juz' ? 'جزء' : 'سورة'));
    const doneTodayTag = pr.lastDoneDate === todayKey ? ' <span class="badge" style="background:rgba(16,185,129,0.16);color:#059669;">✓ راجعت اليوم</span>' : '';
    if (pr.todayPostponed === todayKey) {
      pastRevBox.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <span class="meta" style="font-weight:700;">⏸️ تم ترحيل ورد المراجعة الماضي لغد.</span>
        <button type="button" class="btn btn-sm btn-gold" onclick="resumeTodayPastRev()">▶️ استئناف المراجعة</button>
      </div>`;
    } else {
      pastRevBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
          <strong style="color:#0284C7;font-size:0.93rem;">🔵 ورد المراجعة الماضي اليوم:${doneTodayTag}</strong>
          <span class="badge" style="background:rgba(2,132,199,0.15);color:#0284C7;">${revTask.title}</span>
        </div>
        <div class="hifz-daily-adjust-bar" style="border-color:#0284C7;">
          <span style="font-weight:700;">🎚️ مقدار المراجعة اليوم:</span>
          <button type="button" class="btn btn-sm btn-outline" style="padding:2px 9px;" onclick="adjustTodayPastRevAmount(-1)">➖</button>
          <input type="number" min="1" max="40" value="${rAmt}" style="width:58px;text-align:center;padding:3px 4px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-weight:800;" onchange="setTodayPastRevCustomNumber(this.value)" />
          <span class="meta" style="font-weight:700;">${rWord}</span>
          <button type="button" class="btn btn-sm btn-outline" style="padding:2px 9px;" onclick="adjustTodayPastRevAmount(1)">➕</button>
        </div>
        <div class="card-actions" style="gap:6px;">
          <button type="button" class="btn btn-gold btn-sm" onclick="openTodayPastRevInMushaf()">📖 افتح المراجعة في المصحف</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="openVoiceTasmeeModal(${revTask.surahNum})">🎤 سمّع المراجعة بصوتك</button>
          <button type="button" class="btn btn-sm" style="background:#0284C7;color:#fff;" onclick="completeTodayPastRev()">✅ أتممت المراجعة</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="postponeTodayPastRev()">⏸️ لغد</button>
        </div>`;
    }
  }

  // ---- TRACK 3: SPACED REPETITION (تثبيت الجديد القريب) ----
  const revBox = document.getElementById('hifzRevDueBox');
  if (revBox) {
    const due = (st.revisions || []).filter(r => r.dueDate <= todayKey);
    if (!due.length) {
      revBox.innerHTML = '';
    } else {
      revBox.innerHTML = `<div class="card" style="border-right:4px solid #7C3AED;">
        <strong style="color:#7C3AED;font-size:0.9rem;display:block;margin-bottom:6px;">🟣 ربط وتثبيت الجديد القريب (مراجعة متباعدة تلقائية — ${due.length}):</strong>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${due.slice(0, 6).map(r => `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;background:var(--bg);padding:7px 10px;border-radius:10px;border:1px solid var(--border);">
              <span style="font-size:0.84rem;font-weight:700;">📖 ${r.label || ('سورة ' + (r.surahName || '') + (r.from ? ` (${r.from}–${r.to})` : ''))}</span>
              <div style="display:flex;gap:5px;">
                <button type="button" class="btn btn-sm btn-outline" onclick="openHifzRevisionItem(${r.id})">📖 مراجعة</button>
                <button type="button" class="btn btn-sm btn-gold" onclick="markHifzRevision(${r.id}, true)">✅ ثابت</button>
                <button type="button" class="btn btn-sm btn-outline" onclick="markHifzRevision(${r.id}, false)">🔁 غداً</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>`;
    }
  }

  renderHifzSurahMap();
};

// ---------------- 2. IN-READER AYAH AUDIO REPEATER FOR MEMORIZATION ----------------
let ayahLoopAudio = null;
let ayahLoopActive = false;

window.toggleQuranAyahLoopPanel = function() {
  const el = document.getElementById('quranLoopPanel');
  if (!el) return;
  el.style.display = el.style.display === 'none' ? 'block' : 'none';
};

window.playSingleAyahAudio = function(globalAyahNum) {
  if (!globalAyahNum) return;
  const reciter = (document.getElementById('reciterSelect') && document.getElementById('reciterSelect').value) || 'ar.alafasy';
  if (!ayahLoopAudio) ayahLoopAudio = new Audio();
  ayahLoopAudio.pause();
  ayahLoopAudio.src = `https://cdn.islamic.network/quran/audio/128/${reciter}/${globalAyahNum}.mp3`;
  ayahLoopAudio.play().catch(() => {});
};

window.stopQuranAyahLoop = function() {
  ayahLoopActive = false;
  if (ayahLoopAudio) { ayahLoopAudio.pause(); ayahLoopAudio.onended = null; }
  const st = document.getElementById('qLoopStatus');
  if (st) st.textContent = '⏹️ تم إيقاف التكرار.';
};

window.startQuranAyahLoop = function() {
  if (!currentSurahAyahs || !currentSurahAyahs.length) return;
  const from = Math.max(1, Number((document.getElementById('qLoopFrom') && document.getElementById('qLoopFrom').value) || 1));
  const to = Math.min(currentSurahAyahs.length, Math.max(from, Number((document.getElementById('qLoopTo') && document.getElementById('qLoopTo').value) || from)));
  const repeats = Math.max(1, Number((document.getElementById('qLoopCount') && document.getElementById('qLoopCount').value) || 3));
  const reciter = (document.getElementById('reciterSelect') && document.getElementById('reciterSelect').value) || 'ar.alafasy';
  const list = currentSurahAyahs.filter(a => a.numberInSurah >= from && a.numberInSurah <= to);
  if (!list.length) return;

  if (!ayahLoopAudio) ayahLoopAudio = new Audio();
  ayahLoopActive = true;
  let idx = 0, rep = 1;

  const playStep = () => {
    if (!ayahLoopActive) return;
    const ay = list[idx];
    const st = document.getElementById('qLoopStatus');
    if (st) st.textContent = `🔊 يتلو الآن: آية ${ay.numberInSurah} — التكرار ${rep} من ${repeats}`;
    const el = document.getElementById('qAyah_' + ay.numberInSurah);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    ayahLoopAudio.src = `https://cdn.islamic.network/quran/audio/128/${reciter}/${ay.number}.mp3`;
    ayahLoopAudio.onended = () => {
      if (!ayahLoopActive) return;
      if (rep < repeats) { rep++; }
      else { rep = 1; idx = (idx + 1) % list.length; }
      playStep();
    };
    ayahLoopAudio.onerror = () => {
      if (st) st.textContent = '⚠️ تعذر تشغيل الصوت — جرّب قارئاً آخر مثل العفاسي أو الحصري.';
      ayahLoopActive = false;
    };
    ayahLoopAudio.play().catch(() => {});
  };
  playStep();
};

// ---------------- 3. ARABIC SPEECH SYNTHESIS + AUDIO AZKAR PLAYER ----------------
function pickArabicVoice(prefMode, specificVoiceURI) {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (specificVoiceURI) {
    const exact = voices.find(v => v.voiceURI === specificVoiceURI || v.name === specificVoiceURI);
    if (exact) return exact;
  }
  const arVoices = voices.filter(v => /^ar/i.test(v.lang || ''));
  if (!arVoices.length) return null;
  if (prefMode === 'tts_deep') return arVoices.find(v => /male|maged|tarik|naayf|hamed|shakir/i.test(v.name)) || arVoices[0];
  if (prefMode === 'tts_soft') return arVoices.find(v => /female|laila|salma|zariyah|mariam|hoda/i.test(v.name)) || arVoices[arVoices.length - 1];
  return arVoices[0];
}

window.speakArabicPhrase = function(text, opts = {}) {
  return new Promise(resolve => {
    if (!('speechSynthesis' in window) || !text) return resolve(false);
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(String(text));
      utt.lang = 'ar-SA';
      utt.rate = Number(opts.rate || 0.94);
      utt.pitch = opts.mode === 'tts_deep' ? 0.85 : (opts.mode === 'tts_soft' ? 1.1 : 1.0);
      const v = pickArabicVoice(opts.mode, opts.voiceURI);
      if (v) utt.voice = v;
      utt.onend = () => resolve(true);
      utt.onerror = () => resolve(false);
      window.speechSynthesis.speak(utt);
    } catch (e) { resolve(false); }
  });
};

window.stopAzkarAudio = function() {
  azkarAudioSeqRunning = false;
  if ('speechSynthesis' in window) try { window.speechSynthesis.cancel(); } catch (e) {}
  const mp3 = document.getElementById('azkarMp3Player');
  if (mp3) { mp3.pause(); mp3.style.display = 'none'; }
  document.querySelectorAll('.zikr-card.speaking-now').forEach(c => c.classList.remove('speaking-now'));
  const st = document.getElementById('azkarAudioStatus');
  if (st) st.textContent = 'متوقف';
};

window.speakSingleZikr = async function(idx) {
  const items = (typeof AZKAR_DB !== 'undefined' && AZKAR_DB[activeAzkarSubCat]) ? AZKAR_DB[activeAzkarSubCat] : [];
  const z = items[idx];
  if (!z) return;
  stopAzkarAudio();
  const card = document.getElementById('zikrCard_' + idx);
  if (card) card.classList.add('speaking-now');
  const st = document.getElementById('azkarAudioStatus');
  if (st) st.textContent = `🔊 جاري قراءة الذكر #${idx + 1}...`;
  const rate = Number((document.getElementById('azkarSpeedSel') && document.getElementById('azkarSpeedSel').value) || 0.95);
  await speakArabicPhrase(z.t, { rate });
  if (card) card.classList.remove('speaking-now');
  if (st) st.textContent = 'جاهز للاستماع';
};

window.startAzkarAudioSequence = async function() {
  const items = (typeof AZKAR_DB !== 'undefined' && AZKAR_DB[activeAzkarSubCat]) ? AZKAR_DB[activeAzkarSubCat] : [];
  if (!items.length) return;
  stopAzkarAudio();
  azkarAudioSeqRunning = true;
  const st = document.getElementById('azkarAudioStatus');
  const rate = Number((document.getElementById('azkarSpeedSel') && document.getElementById('azkarSpeedSel').value) || 0.95);
  const doRepeat = document.getElementById('azkarRepeatCountChk') ? document.getElementById('azkarRepeatCountChk').checked : true;

  for (let i = 0; i < items.length && azkarAudioSeqRunning; i++) {
    const z = items[i];
    const card = document.getElementById('zikrCard_' + i);
    document.querySelectorAll('.zikr-card.speaking-now').forEach(c => c.classList.remove('speaking-now'));
    if (card) { card.classList.add('speaking-now'); card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    const reps = doRepeat ? Math.min(Number(z.n) || 1, 7) : 1; // cap audio loop at 7x for 100x tasbihs
    for (let r = 1; r <= reps && azkarAudioSeqRunning; r++) {
      if (st) st.textContent = `🔊 ذكر ${i + 1}/${items.length}${reps > 1 ? ` (${r}/${reps})` : ''}`;
      await speakArabicPhrase(z.t, { rate });
    }
  }
  if (azkarAudioSeqRunning) {
    azkarAudioSeqRunning = false;
    document.querySelectorAll('.zikr-card.speaking-now').forEach(c => c.classList.remove('speaking-now'));
    if (st) st.textContent = '✅ اكتمل الاستماع للأذكار';
  }
};

window.playRecordedAzkarMp3 = function() {
  stopAzkarAudio();
  const urls = {
    sabah: 'https://archive.org/download/AzkarAlSabahWalMasaaMisharyAlAfasy/AzkarAlSabah.mp3',
    masaa: 'https://archive.org/download/AzkarAlSabahWalMasaaMisharyAlAfasy/AzkarAlMasaa.mp3',
    sleep: 'https://archive.org/download/AzkarAlSabahWalMasaaMisharyAlAfasy/AzkarAlNawm.mp3'
  };
  const mp3 = document.getElementById('azkarMp3Player');
  const st = document.getElementById('azkarAudioStatus');
  if (!mp3 || !urls[activeAzkarSubCat]) return startAzkarAudioSequence();
  mp3.style.display = 'block';
  mp3.src = urls[activeAzkarSubCat];
  mp3.onerror = () => {
    mp3.style.display = 'none';
    if (st) st.textContent = 'تحويل تلقائي للناطق العربي الأوفلاين...';
    startAzkarAudioSequence();
  };
  if (st) st.textContent = '🎧 جاري تشغيل صوت الشيخ مشاري العفاسي...';
  mp3.play().catch(() => { if (st) st.textContent = 'اضغط ▶️ في المشغّل أعلاه للاستماع'; });
};

// ---------------- 4. SMART CUSTOMIZABLE VOICE & DHIKR REMINDER ("صلِّ على محمد" + Custom Audio/Mic + Background Notifications) ----------------
const RANDOM_DHIKR_POOL = [
  'صلِّ على محمد، اللهم صلِّ وسلم وبارك على نبينا محمد',
  'سبحان الله وبحمده، سبحان الله العظيم',
  'أستغفر الله العظيم وأتوب إليه',
  'لا حول ولا قوة إلا بالله العلي العظيم',
  'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير',
  'الحمد لله رب العالمين',
  'يا حي يا قيوم برحمتك أستغيث'
];
let vrForegroundTimer = null;
let vrCachedAudioUrl = '';
let vrMediaRecorder = null;
let vrRecordedChunks = [];

function openVrAudioDb() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no_idb'));
    const req = indexedDB.open('manarah_vr_audio_db', 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('aud')) req.result.createObjectStore('aud'); };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
async function saveVrCustomAudio(dataUrl) {
  vrCachedAudioUrl = dataUrl || '';
  try {
    const db = await openVrAudioDb();
    await new Promise(res => {
      const tx = db.transaction('aud', 'readwrite');
      if (dataUrl) tx.objectStore('aud').put(dataUrl, 'custom_vr_audio');
      else tx.objectStore('aud').delete('custom_vr_audio');
      tx.oncomplete = () => res(); tx.onerror = () => res();
    });
  } catch (e) {}
}
async function loadVrCustomAudio() {
  try {
    const db = await openVrAudioDb();
    return await new Promise(res => {
      const r = db.transaction('aud', 'readonly').objectStore('aud').get('custom_vr_audio');
      r.onsuccess = () => res(r.result || ''); r.onerror = () => res('');
    });
  } catch (e) { return ''; }
}

function getVrConfig() {
  const def = {
    enabled: false,
    phrase: 'صلِّ على محمد',
    customText: '',
    voiceSource: 'tts_deep',
    deviceVoiceURI: '',
    intervalMin: 15,
    startHour: 8,
    endHour: 22,
    rate: 0.95,
    fridayBoost: true,
    kahf: true,
    mulk: true
  };
  try {
    const saved = JSON.parse(localStorage.getItem('manarah_vr_cfg_v1') || 'null');
    return saved ? { ...def, ...saved } : def;
  } catch (e) { return def; }
}
function saveVrConfig(c) { try { localStorage.setItem('manarah_vr_cfg_v1', JSON.stringify(c)); } catch (e) {} }

function getActiveVrPhraseText(cfg) {
  if (cfg.phrase === '__CUSTOM__' && cfg.customText && cfg.customText.trim()) return cfg.customText.trim();
  if (cfg.phrase === '__RANDOM__') return RANDOM_DHIKR_POOL[Math.floor(Math.random() * RANDOM_DHIKR_POOL.length)];
  return cfg.phrase || 'صلِّ على محمد';
}

function populateDeviceVoicesDropdown() {
  const sel = document.getElementById('vrDeviceVoiceSel');
  if (!sel || !('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices() || [];
  const ar = voices.filter(v => /^ar/i.test(v.lang || ''));
  const list = ar.length ? ar : voices.slice(0, 12);
  if (!list.length) {
    sel.innerHTML = '<option value="">الصوت العربي الافتراضي للنظام</option>';
    return;
  }
  const cfg = getVrConfig();
  sel.innerHTML = list.map(v => `<option value="${v.voiceURI.replace(/"/g, '&quot;')}">${v.name} (${v.lang})</option>`).join('');
  if (cfg.deviceVoiceURI) sel.value = cfg.deviceVoiceURI;
}
if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = populateDeviceVoicesDropdown;
  setTimeout(populateDeviceVoicesDropdown, 600);
}

window.onVrPhraseChange = function() {
  const sel = document.getElementById('vrPhraseSel');
  const wrap = document.getElementById('vrCustomTextWrap');
  if (wrap && sel) wrap.style.display = sel.value === '__CUSTOM__' ? 'block' : 'none';
};

window.onVrVoiceSourceChange = function() {
  const src = (document.getElementById('vrVoiceSourceSel') && document.getElementById('vrVoiceSourceSel').value) || 'tts_deep';
  const dvWrap = document.getElementById('vrDeviceVoiceWrap');
  const caWrap = document.getElementById('vrCustomAudioWrap');
  const fRow = document.getElementById('vrFilePickRow');
  const mRow = document.getElementById('vrMicRow');
  if (dvWrap) dvWrap.style.display = src === 'device_voice' ? 'block' : 'none';
  if (caWrap) caWrap.style.display = (src === 'custom_file' || src === 'mic_record') ? 'block' : 'none';
  if (fRow) fRow.style.display = src === 'custom_file' ? 'flex' : 'none';
  if (mRow) mRow.style.display = src === 'mic_record' ? 'flex' : 'none';
  if (src === 'device_voice') populateDeviceVoicesDropdown();
};

window.handleVrAudioFileUpload = function(inputEl) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async ev => {
    await saveVrCustomAudio(ev.target.result);
    if (document.getElementById('vrFileStatus')) document.getElementById('vrFileStatus').textContent = `✅ تم حفظ: ${file.name}`;
  };
  reader.readAsDataURL(file);
};

window.toggleVrMicRecord = async function() {
  const btn = document.getElementById('vrRecStartBtn');
  const st = document.getElementById('vrMicStatus');
  if (vrMediaRecorder && vrMediaRecorder.state === 'recording') {
    vrMediaRecorder.stop();
    if (btn) btn.textContent = '🎤 ابدأ تسجيل صوتك';
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (st) st.textContent = '⚠️ التسجيل بالمايك غير مدعوم — يمكنك اختيار ملف صوتي أو الناطق العربي.';
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    vrRecordedChunks = [];
    vrMediaRecorder = new MediaRecorder(stream);
    vrMediaRecorder.ondataavailable = e => { if (e.data && e.data.size > 0) vrRecordedChunks.push(e.data); };
    vrMediaRecorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      const blob = new Blob(vrRecordedChunks, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.onload = async ev => {
        await saveVrCustomAudio(ev.target.result);
        if (st) st.textContent = '✅ تم حفظ تسجيل صوتك الشخصي بنجاح! اضغط «تجربة النطق الآن» لسماعه.';
      };
      reader.readAsDataURL(blob);
    };
    vrMediaRecorder.start();
    if (btn) btn.textContent = '⏹️ إيقاف وحفظ التسجيل';
    if (st) st.textContent = '🔴 جاري التسجيل... انطق الذكر الآن ثم اضغط إيقاف.';
  } catch (e) {
    if (st) st.textContent = '⚠️ اسمح بصلاحية الميكروفون أو اختر صوتاً من الناطق العربي.';
  }
};

function readVrConfigFromUI() {
  const cfg = getVrConfig();
  const g = id => document.getElementById(id);
  if (g('vrPhraseSel')) cfg.phrase = g('vrPhraseSel').value;
  if (g('vrCustomTextInp')) cfg.customText = g('vrCustomTextInp').value.trim();
  if (g('vrVoiceSourceSel')) cfg.voiceSource = g('vrVoiceSourceSel').value;
  if (g('vrDeviceVoiceSel')) cfg.deviceVoiceURI = g('vrDeviceVoiceSel').value;
  if (g('vrIntervalSel')) cfg.intervalMin = Number(g('vrIntervalSel').value) || 15;
  if (g('vrStartHourInp')) cfg.startHour = Math.max(0, Math.min(23, Number(g('vrStartHourInp').value) || 8));
  if (g('vrEndHourInp')) cfg.endHour = Math.max(0, Math.min(23, Number(g('vrEndHourInp').value) || 22));
  if (g('vrRateSel')) cfg.rate = Number(g('vrRateSel').value) || 0.95;
  if (g('vrFridayBoostChk')) cfg.fridayBoost = g('vrFridayBoostChk').checked;
  if (g('vrKahfChk')) cfg.kahf = g('vrKahfChk').checked;
  if (g('vrMulkChk')) cfg.mulk = g('vrMulkChk').checked;
  return cfg;
}

window.playVoiceReminderNow = async function(cfgObj) {
  const cfg = cfgObj || getVrConfig();
  if ((cfg.voiceSource === 'custom_file' || cfg.voiceSource === 'mic_record') && vrCachedAudioUrl) {
    try {
      const au = new Audio(vrCachedAudioUrl);
      await au.play();
      return;
    } catch (e) {}
  }
  const text = getActiveVrPhraseText(cfg);
  await speakArabicPhrase(text, {
    mode: cfg.voiceSource,
    voiceURI: cfg.voiceSource === 'device_voice' ? cfg.deviceVoiceURI : '',
    rate: cfg.rate || 0.95
  });
};

window.testSpeakVoiceReminder = function() {
  const cfg = readVrConfigFromUI();
  playVoiceReminderNow(cfg);
};

function startVrForegroundLoop(cfg) {
  if (vrForegroundTimer) { clearInterval(vrForegroundTimer); vrForegroundTimer = null; }
  if (!cfg || !cfg.enabled) return;
  const isFri = new Date().getDay() === 5;
  const mins = (isFri && cfg.fridayBoost) ? Math.max(5, Math.round((cfg.intervalMin || 15) / 2)) : (cfg.intervalMin || 15);
  vrForegroundTimer = setInterval(() => {
    const hr = new Date().getHours();
    if (hr >= cfg.startHour && hr <= cfg.endHour) {
      playVoiceReminderNow(cfg);
    }
  }, mins * 60000);
}

async function scheduleVrBackgroundNotifications(cfg) {
  const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  if (!LN) return 0;
  try {
    await LN.requestPermissions();
    // Cancel old voice-reminder IDs (7000..7099)
    const oldIds = [];
    for (let id = 7000; id <= 7060; id++) oldIds.push({ id });
    await LN.cancel({ notifications: oldIds }).catch(() => {});
    if (!cfg.enabled) return 0;

    const notifs = [];
    const now = new Date();
    const stepMs = Math.max(5, cfg.intervalMin || 15) * 60000;
    let t = now.getTime() + stepMs;
    let nid = 7001;
    // Schedule up to 48 upcoming reminders inside active hours
    for (let guard = 0; guard < 180 && notifs.length < 48; guard++) {
      const dt = new Date(t);
      const hr = dt.getHours();
      if (hr >= cfg.startHour && hr <= cfg.endHour) {
        const phrase = getActiveVrPhraseText(cfg);
        notifs.push({
          id: nid++,
          title: '🕌 تذكير منارة — اذكر الله',
          body: phrase,
          channelId: 'manarah_alerts_v1',
          schedule: { at: dt, allowWhileIdle: true }
        });
      }
      t += stepMs;
    }
    if (cfg.kahf) {
      notifs.push({
        id: 7055,
        title: '📖 سورة الكهف — نور ما بين الجمعتين',
        body: 'اليوم الجمعة: لا تنسَ قراءة سورة الكهف والإكثار من الصلاة على النبي ﷺ.',
        channelId: 'manarah_alerts_v1',
        schedule: { on: { weekday: 6, hour: 10, minute: 0 }, repeats: true, allowWhileIdle: true }
      });
    }
    if (cfg.mulk) {
      notifs.push({
        id: 7056,
        title: '🌟 سورة الملك — المنجية قبل النوم',
        body: 'اقرأ سورة الملك قبل النوم لتشفع لك بإذن الله.',
        channelId: 'manarah_alerts_v1',
        schedule: { on: { hour: 22, minute: 0 }, repeats: true, allowWhileIdle: true }
      });
    }
    if (notifs.length) await LN.schedule({ notifications: notifs });
    return notifs.length;
  } catch (e) { return 0; }
}

window.saveAndStartVoiceReminder = async function() {
  const cfg = readVrConfigFromUI();
  cfg.enabled = true;
  saveVrConfig(cfg);
  startVrForegroundLoop(cfg);
  const bgCount = await scheduleVrBackgroundNotifications(cfg);
  const st = document.getElementById('vrStatusText');
  if (st) {
    st.textContent = `✅ التذكير الصوتي مفعّل كل ${cfg.intervalMin} دقيقة (من ${cfg.startHour}:00 إلى ${cfg.endHour}:00)${bgCount ? ` • تم جدولة ${bgCount} إشعار بالخلفية` : ''}`;
  }
  updateHomeSalawatUI();
  playVoiceReminderNow(cfg);
};

window.stopVoiceReminder = async function() {
  const cfg = getVrConfig();
  cfg.enabled = false;
  saveVrConfig(cfg);
  if (vrForegroundTimer) { clearInterval(vrForegroundTimer); vrForegroundTimer = null; }
  await scheduleVrBackgroundNotifications(cfg);
  const st = document.getElementById('vrStatusText');
  if (st) st.textContent = '⏹️ تم إيقاف التذكير الصوتي.';
  updateHomeSalawatUI();
};

function initVoiceReminderUI() {
  const cfg = getVrConfig();
  const g = id => document.getElementById(id);
  if (g('vrPhraseSel')) g('vrPhraseSel').value = cfg.phrase || 'صلِّ على محمد';
  if (g('vrCustomTextInp')) g('vrCustomTextInp').value = cfg.customText || '';
  if (g('vrVoiceSourceSel')) g('vrVoiceSourceSel').value = cfg.voiceSource || 'tts_deep';
  if (g('vrIntervalSel')) g('vrIntervalSel').value = String(cfg.intervalMin || 15);
  if (g('vrStartHourInp')) g('vrStartHourInp').value = String(cfg.startHour !== undefined ? cfg.startHour : 8);
  if (g('vrEndHourInp')) g('vrEndHourInp').value = String(cfg.endHour !== undefined ? cfg.endHour : 22);
  if (g('vrRateSel')) g('vrRateSel').value = String(cfg.rate || 0.95);
  if (g('vrFridayBoostChk')) g('vrFridayBoostChk').checked = cfg.fridayBoost !== false;
  if (g('vrKahfChk')) g('vrKahfChk').checked = cfg.kahf !== false;
  if (g('vrMulkChk')) g('vrMulkChk').checked = cfg.mulk !== false;
  onVrPhraseChange();
  onVrVoiceSourceChange();
  if (cfg.enabled) {
    startVrForegroundLoop(cfg);
    if (g('vrStatusText')) g('vrStatusText').textContent = `✅ مفعّل كل ${cfg.intervalMin} دقيقة (من ${cfg.startHour}:00 إلى ${cfg.endHour}:00)`;
  }
  loadVrCustomAudio().then(url => {
    if (url) {
      vrCachedAudioUrl = url;
      if (g('vrFileStatus')) g('vrFileStatus').textContent = '✅ يوجد صوت مخصص محفوظ مسبقاً';
    }
  });
}

// ---------------- 5. HOME QUICK SALAWAT COUNTER ----------------
function getHomeSalawatState() {
  const today = getTodayDateKeyStr();
  try {
    const s = JSON.parse(localStorage.getItem('manarah_home_salawat') || 'null');
    if (s && s.date === today) return s;
  } catch (e) {}
  return { date: today, count: 0 };
}
function updateHomeSalawatUI() {
  const st = getHomeSalawatState();
  const vr = getVrConfig();
  const el = document.getElementById('homeSalawatCountLine');
  if (el) {
    el.textContent = `صلواتك اليوم: ${st.count.toLocaleString('ar-EG')} • التذكير الصوتي: ${vr.enabled ? `مفعّل (كل ${vr.intervalMin} د)` : 'غير مفعّل'}`;
  }
}
window.incrementHomeSalawat = function() {
  const st = getHomeSalawatState();
  st.count++;
  localStorage.setItem('manarah_home_salawat', JSON.stringify(st));
  if (navigator.vibrate) navigator.vibrate(20);
  if (st.count % 10 === 0) speakArabicPhrase('اللهم صلِّ وسلم على نبينا محمد');
  updateHomeSalawatUI();
};

// Boot all v9.1.5 modules cleanly
renderHifzTrackerUI();
initVoiceReminderUI();
updateHomeSalawatUI();

/* =================== V9.1.6 SMART VOICE QURAN RECITATION CHECKER (المُسمِّع الصوتي الذكي) =================== */
let vtTargetWords = []; // [{ idx, display, norm, ayahNum, status:'pending'|'correct'|'missed'|'wrong'|'hint', spokenWrong:'' }]
let vtCursor = 0;
let vtMistakes = [];
let vtRecognition = null;
let vtIsListening = false;
let vtFromHifz = false;
let vtSurahCache = {}; // { surahNum: { uthmani: [...], simple: [...] } }
let vtProcessedFinalLen = 0;
let vtLastInterimKey = '';

// Quran-aware Arabic normalizer bridging Uthmani orthography & Speech-to-Text output
function normalizeQuranForSpeech(raw) {
  let w = String(raw || '')
    .replace(/\[[a-z]+(?::\d+)?\[|\]/gi, '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06E5\u06E6\u08D3-\u08FF]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\u0621-\u064A]/g, '')
    .trim();
  // Common Uthmani -> Imla'ei phonetic equivalences
  const map = {
    'الصلوه': 'الصلاه', 'الزكوه': 'الزكاه', 'الحيوه': 'الحياه', 'مشكوه': 'مشكاه', 'الربوا': 'الربا',
    'الرحمان': 'الرحمن', 'العلمين': 'العالمين', 'العالمين': 'العالمين', 'السموت': 'السماوات',
    'السموات': 'السماوات', 'ملكي': 'مالكي', 'ملك': 'مالك', 'ذالك': 'ذلك', 'هاذا': 'هذا',
    'هاذه': 'هذه', 'هاؤلاء': 'هؤلاء', 'اولائك': 'اوليك', 'اوليك': 'اوليك', 'الشيطن': 'الشيطان',
    'ابرهيم': 'ابراهيم', 'اسمعيل': 'اسماعيل', 'اسحق': 'اسحاق', 'سليمن': 'سليمان', 'هرون': 'هارون',
    'لقمن': 'لقمان', 'القرءان': 'القران', 'ياايها': 'يايها', 'يايها': 'يايها', 'لكن': 'لاكن', 'لاكن': 'لاكن'
  };
  if (map[w]) w = map[w];
  return w;
}

function quranWordSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  // Strip leading "و" or "ال" ONLY for length >= 4 edge comparisons if close
  const m = a.length, n = b.length;
  const maxLen = Math.max(m, n);
  if (Math.abs(m - n) > Math.max(2, Math.floor(maxLen * 0.4))) return 0;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return 1 - (dp[m][n] / maxLen);
}

function isQuranWordMatch(spokenNorm, targetNorm) {
  if (!spokenNorm || !targetNorm) return false;
  if (spokenNorm === targetNorm) return true;
  if (targetNorm.length <= 2) return spokenNorm === targetNorm;
  const sim = quranWordSimilarity(spokenNorm, targetNorm);
  if (targetNorm.length <= 4) return sim >= 0.74;
  return sim >= 0.70;
}

window.openVoiceTasmeeModal = async function(surahNum, fromAyah, toAyah, fromHifz) {
  vtFromHifz = !!fromHifz;
  const sel = document.getElementById('vtSurahSel');
  if (sel && !sel.options.length) {
    sel.innerHTML = SURAHS.map((n, i) => `<option value="${i + 1}">${i + 1}. سورة ${n} (${SURAH_AYAH_COUNTS[i]} آية)</option>`).join('');
  }
  const chosenSurah = Number(surahNum) || currentSurahNum || 1;
  const totalAyahs = SURAH_AYAH_COUNTS[chosenSurah - 1] || 7;
  if (sel) sel.value = String(chosenSurah);
  if (document.getElementById('vtFromInp')) {
    document.getElementById('vtFromInp').max = String(totalAyahs);
    document.getElementById('vtFromInp').value = String(fromAyah || 1);
  }
  if (document.getElementById('vtToInp')) {
    document.getElementById('vtToInp').max = String(totalAyahs);
    document.getElementById('vtToInp').value = String(toAyah || totalAyahs);
  }
  const silSel = document.getElementById('vtSilenceSel');
  if (silSel) silSel.value = localStorage.getItem('manarah_vt_silence_sec') || '8';
  openModal('voiceTasmeeModal');
  await loadVtTargetAyahs();
};

window.closeVoiceTasmeeModal = function() {
  stopVtMic();
  closeModal('voiceTasmeeModal');
};

window.onVtSurahChange = async function() {
  const sNum = Number((document.getElementById('vtSurahSel') && document.getElementById('vtSurahSel').value) || 1);
  const total = SURAH_AYAH_COUNTS[sNum - 1] || 7;
  const fEl = document.getElementById('vtFromInp');
  const tEl = document.getElementById('vtToInp');
  if (fEl) { fEl.max = String(total); fEl.value = '1'; }
  if (tEl) { tEl.max = String(total); tEl.value = String(total); }
  await loadVtTargetAyahs();
};

window.loadVtTargetAyahs = async function() {
  stopVtMic();
  const sNum = Number((document.getElementById('vtSurahSel') && document.getElementById('vtSurahSel').value) || 1);
  const total = SURAH_AYAH_COUNTS[sNum - 1] || 7;
  const from = Math.max(1, Math.min(total, Number((document.getElementById('vtFromInp') && document.getElementById('vtFromInp').value) || 1)));
  const to = Math.max(from, Math.min(total, Number((document.getElementById('vtToInp') && document.getElementById('vtToInp').value) || from)));
  const box = document.getElementById('vtWordsBox');
  if (box) box.innerHTML = '<div class="loader">⏳ جاري تجهيز نص الآيات للتسميع الصوتي...</div>';

  try {
    if (!vtSurahCache[sNum]) {
      const [rUth, rSimp] = await Promise.all([
        fetch(`https://api.alquran.cloud/v1/surah/${sNum}/quran-uthmani`).then(r => r.json()),
        fetch(`https://api.alquran.cloud/v1/surah/${sNum}/quran-simple-clean`).then(r => r.json()).catch(() => null)
      ]);
      vtSurahCache[sNum] = {
        uthmani: (rUth && rUth.data && rUth.data.ayahs) || [],
        simple: (rSimp && rSimp.data && rSimp.data.ayahs) || []
      };
    }
    const { uthmani, simple } = vtSurahCache[sNum];
    const stripBasmala = (txt, aNum) => {
      if (sNum === 1 || sNum === 9 || aNum !== 1) return txt;
      return txt
        .replace(/^بِسْمِ\s+ٱللَّهِ\s+ٱلرَّحْمَٰنِ\s+ٱلرَّحِيمِ\s*/, '')
        .replace(/^بسم\s+الله\s+الرحمن\s+الرحيم\s*/, '');
    };

    vtTargetWords = [];
    for (let i = from - 1; i < to && i < uthmani.length; i++) {
      const aNum = uthmani[i].numberInSurah;
      const uthTxt = stripBasmala(uthmani[i].text || '', aNum).trim();
      const simpTxt = (simple[i] ? stripBasmala(simple[i].text || '', aNum).trim() : '');
      const uWords = uthTxt.split(/\s+/).filter(Boolean);
      const sWords = simpTxt ? simpTxt.split(/\s+/).filter(Boolean) : [];
      for (let wi = 0; wi < uWords.length; wi++) {
        const disp = uWords[wi];
        const cleanBase = (sWords.length === uWords.length ? sWords[wi] : disp);
        const norm = normalizeQuranForSpeech(cleanBase) || normalizeQuranForSpeech(disp);
        if (!norm) continue;
        vtTargetWords.push({
          idx: vtTargetWords.length,
          display: disp,
          norm,
          altNorm: normalizeQuranForSpeech(disp),
          ayahNum: aNum,
          isAyahEnd: wi === uWords.length - 1,
          status: 'pending',
          spokenWrong: ''
        });
      }
    }
    resetVtSession();
  } catch (e) {
    if (box) box.innerHTML = '<div class="loader">⚠️ تعذّر تحميل نص السورة — تأكد من اتصال الإنترنت ثم أعد المحاولة.</div>';
  }
};

window.resetVtSession = function() {
  stopVtMic();
  clearTimeout(vtFinishTimer);
  vtCursor = 0;
  vtMistakes = [];
  vtRewindPos = -1;
  vtProcessedFinalLen = 0;
  vtLastInterimKey = '';
  vtTargetWords.forEach(w => { w.status = 'pending'; w.spokenWrong = ''; });
  const cb = document.getElementById('vtCompleteBanner');
  if (cb) cb.style.display = 'none';
  const hl = document.getElementById('vtHeardLine');
  if (hl) { hl.style.display = 'none'; hl.textContent = ''; }
  renderVtWordsCanvas();
  renderVtStatsAndMistakes();
};

window.renderVtWordsCanvas = function() {
  const box = document.getElementById('vtWordsBox');
  if (!box) return;
  if (!vtTargetWords.length) {
    box.innerHTML = '<div class="meta" style="text-align:center;">اختر السورة ونطاق الآيات للبدء.</div>';
    return;
  }
  const hideMode = document.getElementById('vtHideWordsChk') ? document.getElementById('vtHideWordsChk').checked : true;
  box.innerHTML = vtTargetWords.map((w, i) => {
    const isCur = i === vtCursor;
    let cls = 'vt-word';
    if (w.status === 'correct') cls += ' correct-w';
    else if (w.status === 'missed') cls += ' missed-w';
    else if (w.status === 'wrong') cls += ' wrong-w';
    else if (w.status === 'hint') cls += ' hint-w';
    else if (hideMode) cls += ' hidden-w';
    if (isCur) cls += ' current-w';
    const endBadge = w.isAyahEnd ? ` <span class="ayah-num">${w.ayahNum}</span> ` : ' ';
    return `<span class="${cls}" id="vtW_${i}" onclick="revealSingleVtWord(${i})">${w.display}</span>${endBadge}`;
  }).join('');

  const curEl = document.getElementById('vtW_' + vtCursor);
  if (curEl) curEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

window.revealSingleVtWord = function(i) {
  const w = vtTargetWords[i];
  if (!w || w.status !== 'pending') return;
  w.status = 'hint';
  renderVtWordsCanvas();
};

function renderVtStatsAndMistakes() {
  const total = vtTargetWords.length;
  const correct = vtTargetWords.filter(w => w.status === 'correct').length;
  const missedOrWrong = vtMistakes.length;
  const attempted = Math.max(1, correct + missedOrWrong);
  const acc = Math.max(0, Math.min(100, Math.round((correct / attempted) * 100)));

  if (document.getElementById('vtProgressBadge')) document.getElementById('vtProgressBadge').textContent = `📍 الكلمات: ${Math.min(vtCursor, total)} / ${total}`;
  if (document.getElementById('vtCorrectBadge')) document.getElementById('vtCorrectBadge').textContent = `✅ صحيح: ${correct}`;
  if (document.getElementById('vtMistakeBadge')) document.getElementById('vtMistakeBadge').textContent = `❌ أخطاء/نسيان: ${missedOrWrong}`;
  if (document.getElementById('vtAccBadge')) document.getElementById('vtAccBadge').textContent = `🎯 الدقة: ${total ? acc : 100}%`;

  const mBox = document.getElementById('vtMistakesLogBox');
  if (mBox) {
    if (!vtMistakes.length) {
      mBox.style.display = 'none';
    } else {
      mBox.style.display = 'block';
      mBox.innerHTML = `<div class="tool-box" style="box-shadow:none;padding:9px 12px;border-color:#DC2626;">
        <strong style="color:#DC2626;font-size:0.84rem;display:block;margin-bottom:5px;">⚠️ تنبيهات الأخطاء والتصحيح (${vtMistakes.length}):</strong>
        <div style="display:flex;flex-direction:column;gap:4px;max-height:125px;overflow-y:auto;font-size:0.81rem;">
          ${vtMistakes.slice(0, 12).map(m => `
            <div style="background:var(--bg);padding:5px 8px;border-radius:8px;border-right:3px solid ${m.type === 'missed' ? '#D97706' : '#DC2626'};">
              ${m.type === 'missed'
                ? `🔸 <strong>نسيت كلمة (آية ${m.ayahNum}):</strong> الصواب <strong>«${m.expected}»</strong>`
                : `❌ <strong>خطأ (آية ${m.ayahNum}):</strong> قلتَ «${m.spoken}» ← الصواب <strong style="color:#059669;">«${m.expected}»</strong>`}
            </div>
          `).join('')}
        </div>
      </div>`;
    }
  }
}

function finishVtSession() {
  stopVtMic();
  const total = vtTargetWords.length;
  const correct = vtTargetWords.filter(w => w.status === 'correct').length;
  const acc = Math.max(0, Math.min(100, Math.round((correct / Math.max(1, correct + vtMistakes.length)) * 100)));
  const banner = document.getElementById('vtCompleteBanner');
  if (banner) {
    const grade = acc >= 92 ? '🏆 ما شاء الله! تسميع متقن وممتاز جداً' : (acc >= 75 ? '🌟 أحسنت! حفظ جيد — راجع الكلمات المعلّمة بالأحمر' : '💪 بداية طيبة — أعد التسميع مرة أخرى لتثبيت الحفظ');
    banner.style.display = 'block';
    banner.innerHTML = `
      <div style="font-weight:800;font-size:0.98rem;color:var(--gold);margin-bottom:6px;">${grade}</div>
      <div class="meta" style="margin-bottom:10px;">نسبة الدقة: <strong>${acc}%</strong> • كلمات صحيحة: ${correct}/${total} • تنبيهات: ${vtMistakes.length}</div>
      <div class="card-actions" style="justify-content:center;">
        ${vtFromHifz ? `<button type="button" class="btn btn-gold btn-sm" onclick="completeTodayHifzChunk();closeVoiceTasmeeModal()">✅ اعتماد حفظ ورد اليوم في المتابع</button>` : ''}
        <button type="button" class="btn btn-outline btn-sm" onclick="resetVtSession()">🔄 تسميع مرة أخرى</button>
      </div>`;
  }
  if (navigator.vibrate) navigator.vibrate([50, 40, 90]);
  speakArabicPhrase(`أحسنت، أنهيت التسميع بدقة ${acc} في المائة`);
}

function matchSingleTarget(spokenNorm, targetObj) {
  return isQuranWordMatch(spokenNorm, targetObj.norm) || (targetObj.altNorm && isQuranWordMatch(spokenNorm, targetObj.altNorm));
}

let vtRewindPos = -1;
let vtFinishTimer = null;

function getVtRewindWindowStart() {
  if (vtCursor <= 0 || !vtTargetWords.length) return 0;
  const curAyah = vtTargetWords[Math.min(vtCursor, vtTargetWords.length - 1)].ayahNum;
  let startIdx = Math.max(0, vtCursor - 28);
  for (let i = vtCursor - 1; i >= startIdx; i--) {
    if (vtTargetWords[i].ayahNum < curAyah - 1) return i + 1;
  }
  return startIdx;
}

function findVtBacktrackMatch(spNorm, nextSpNorm) {
  const winStart = getVtRewindWindowStart();
  for (let i = winStart; i < vtCursor; i++) {
    if (matchSingleTarget(spNorm, vtTargetWords[i])) {
      const isAyahStart = (i === 0 || vtTargetWords[i - 1].ayahNum !== vtTargetWords[i].ayahNum);
      const nextMatches = nextSpNorm && (i + 1 < vtTargetWords.length) && matchSingleTarget(nextSpNorm, vtTargetWords[i + 1]);
      if (isAyahStart || nextMatches || (vtCursor - i <= 5)) return i;
    }
  }
  return -1;
}

function scheduleVtSafeFinish() {
  clearTimeout(vtFinishTimer);
  vtFinishTimer = setTimeout(() => {
    if (vtCursor >= vtTargetWords.length && vtTargetWords.length > 0) finishVtSession();
  }, 1100);
}

function processSpokenTokensIntoVt(spokenTokens, isFinal) {
  if (!vtTargetWords.length || vtCursor >= vtTargetWords.length || !spokenTokens.length) return 0;
  if (Date.now() < vtSpeakingLockUntil) return 0;
  vtTouchActivity();

  const autoPrompt = document.getElementById('vtAutoPromptChk') ? document.getElementById('vtAutoPromptChk').checked : true;
  let changed = false;
  let consumed = 0;

  for (let ti = 0; ti < spokenTokens.length && vtCursor < vtTargetWords.length; ti++) {
    const rawTok = spokenTokens[ti];
    const spNorm = normalizeQuranForSpeech(rawTok);
    const nextSpNorm = (ti + 1 < spokenTokens.length) ? normalizeQuranForSpeech(spokenTokens[ti + 1]) : '';
    if (!spNorm) { consumed = ti + 1; continue; }

    // 1) Active Ayah-Restart Rewind Tracking (user repeating ayah from beginning to remember)
    if (vtRewindPos >= 0 && vtRewindPos < vtCursor) {
      if (matchSingleTarget(spNorm, vtTargetWords[vtRewindPos])) {
        vtRewindPos++;
        if (vtRewindPos >= vtCursor) vtRewindPos = -1;
        consumed = ti + 1;
        if (typeof updateVtSilenceBadge === 'function') updateVtSilenceBadge();
        continue;
      } else if (matchSingleTarget(spNorm, vtTargetWords[vtCursor])) {
        vtRewindPos = -1;
      } else if (vtRewindPos + 1 < vtCursor && matchSingleTarget(spNorm, vtTargetWords[vtRewindPos + 1])) {
        vtRewindPos += 2;
        if (vtRewindPos >= vtCursor) vtRewindPos = -1;
        consumed = ti + 1;
        if (typeof updateVtSilenceBadge === 'function') updateVtSilenceBadge();
        continue;
      } else {
        vtRewindPos = -1;
      }
    }

    // 2) Exact / fuzzy match at current cursor
    if (matchSingleTarget(spNorm, vtTargetWords[vtCursor])) {
      vtTargetWords[vtCursor].status = 'correct';
      vtCursor++; vtLastAutoHintCursor = -1; vtRewindPos = -1;
      consumed = ti + 1; changed = true; continue;
    }

    // 3) Compound word match
    if (vtCursor + 1 < vtTargetWords.length && isQuranWordMatch(spNorm, vtTargetWords[vtCursor].norm + vtTargetWords[vtCursor + 1].norm)) {
      vtTargetWords[vtCursor].status = 'correct'; vtTargetWords[vtCursor + 1].status = 'correct';
      vtCursor += 2; vtLastAutoHintCursor = -1; vtRewindPos = -1;
      consumed = ti + 1; changed = true; continue;
    }
    if (nextSpNorm && matchSingleTarget(spNorm + nextSpNorm, vtTargetWords[vtCursor])) {
      vtTargetWords[vtCursor].status = 'correct';
      vtCursor++; ti++; vtLastAutoHintCursor = -1; vtRewindPos = -1;
      consumed = ti + 1; changed = true; continue;
    }

    // 4) Detect user restarting the current/previous ayah from the beginning
    const backIdx = findVtBacktrackMatch(spNorm, nextSpNorm);
    if (backIdx >= 0) {
      vtRewindPos = (backIdx + 1 < vtCursor) ? (backIdx + 1) : -1;
      consumed = ti + 1;
      if (typeof updateVtSilenceBadge === 'function') updateVtSilenceBadge();
      continue;
    }

    // On unstable interim results, never jump ahead or mark mistakes
    if (!isFinal) break;

    // 5) Strict Final-Only Lookahead (max 2 skipped words, requires 2 consecutive matching words)
    let foundAhead = -1;
    for (let k = 1; k <= 2 && vtCursor + k < vtTargetWords.length; k++) {
      if (matchSingleTarget(spNorm, vtTargetWords[vtCursor + k])) {
        const hasPairConfirm = nextSpNorm && (vtCursor + k + 1 < vtTargetWords.length) && matchSingleTarget(nextSpNorm, vtTargetWords[vtCursor + k + 1]);
        const isExactLastWord = (vtCursor + k === vtTargetWords.length - 1) && vtTargetWords[vtCursor + k].norm.length >= 4 && spNorm === vtTargetWords[vtCursor + k].norm;
        if (hasPairConfirm || isExactLastWord) { foundAhead = k; break; }
      }
    }
    if (foundAhead > 0) {
      for (let m = 0; m < foundAhead; m++) {
        const missedW = vtTargetWords[vtCursor + m];
        missedW.status = 'missed';
        vtMistakes.unshift({ type: 'missed', expected: missedW.display, ayahNum: missedW.ayahNum });
      }
      vtTargetWords[vtCursor + foundAhead].status = 'correct';
      vtCursor += foundAhead + 1; vtLastAutoHintCursor = -1; vtRewindPos = -1;
      consumed = ti + 1; changed = true;
      if (navigator.vibrate) navigator.vibrate(40);
      continue;
    }

    // 6) Final transcript mismatch -> genuine error on current word
    consumed = ti + 1;
    if (spNorm.length >= 3) {
      const curW = vtTargetWords[vtCursor];
      if (curW.status !== 'wrong' || curW.spokenWrong !== rawTok) {
        curW.status = 'wrong';
        curW.spokenWrong = rawTok;
        vtMistakes.unshift({ type: 'wrong', spoken: rawTok, expected: curW.display, ayahNum: curW.ayahNum });
        changed = true;
        if (navigator.vibrate) navigator.vibrate([55, 30, 55]);
        if (autoPrompt) {
          vtSpeakingLockUntil = Date.now() + 2500;
          speakArabicPhrase('الصواب ' + curW.display, { rate: 0.9 }).finally(() => { vtSpeakingLockUntil = Date.now() + 450; vtTouchActivity(); });
        }
      }
    }
  }

  if (changed) {
    renderVtWordsCanvas();
    renderVtStatsAndMistakes();
    if (vtCursor >= vtTargetWords.length) scheduleVtSafeFinish();
  }
  return consumed;
}

function processSpokenWordsIntoVt(rawText, isFinal) {
  const toks = String(rawText || '').trim().split(/\s+/).filter(Boolean);
  return processSpokenTokensIntoVt(toks, isFinal);
}

window.giveVtHint = function(isAuto) {
  if (!vtTargetWords.length || vtCursor >= vtTargetWords.length) return;
  const curW = vtTargetWords[vtCursor];
  curW.status = 'hint';
  renderVtWordsCanvas();
  vtTouchActivity();
  if (!isAuto || !document.getElementById('vtAutoPromptChk') || document.getElementById('vtAutoPromptChk').checked) {
    vtSpeakingLockUntil = Date.now() + 2400;
    speakArabicPhrase(curW.display, { rate: 0.9 }).finally(() => { vtSpeakingLockUntil = Date.now() + 450; vtTouchActivity(); });
  }
};

window.skipVtCurrentWord = function() {
  if (!vtTargetWords.length || vtCursor >= vtTargetWords.length) return;
  const curW = vtTargetWords[vtCursor];
  if (curW.status === 'pending' || curW.status === 'hint') {
    curW.status = 'missed';
    vtMistakes.unshift({ type: 'missed', expected: curW.display, ayahNum: curW.ayahNum });
  }
  vtCursor++;
  renderVtWordsCanvas();
  renderVtStatsAndMistakes();
  if (vtCursor >= vtTargetWords.length) finishVtSession();
};

let vtManualLastText = '';
let vtManualDebounce = null;
let vtNativeListeners = [];
let vtLastPartialProcessed = '';

window.onVtLiveDictationInput = function(el) {
  if (!el || !vtTargetWords.length) return;
  const fullVal = String(el.value || '');
  // Extract only the newly spoken suffix since last processed chunk
  const newlyAdded = fullVal.startsWith(vtManualLastText) ? fullVal.slice(vtManualLastText.length) : fullVal;
  if (!newlyAdded.trim()) return;

  // Immediately highlight matches as user speaks
  const hl = document.getElementById('vtHeardLine');
  if (hl) { hl.style.display = 'block'; hl.textContent = '🎙️ كلامك: ' + newlyAdded.trim(); }

  // If user finished a word (ends with space/newline), process live match right away
  if (/[\s\n]$/.test(newlyAdded)) {
    processSpokenWordsIntoVt(newlyAdded.trim(), false);
  }
  clearTimeout(vtManualDebounce);
  vtManualDebounce = setTimeout(() => {
    const curVal = String(el.value || '');
    const chunk = curVal.startsWith(vtManualLastText) ? curVal.slice(vtManualLastText.length) : curVal;
    if (chunk.trim()) {
      vtManualLastText = curVal;
      processSpokenWordsIntoVt(chunk.trim(), true);
    }
  }, 900);
};

window.clearVtManualBox = function() {
  vtManualLastText = '';
  const inp = document.getElementById('vtManualInp');
  if (inp) inp.value = '';
};

window.checkVtManualText = function() {
  clearTimeout(vtManualDebounce);
  const inp = document.getElementById('vtManualInp');
  const txt = (inp && inp.value || '').trim();
  if (!txt) return;
  const chunk = txt.startsWith(vtManualLastText) ? txt.slice(vtManualLastText.length).trim() : txt;
  vtManualLastText = '';
  if (chunk) processSpokenWordsIntoVt(chunk, true);
  if (inp) inp.value = '';
};

function getNativeSpeechPlugin() {
  const cap = window.Capacitor;
  return (cap && cap.Plugins && cap.Plugins.SpeechRecognition) ? cap.Plugins.SpeechRecognition : null;
}

async function cleanupNativeSpeechListeners() {
  for (const h of vtNativeListeners) {
    try { if (h && typeof h.remove === 'function') await h.remove(); } catch (e) {}
  }
  vtNativeListeners = [];
}


let vtSilenceTickId = null;
let vtLastActivityMs = 0;
let vtSpeakingLockUntil = 0;
let vtLastAutoHintCursor = -1;

function getVtSilenceLimitSec() {
  const el = document.getElementById('vtSilenceSel');
  return Math.max(0, Number((el && el.value) || localStorage.getItem('manarah_vt_silence_sec') || 8) || 0);
}
window.onVtSilenceChange = function() {
  localStorage.setItem('manarah_vt_silence_sec', String(getVtSilenceLimitSec()));
  vtTouchActivity();
  updateVtSilenceBadge();
};
window.setVtFullSurah = function() {
  const sNum = Number((document.getElementById('vtSurahSel') && document.getElementById('vtSurahSel').value) || 1);
  const total = SURAH_AYAH_COUNTS[sNum - 1] || 7;
  if (document.getElementById('vtFromInp')) document.getElementById('vtFromInp').value = '1';
  if (document.getElementById('vtToInp')) document.getElementById('vtToInp').value = String(total);
  loadVtTargetAyahs();
};
function vtTouchActivity() { vtLastActivityMs = Date.now(); }
function stopVtSilenceWatcher() {
  if (vtSilenceTickId) { clearInterval(vtSilenceTickId); vtSilenceTickId = null; }
  const b = document.getElementById('vtSilenceBadge');
  if (b) b.style.display = 'none';
}
function updateVtSilenceBadge() {
  const b = document.getElementById('vtSilenceBadge');
  if (!b) return;
  if (!vtIsListening || vtCursor >= vtTargetWords.length) { b.style.display = 'none'; return; }
  const lim = getVtSilenceLimitSec();
  b.style.display = 'inline-block';
  if (vtRewindPos >= 0) { b.textContent = '🔁 بتعيد الآية للتثبيت — كمّل عادي...'; return; }
  if (lim === 0) { b.textContent = '🧘 وضع الصبر الكامل'; return; }
  if (Date.now() < vtSpeakingLockUntil) { b.textContent = '🔊 جاري التلقين...'; return; }
  const left = Math.max(0, lim - Math.floor((Date.now() - vtLastActivityMs) / 1000));
  b.textContent = left > 0 ? `⏳ تلقين بعد ${left}ث` : '💡 جاري التلقين...';
}
function startVtSilenceWatcher() {
  stopVtSilenceWatcher();
  vtTouchActivity();
  updateVtSilenceBadge();
  vtSilenceTickId = setInterval(() => {
    if (!vtIsListening || vtCursor >= vtTargetWords.length) { stopVtSilenceWatcher(); return; }
    const lim = getVtSilenceLimitSec();
    updateVtSilenceBadge();
    if (lim <= 0) return;
    if (Date.now() < vtSpeakingLockUntil) { vtTouchActivity(); return; }
    if ((Date.now() - vtLastActivityMs) / 1000 >= lim) {
      vtTouchActivity();
      if (vtLastAutoHintCursor === vtCursor && vtCursor + 1 < vtTargetWords.length && vtTargetWords[vtCursor + 1].status === 'pending') {
        vtTargetWords[vtCursor + 1].status = 'hint';
        renderVtWordsCanvas();
        if (!document.getElementById('vtAutoPromptChk') || document.getElementById('vtAutoPromptChk').checked) {
          vtSpeakingLockUntil = Date.now() + 2600;
          speakArabicPhrase(vtTargetWords[vtCursor].display + ' ' + vtTargetWords[vtCursor + 1].display, { rate: 0.9 })
            .finally(() => { vtSpeakingLockUntil = Date.now() + 450; vtTouchActivity(); });
        }
      } else {
        vtLastAutoHintCursor = vtCursor;
        giveVtHint(true);
      }
    }
  }, 500);
}

function stopVtMic() {
  vtIsListening = false;
  stopVtSilenceWatcher();
  vtLastPartialProcessed = '';
  const nativeSR = getNativeSpeechPlugin();
  if (nativeSR) {
    try { nativeSR.stop().catch(() => {}); } catch (e) {}
    cleanupNativeSpeechListeners();
  }
  if (vtRecognition) {
    try { vtRecognition.onend = null; vtRecognition.stop(); } catch (e) {}
    vtRecognition = null;
  }
  const btn = document.getElementById('vtMicBtn');
  if (btn) { btn.classList.remove('vt-mic-live'); btn.textContent = '🎤 ابدأ التسميع بصوتك'; }
}

function openVtKeyboardMicFallback(reasonMsg) {
  stopVtMic();
  const st = document.getElementById('vtMicStatus');
  if (st) st.textContent = reasonMsg;
  const det = document.getElementById('vtFallbackDetails');
  if (det) {
    det.open = true;
    det.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const inp = document.getElementById('vtManualInp');
  if (inp) setTimeout(() => inp.focus(), 250);
}

async function startNativeAndroidSpeechRecitation() {
  const nativeSR = getNativeSpeechPlugin();
  if (!nativeSR) return false;
  const lang = (document.getElementById('vtLangSel') && document.getElementById('vtLangSel').value) || 'ar-SA';
  const st = document.getElementById('vtMicStatus');
  const btn = document.getElementById('vtMicBtn');

  try {
    const avail = await nativeSR.available();
    if (!avail || !avail.available) return false;

    const perm = await nativeSR.requestPermissions();
    if (perm && perm.speechRecognition && perm.speechRecognition !== 'granted') {
      openVtKeyboardMicFallback('⚠️ يرجى السماح بصلاحية الميكروفون للتطبيق من إعدادات الهاتف.');
      return true;
    }

    vtIsListening = true;
    vtLastPartialProcessed = '';
    startVtSilenceWatcher();
    if (btn) { btn.classList.add('vt-mic-live'); btn.textContent = '⏹️ إيقاف الاستماع (يسمعك الآن)'; }
    if (st) st.textContent = '🔴 أستمع لتلاوتك مباشرة بصوتك... اقرأ بوضوح وسيتم التصحيح فوراً.';

    await cleanupNativeSpeechListeners();

    const runOneNativeCycle = async (usePopup) => {
      if (!vtIsListening || vtCursor >= vtTargetWords.length) return;
      vtLastPartialProcessed = '';
      if (!usePopup) {
        const l1 = await nativeSR.addListener('partialResults', data => {
          if (!vtIsListening) return;
          const matches = (data && data.matches) || [];
          const txt = String(matches[0] || '').trim();
          if (!txt || txt === vtLastPartialProcessed) return;
          const hl = document.getElementById('vtHeardLine');
          if (hl) { hl.style.display = 'block'; hl.textContent = '🎙️ ما سمعه التطبيق: ' + txt; }
          const diffTxt = txt.startsWith(vtLastPartialProcessed) ? txt.slice(vtLastPartialProcessed.length).trim() : txt;
          vtLastPartialProcessed = txt;
          if (diffTxt) processSpokenWordsIntoVt(diffTxt, false);
        });
        const l2 = await nativeSR.addListener('listeningState', state => {
          if (state && state.status === 'stopped') {
            if (vtLastPartialProcessed) {
              processSpokenWordsIntoVt(vtLastPartialProcessed, true);
              vtLastPartialProcessed = '';
            }
            if (vtIsListening && vtCursor < vtTargetWords.length) {
              setTimeout(() => { if (vtIsListening) nativeSR.start({ language: lang, maxResults: 3, partialResults: true, popup: false }).catch(() => {}); }, 250);
            } else {
              stopVtMic();
            }
          }
        });
        vtNativeListeners.push(l1, l2);
        await nativeSR.start({ language: lang, maxResults: 3, partialResults: true, popup: false });
      } else {
        const res = await nativeSR.start({ language: lang, maxResults: 3, partialResults: false, popup: true, prompt: 'اقرأ الآيات بصوت واضح للتسميع' });
        const txt = (res && res.matches && res.matches[0]) ? String(res.matches[0]).trim() : '';
        if (txt) {
          const hl = document.getElementById('vtHeardLine');
          if (hl) { hl.style.display = 'block'; hl.textContent = '🎙️ ما سمعه التطبيق: ' + txt; }
          processSpokenWordsIntoVt(txt, true);
        }
        stopVtMic();
      }
    };

    try {
      await runOneNativeCycle(false);
    } catch (bgErr) {
      await cleanupNativeSpeechListeners();
      await runOneNativeCycle(true);
    }
    return true;
  } catch (e) {
    stopVtMic();
    return false;
  }
}

window.openLiveChromeTasmee = function() {
  const sNum = Number((document.getElementById('vtSurahSel') && document.getElementById('vtSurahSel').value) || currentSurahNum || 1);
  const from = Number((document.getElementById('vtFromInp') && document.getElementById('vtFromInp').value) || 1);
  const to = Number((document.getElementById('vtToInp') && document.getElementById('vtToInp').value) || 7);
  const lang = (document.getElementById('vtLangSel') && document.getElementById('vtLangSel').value) || 'ar-SA';
  const hide = (document.getElementById('vtHideWordsChk') && !document.getElementById('vtHideWordsChk').checked) ? '0' : '1';
  const prompt = (document.getElementById('vtAutoPromptChk') && !document.getElementById('vtAutoPromptChk').checked) ? '0' : '1';
  const isDark = document.body.classList.contains('dark') ? '1' : '0';
  const cs = getComputedStyle(document.documentElement);
  const primary = (cs.getPropertyValue('--primary') || '#0E3454').trim();
  const gold = (cs.getPropertyValue('--gold') || '#C89B3C').trim();

  const silenceSec = getVtSilenceLimitSec();
  const tasmeeBase = (window.MANARAH_TASMEE_HOST || 'https://manarah-quran.vercel.app/').replace(/\/+$/, '') + '/';
  const url = `${tasmeeBase}tasmee.html?surah=${sNum}&from=${from}&to=${to}&silence=${silenceSec}&lang=${encodeURIComponent(lang)}&hide=${hide}&prompt=${prompt}&dark=${isDark}&primary=${encodeURIComponent(primary)}&gold=${encodeURIComponent(gold)}`;
  const cap = window.Capacitor;
  if (cap && cap.Plugins && cap.Plugins.Browser) {
    cap.Plugins.Browser.open({ url, toolbarColor: primary.startsWith('#') ? primary : '#0E3454' });
  } else {
    window.open(url, '_blank', 'noopener');
  }
};

window.toggleVtMic = async function() {
  if (vtIsListening) {
    stopVtMic();
    if (document.getElementById('vtMicStatus')) document.getElementById('vtMicStatus').textContent = '⏹️ تم إيقاف الميكروفون — اضغط للمتابعة من حيث توقفت.';
    return;
  }
  if (!vtTargetWords.length) return;
  if (vtCursor >= vtTargetWords.length) resetVtSession();

  // 1) Try Native Android SpeechRecognizer plugin first (when running on APK v9.1.7+)
  const usedNative = await startNativeAndroidSpeechRecitation();
  if (usedNative) return;

  // 2) On ALL existing APKs (without native SpeechRecognizer plugin), open our live Chrome Custom Tab
  //    inside Manarah where Google Chrome's real-time Arabic Speech Recognition works 100% natively!
  const cap = window.Capacitor;
  const isNativeApk = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  if (isNativeApk && cap.Plugins && cap.Plugins.Browser) {
    if (document.getElementById('vtMicStatus')) {
      document.getElementById('vtMicStatus').textContent = '🎤 تم فتح المُسمِّع الصوتي المباشر (بمحرك الصوت الحي) — اضغط ✕ للعودة للتطبيق.';
    }
    window.openLiveChromeTasmee();
    return;
  }

  // 3) Direct Web Speech API (for Chrome / Web users)
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    openVtKeyboardMicFallback('💡 اضغط داخل الخانة بالأسفل ثم اضغط أيقونة الميكروفون 🎤 في لوحة المفاتيح واقرأ — سيصحّح التطبيق تلاوتك لحظياً!');
    return;
  }

  const startRecognizer = () => {
    try {
      const consumedMap = {};
      vtRecognition = new SR();
      vtRecognition.lang = (document.getElementById('vtLangSel') && document.getElementById('vtLangSel').value) || 'ar-SA';
      vtRecognition.continuous = true;
      vtRecognition.interimResults = true;
      vtRecognition.maxAlternatives = 3;

      vtRecognition.onstart = () => {
        vtIsListening = true;
        if (!vtSilenceTickId) startVtSilenceWatcher();
        const btn = document.getElementById('vtMicBtn');
        if (btn) { btn.classList.add('vt-mic-live'); btn.textContent = '⏹️ إيقاف الاستماع (يسمعك الآن)'; }
        if (document.getElementById('vtMicStatus')) document.getElementById('vtMicStatus').textContent = '🔴 أستمع لتلاوتك الآن... اقرأ بوضوح وسيتم التصحيح تلقائياً.';
      };

      vtRecognition.onresult = ev => {
        if (Date.now() < vtSpeakingLockUntil) return;
        vtTouchActivity();
        let latestHeard = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          let bestTxt = (res[0] && res[0].transcript) || '';
          if (res.isFinal && vtCursor < vtTargetWords.length && res.length > 1) {
            const curNorm = vtTargetWords[vtCursor].norm;
            for (let a = 0; a < res.length; a++) {
              const altTxt = (res[a] && res[a].transcript) || '';
              const firstTok = normalizeQuranForSpeech(altTxt.trim().split(/\s+/)[0] || '');
              if (firstTok && isQuranWordMatch(firstTok, curNorm)) { bestTxt = altTxt; break; }
            }
          }
          latestHeard = bestTxt.trim();
          const allToks = bestTxt.trim().split(/\s+/).filter(Boolean);
          const prevConsumed = consumedMap[i] || 0;
          if (allToks.length <= prevConsumed) continue;
          const newSlice = allToks.slice(prevConsumed);
          if (res.isFinal) {
            consumedMap[i] = allToks.length;
            processSpokenTokensIntoVt(newSlice, true);
          } else {
            const used = processSpokenTokensIntoVt(newSlice, false);
            consumedMap[i] = prevConsumed + used;
          }
        }
        const hl = document.getElementById('vtHeardLine');
        if (hl && latestHeard) { hl.style.display = 'block'; hl.textContent = '🎙️ ما سمعه التطبيق: ' + latestHeard; }
      };

      vtRecognition.onerror = ev => {
        const err = ev && ev.error;
        if (err === 'service-not-allowed' || err === 'not-allowed') {
          openVtKeyboardMicFallback('💡 اضغط داخل الخانة بالأسفل وتكلّم عبر مايك الكيبورد 🎤 وسيتم التصحيح الفوري أثناء القراءة!');
        } else if (err === 'network') {
          stopVtMic();
          if (document.getElementById('vtMicStatus')) document.getElementById('vtMicStatus').textContent = '⚠️ التعرّف الصوتي يحتاج اتصالاً بالإنترنت — تأكد من النت وأعد المحاولة.';
        }
      };

      vtRecognition.onend = () => {
        if (vtIsListening && vtCursor < vtTargetWords.length) {
          setTimeout(() => { if (vtIsListening) startRecognizer(); }, 180);
        } else {
          stopVtMic();
        }
      };

      vtRecognition.start();
    } catch (e) {
      openVtKeyboardMicFallback('💡 اضغط داخل الخانة بالأسفل وتكلّم عبر مايك الكيبورد 🎤 وسيتم التصحيح الفوري أثناء القراءة!');
    }
  };
  startRecognizer();
};

// Sanitize any legacy OTA status messages on older APKs so "GitHub" is NEVER shown to users
(function wrapOtaStatusSanitizer() {
  const cleanBrand = str => String(str || '')
    .replace(/من GitHub Pages/gi, 'السحابية')
    .replace(/على GitHub Pages/gi, 'على خوادم منارة')
    .replace(/من GitHub/gi, 'من خوادم منارة')
    .replace(/GitHub Pages/gi, 'خوادم منارة')
    .replace(/GitHub/gi, 'منارة')
    .replace(/OTA/gi, 'التحديث السحابي');
  const origRefresh = window.refreshOtaStatusUI;
  window.refreshOtaStatusUI = function() {
    if (window.MANARAH_OTA_STATE && window.MANARAH_OTA_STATE.statusNote) {
      window.MANARAH_OTA_STATE.statusNote = cleanBrand(window.MANARAH_OTA_STATE.statusNote);
    }
    if (typeof origRefresh === 'function') origRefresh();
    const el = document.getElementById('otaStatusText');
    if (el && /github|pages|ota/i.test(el.innerHTML)) {
      el.innerHTML = cleanBrand(el.innerHTML);
    }
  };
})();

/* =================== V9.2.1 DEDICATED QURAN SUB-SCREENS + AUTHENTIC 604-PAGE MUSHAF + SPECIAL SURAH SCREENS =================== */
window.__activeQuranSubScreen = 'hub';

window.openQuranSubScreen = function(subName, titleText, opts = {}) {
  window.__activeQuranSubScreen = subName || 'hub';
  document.querySelectorAll('#tab-quran .quran-sub-panel').forEach(p => {
    p.style.display = (p.id === 'qSub_' + subName) ? 'block' : 'none';
  });
  const hdr = document.getElementById('quranSubHeader');
  const ttl = document.getElementById('quranSubHeaderTitle');
  const ext = document.getElementById('quranSubHeaderExtra');
  if (hdr) hdr.style.display = (subName === 'hub') ? 'none' : 'flex';
  if (ttl && titleText) ttl.textContent = titleText;
  if (ext) ext.innerHTML = '';

  if (subName === 'surahs') {
    if (!document.getElementById('surahList').innerHTML) renderSurahList();
    if (opts.focusSearch) {
      closeSurahReader();
      setTimeout(() => { const inp = document.getElementById('surahSearch'); if (inp) inp.focus(); }, 120);
    }
  } else if (subName === 'hifz') {
    renderHifzTrackerUI();
  } else if (subName === 'khatmah') {
    if (typeof updateKhatmahSummary === 'function') updateKhatmahSummary();
  } else if (subName === 'virtues') {
    renderQuranVirtuesScreen();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.closeQuranSubScreen = function() {
  stopMushafPageAudio();
  openQuranSubScreen('hub', 'القرآن الكريم');
};

// ---------------- AUTHENTIC 604-PAGE MUSHAF VIEWER (صفحة بصفحة — مثل المصحف الورقي المجوّد) ----------------
let currentMushafPage = Math.max(1, Math.min(604, Number(localStorage.getItem('manarah_mushaf_last_page') || '1')));
let mushafPageTajweed = localStorage.getItem('manarah_mushaf_page_tajweed') !== '0';
let mushafPageFont = Math.max(18, Math.min(38, Number(localStorage.getItem('manarah_mushaf_page_font') || '25')));
let mushafPageTheme = localStorage.getItem('manarah_mushaf_page_theme') || 'paper'; // 'paper' | 'white' | 'night'
let mushafPageCache = {};
let currentMushafPageAyahs = [];
let mpAudioPlaying = false;
let mpAudioIdx = 0;

function toArabicIndicDigits(n) {
  const d = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  return String(n).replace(/\d/g, ch => d[Number(ch)]);
}

const JUZ_NAMES_AR = [
  'الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر',
  'الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون',
  'الحادي والعشرون','الثاني والعشرون','الثالث والعشرون','الرابع والعشرون','الخامس والعشرون','السادس والعشرون','السابع والعشرون','الثامن والعشرون','التاسع والعشرون','الثلاثون'
];

function initMushafJumpSelectors() {
  const sSel = document.getElementById('mpSurahJumpSel');
  if (sSel && !sSel.options.length) {
    sSel.innerHTML = SURAHS.map((n, i) => `<option value="${i + 1}">${i + 1}. سورة ${n} (ص ${SURAH_START_PAGES[i]})</option>`).join('');
  }
  const jSel = document.getElementById('mpJuzJumpSel');
  if (jSel && !jSel.options.length) {
    jSel.innerHTML = JUZ_NAMES_AR.map((n, i) => `<option value="${i + 1}">الجزء ${n} (ص ${JUZ_START_PAGES[i]})</option>`).join('');
  }
}

function applyMushafPageStyle() {
  if (typeof window.applyMushafStylePrefs === 'function') window.applyMushafStylePrefs();
  const tjBtn = document.getElementById('mpTajweedBtn');
  const strip = document.getElementById('mpTajweedStrip');
  if (tjBtn) {
    tjBtn.className = mushafPageTajweed ? 'btn btn-sm btn-gold' : 'btn btn-sm btn-outline';
    tjBtn.textContent = mushafPageTajweed ? '🎨 تجويد ✓' : '🎨 تجويد';
  }
  if (strip) strip.style.display = mushafPageTajweed ? 'flex' : 'none';
}

window.openMushafPageScreen = function(pageNum, highlightNote) {
  window.__keepQuranSubOnSwitch = true;
  if (!document.getElementById('tab-quran').classList.contains('active')) switchTab('quran');
  initMushafJumpSelectors();
  const p = Math.max(1, Math.min(604, Number(pageNum) || currentMushafPage || 1));
  openQuranSubScreen('mushaf', `📖 المصحف — صفحة ${p}`);
  const hdrExt = document.getElementById('quranSubHeaderExtra');
  if (hdrExt) hdrExt.innerHTML = '<button type="button" class="btn btn-sm btn-gold" onclick="openMushafStyleStudio()">🎨 أشكال</button>';
  const hb = document.getElementById('mpPageHighlightBanner');
  if (hb) {
    if (highlightNote) { hb.style.display = 'block'; hb.textContent = '🎯 ' + highlightNote; }
    else hb.style.display = 'none';
  }
  loadMushafPage(p);
};

window.openMushafRubScreen = async function(rubNum, highlightNote) {
  const r = Math.max(1, Math.min(240, Number(rubNum) || 1));
  window.__keepQuranSubOnSwitch = true;
  if (!document.getElementById('tab-quran').classList.contains('active')) switchTab('quran');
  initMushafJumpSelectors();
  openQuranSubScreen('mushaf', `💠 المصحف — الربع ${r}`);
  const hb = document.getElementById('mpPageHighlightBanner');
  if (hb) { hb.style.display = 'block'; hb.textContent = '🎯 ' + (highlightNote || `الربع ${r} من 240 ربعاً`); }
  const body = document.getElementById('mpPageBody');
  if (body) body.innerHTML = `<div class="loader">⏳ جاري فتح الربع ${r} في المصحف...</div>`;
  try {
    const edition = mushafPageTajweed ? 'quran-tajweed' : 'quran-uthmani';
    const res = await fetch(`https://api.alquran.cloud/v1/hizbQuarter/${r}/${edition}`).then(x => x.json());
    const ayahs = (res && res.data && res.data.ayahs) || [];
    if (!ayahs.length) throw 0;
    currentMushafPage = ayahs[0].page || currentMushafPage;
    renderMushafAyahsList(ayahs, `الربع ${r} • ص ${currentMushafPage}`);
  } catch (e) {
    const approxP = Math.max(1, Math.min(604, Math.round(((r - 1) / 240) * 604) + 1));
    loadMushafPage(approxP);
  }
};

function renderMushafAyahsList(ayahs, customStatusLabel) {
  currentMushafPageAyahs = ayahs;
  const body = document.getElementById('mpPageBody');
  if (!body) return;

  const first = ayahs[0] || {};
  const juzN = first.juz || getJuzByPage(currentMushafPage);
  const sName = (first.surah && first.surah.name) || ('سورة ' + getSurahNameByPage(currentMushafPage));
  const sNum = (first.surah && first.surah.number) || 1;

  if (document.getElementById('mpMetaJuz')) document.getElementById('mpMetaJuz').textContent = 'الجزء ' + (JUZ_NAMES_AR[juzN - 1] || juzN);
  if (document.getElementById('mpMetaPageNum')) document.getElementById('mpMetaPageNum').textContent = toArabicIndicDigits(currentMushafPage);
  if (document.getElementById('mpMetaSurah')) document.getElementById('mpMetaSurah').textContent = sName;
  if (document.getElementById('mpStatusBadge')) document.getElementById('mpStatusBadge').textContent = customStatusLabel || `صفحة ${currentMushafPage} من 604`;
  if (document.getElementById('quranSubHeaderTitle')) document.getElementById('quranSubHeaderTitle').textContent = `📖 المصحف — صفحة ${currentMushafPage}`;
  if (document.getElementById('mpPageJumpInp')) document.getElementById('mpPageJumpInp').value = String(currentMushafPage);
  if (document.getElementById('mpSurahJumpSel')) document.getElementById('mpSurahJumpSel').value = String(sNum);
  if (document.getElementById('mpJuzJumpSel')) document.getElementById('mpJuzJumpSel').value = String(juzN);

  let html = '';
  let lastSurahNum = null;
  ayahs.forEach((a, idx) => {
    const aSurah = a.surah ? a.surah.number : sNum;
    const aSurahName = a.surah ? a.surah.name : sName;
    if (a.numberInSurah === 1 && aSurah !== lastSurahNum) {
      html += `<div class="mushaf-surah-cartouche">❁ ${aSurahName} ❁</div>`;
      if (aSurah !== 1 && aSurah !== 9) {
        html += `<div style="text-align:center;font-size:0.92em;margin:4px 0 8px;color:var(--gold);font-weight:700;">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>`;
      }
    }
    lastSurahNum = aSurah;
    let txt = a.text || '';
    if (a.numberInSurah === 1 && aSurah !== 1 && aSurah !== 9) {
      txt = txt.replace(/^بِسْمِ\s+ٱللَّهِ\s+ٱلرَّحْمَٰنِ\s+ٱلرَّحِيمِ\s*/, '').replace(/^بِسۡمِ\s+ٱللَّهِ\s+ٱلرَّحۡمَـٰنِ\s+ٱلرَّحِیمِ\s*/, '');
    }
    const rendered = mushafPageTajweed ? parseTajweedToHtml(txt) : txt;
    html += `<span class="mp-ayah-inline" id="mpAy_${idx}" onclick="inspectMushafPageAyah(${idx})">${rendered}${formatMushafAyahEndBadge(a.numberInSurah)}</span> `;
  });
  body.innerHTML = html;
  applyMushafPageStyle();
}


let currentMushafMode = localStorage.getItem('manarah_mushaf_mode') || 'dar_maarifa_signature';

// 25 AUTHENTIC WORLD MUSHAF EDITIONS (Scanned + Iconic Interactive Designs + Global Qira'at)
const WORLD_MUSHAF_EDITIONS = [
  { id: 'dar_maarifa_signature', flag: '🌟', name: 'مصحف التجويد الشامي (الشكل المخصوص)', region: 'دار المعرفة الملوّن • دمشق', api: 'quran-tajweed', tajweed: true, preset: { theme: 'tajweed_dar_signature', font: 'Amiri Quran', frame: 'dar_maarifa_floral', ayahBadge: 'teal_rosette', surahHeader: 'dar_maarifa_banner', ruledLines: false, fontSize: 25, lineHeight: 2.35 } },
  { id: 'tajweed_scan', flag: '🎨', name: 'مصحف التجويد المصوّر (دار المعرفة)', region: 'نسخة مصوّرة ملونة — دمشق', scan: true, api: 'quran-tajweed', tajweed: true, preset: { theme: 'tajweed_dar_signature', font: 'Amiri Quran', frame: 'dar_maarifa_floral', ayahBadge: 'teal_rosette', surahHeader: 'dar_maarifa_banner' } },
  { id: 'madinah_scan', flag: '🇸🇦', name: 'مصحف المدينة المنورة (مصوّر)', region: 'مجمع الملك فهد — حفص', scan: true, api: 'quran-uthmani', tajweed: false, preset: { theme: 'madinah_classic', font: 'Amiri Quran', frame: 'ornate_double', ayahBadge: 'rosette_classic', surahHeader: 'classic_cartouche' } },
  { id: 'tajweed_dar_signature', name: 'مصحف التجويد الشامي (الشكل المخصوص)', tag: 'وردي × فيروزي × ذهب', bg: '#FFFFFF', text: '#141414', border: '#C23B6A', accent: '#0F766E', barBg: 'linear-gradient(90deg,#FDF2D9,#F7D7DF,#E3F6F5,#F7D7DF,#FDF2D9)', lineCol: 'rgba(15,139,141,0.16)', dark: false },
  { id: 'madinah_classic', flag: '🇸🇦', name: 'مصحف المدينة الكلاسيكي', region: 'السعودية • حفص عن عاصم', api: 'quran-uthmani', tajweed: false, preset: { theme: 'madinah_classic', font: 'Amiri Quran', frame: 'ornate_double', ayahBadge: 'rosette_classic', surahHeader: 'classic_cartouche', ruledLines: false } },
  { id: 'madinah_new', flag: '🇸🇦', name: 'مصحف المدينة الحديث 1441هـ', region: 'الطبعة الخضراء/الزرقاء الجديدة', api: 'quran-uthmani', tajweed: false, preset: { theme: 'rawda_emerald', font: 'Amiri Quran', frame: 'royal_triple', ayahBadge: 'medallion_gold', surahHeader: 'royal_solid', ruledLines: false } },
  { id: 'qatar_mushaf', flag: '🇶🇦', name: 'مصحف قطر التراثي', region: 'قطر • خط عبيدة البنكي', api: 'quran-uthmani', tajweed: false, preset: { theme: 'qatar_heritage', font: 'Amiri', frame: 'islamic_corners', ayahBadge: 'medallion_gold', surahHeader: 'gold_ribbon', ruledLines: false } },
  { id: 'kuwait_mushaf', flag: '🇰🇼', name: 'مصحف دولة الكويت', region: 'الكويت • الطبعة الزمردية', api: 'quran-uthmani', tajweed: false, preset: { theme: 'soft_mint', font: 'Scheherazade New', frame: 'ornate_double', ayahBadge: 'octagram', surahHeader: 'classic_cartouche', ruledLines: false } },
  { id: 'uae_khalifa', flag: '🇦🇪', name: 'مصحف الشيخ خليفة / الخليج', region: 'الإمارات والخليج • مذهّب', api: 'quran-uthmani', tajweed: false, preset: { theme: 'ottoman_gold', font: 'Amiri Quran', frame: 'royal_triple', ayahBadge: 'medallion_gold', surahHeader: 'gold_ribbon', ruledLines: false } },
  { id: 'shamarly_scan', flag: '🇪🇬', name: 'مصحف الشمرلي المصري (مصوّر)', region: 'مصر • الطبعة المصرية التراثية', scan: true, api: 'quran-uthmani', tajweed: false, preset: { theme: 'shammarly_vintage', font: 'Amiri', frame: 'ornate_double', ayahBadge: 'rosette_classic', surahHeader: 'dotted_heritage' } },
  { id: 'shamarly_interactive', flag: '🇪🇬', name: 'مصحف الشمرلي التفاعلي', region: 'مصر • عاجي × أخضر تراثي', api: 'quran-uthmani', tajweed: false, preset: { theme: 'shammarly_vintage', font: 'Amiri', frame: 'ornate_double', ayahBadge: 'rosette_classic', surahHeader: 'dotted_heritage', ruledLines: false } },
  { id: 'azhar_mushaf', flag: '🇪🇬', name: 'مصحف الأزهر / دار السلام', region: 'مصر • طبعة الأزهر الشريف', api: 'quran-tajweed', tajweed: true, preset: { theme: 'azhar_classic', font: 'Scheherazade New', frame: 'islamic_corners', ayahBadge: 'circle_ring', surahHeader: 'royal_solid', ruledLines: false } },
  { id: 'quds_hashemi', flag: '🇵🇸', name: 'مصحف المسجد الأقصى / الهاشمي', region: 'فلسطين والأردن • ذهبي وزيتوني', api: 'quran-uthmani', tajweed: false, preset: { theme: 'shammarly_vintage', font: 'Amiri Quran', frame: 'ottoman_arch', ayahBadge: 'octagram', surahHeader: 'gold_ribbon', ruledLines: false } },
  { id: 'damascus_mushaf', flag: '🇸🇾', name: 'المصحف الشامي الدمشقي', region: 'سوريا • خط عثمان طه', api: 'quran-uthmani', tajweed: false, preset: { theme: 'damascus_parchment', font: 'Amiri Quran', frame: 'tajweed_ribbon', ayahBadge: 'teal_rosette', surahHeader: 'dar_maarifa_banner', ruledLines: false } },
  { id: 'warsh_scan', flag: '🇲🇦', name: 'مصحف ورش — المحمدي المغربي', region: 'المغرب • برواية ورش عن نافع', scan: true, api: 'quran-uthmani', tajweed: false, preset: { theme: 'andalusi_antique', font: 'Amiri', frame: 'ottoman_arch', ayahBadge: 'diamond_badge', surahHeader: 'dotted_heritage' } },
  { id: 'warsh_algeria', flag: '🇩🇿', name: 'مصحف الجزائر (ورش الأزرق)', region: 'الجزائر • رواية ورش عن نافع', scan: true, api: 'quran-uthmani', tajweed: false, preset: { theme: 'rawda_emerald', font: 'Amiri', frame: 'islamic_corners', ayahBadge: 'octagram', surahHeader: 'classic_cartouche' } },
  { id: 'qaloon_scan', flag: '🇹🇳', name: 'مصحف قالون — التونسي/الليبي', region: 'تونس وليبيا • رواية قالون', scan: true, api: 'quran-uthmani', tajweed: false, preset: { theme: 'sky_blue', font: 'Amiri', frame: 'ornate_double', ayahBadge: 'circle_ring', surahHeader: 'classic_cartouche' } },
  { id: 'duri_sudan', flag: '🇸🇩', name: 'مصحف الدوري — السوداني', region: 'السودان وأفريقيا • رواية الدوري', scan: true, api: 'quran-uthmani', tajweed: false, preset: { theme: 'sepia_warm', font: 'Lateef', frame: 'manuscript_dots', ayahBadge: 'square_badge', surahHeader: 'dotted_heritage' } },
  { id: 'indopak_15', flag: '🇵🇰', name: 'المصحف الهندي الباكستاني (IndoPak)', region: 'باكستان والهند • 15 سطراً نستعليق', api: 'quran-uthmani', tajweed: false, preset: { theme: 'pure_white', font: 'Noto Nastaliq Urdu', frame: 'royal_triple', ayahBadge: 'circle_ring', surahHeader: 'floral_brackets', ruledLines: true, fontSize: 22, lineHeight: 2.75 } },
  { id: 'turkish_ottoman', flag: '🇹🇷', name: 'المصحف العثماني التركي (ديانت)', region: 'تركيا • خط الحافظ عثمان المذهّب', api: 'quran-uthmani', tajweed: false, preset: { theme: 'royal_navy', font: 'Amiri Quran', frame: 'ottoman_arch', ayahBadge: 'medallion_gold', surahHeader: 'royal_solid', ruledLines: false } },
  { id: 'indonesia_kemenag', flag: '🇮🇩', name: 'مصحف إندونيسيا وماليزيا (كيميناج)', region: 'جنوب شرق آسيا • رسم إندونيسي', api: 'quran-tajweed', tajweed: true, preset: { theme: 'soft_mint', font: 'Scheherazade New', frame: 'tajweed_ribbon', ayahBadge: 'teal_rosette', surahHeader: 'dar_maarifa_banner', ruledLines: true } },
  { id: 'persian_naskh', flag: '🇮🇷', name: 'مصحف النيريزي / النسخ المزخرف', region: 'آسيا الوسطى • نسخ كلاسيكي مزخرف', api: 'quran-uthmani', tajweed: false, preset: { theme: 'lavender_calm', font: 'Lateef', frame: 'ottoman_arch', ayahBadge: 'diamond_badge', surahHeader: 'floral_brackets', ruledLines: false } },
  { id: 'hifz_lined', flag: '🧠', name: 'مصحف التحفيظ المسطّر (15 سطراً)', region: 'مخصّص للحفظ والمراجعة والتثبيت', api: 'quran-tajweed', tajweed: true, preset: { theme: 'madinah_classic', font: 'Scheherazade New', frame: 'minimal_line', ayahBadge: 'medallion_gold', surahHeader: 'classic_cartouche', ruledLines: true, fontSize: 26, lineHeight: 2.45 } },
  { id: 'tahajjud_large', flag: '📖', name: 'مصحف التهجد والقيام (خط كبير)', region: 'مقروء بوضوح أثناء الصلاة والقيام', api: 'quran-uthmani', tajweed: false, preset: { theme: 'pure_white', font: 'Scheherazade New', frame: 'borderless', ayahBadge: 'medallion_gold', surahHeader: 'minimal_underline', ruledLines: false, fontSize: 34, lineHeight: 2.35, fontWeight: 700 } },
  { id: 'simple_modern', flag: '✍️', name: 'المصحف بالإملاء الحديث المبسّط', region: 'رسم إملائي واضح للمبتدئين والأطفال', api: 'quran-simple', tajweed: false, preset: { theme: 'sky_blue', font: 'Cairo', frame: 'soft_shadow', ayahBadge: 'western_digits', surahHeader: 'minimal_underline', ruledLines: false, fontSize: 24, lineHeight: 2.25 } },
  { id: 'night_oled', flag: '🌙', name: 'مصحف القيام الليلي (OLED)', region: 'أسود فاخر مريح للعين بالليل', api: 'quran-tajweed', tajweed: true, preset: { theme: 'oled_gold', font: 'Amiri Quran', frame: 'islamic_corners', ayahBadge: 'medallion_gold', surahHeader: 'gold_ribbon', ruledLines: false } }
];

const MUSHAF_SCAN_SOURCES = {
  madinah_scan: [
    p => `https://everyquran.com/data/quran_image/hafs_smart/${p}.png`,
    p => `https://www.mp3quran.net/api/quran/images/hafs/${String(p).padStart(3,'0')}.jpg`,
    p => `https://quranenc.com/assets/quran/pages/hafs/${p}.png`
  ],
  tajweed_scan: [
    p => `https://everyquran.com/data/quran_image/tajweed/${p}.png`,
    p => `https://www.mp3quran.net/api/quran/images/tajweed/${String(p).padStart(3,'0')}.jpg`
  ],
  warsh_scan: [
    p => `https://everyquran.com/data/quran_image/warsh/${p}.png`,
    p => `https://www.mp3quran.net/api/quran/images/warsh/${String(p).padStart(3,'0')}.jpg`
  ],
  warsh_algeria: [
    p => `https://everyquran.com/data/quran_image/warsh/${p}.png`,
    p => `https://www.mp3quran.net/api/quran/images/warsh/${String(p).padStart(3,'0')}.jpg`
  ],
  qaloon_scan: [
    p => `https://everyquran.com/data/quran_image/qaloon/${p}.png`,
    p => `https://www.mp3quran.net/api/quran/images/qaloon/${String(p).padStart(3,'0')}.jpg`
  ],
  shamarly_scan: [
    p => `https://everyquran.com/data/quran_image/shamarly/${p}.png`,
    p => `https://www.mp3quran.net/api/quran/images/shamarly/${String(p).padStart(3,'0')}.jpg`
  ],
  duri_sudan: [
    p => `https://everyquran.com/data/quran_image/douri/${p}.png`,
    p => `https://www.mp3quran.net/api/quran/images/douri/${String(p).padStart(3,'0')}.jpg`
  ]
};

function getWorldEditionById(id) {
  return WORLD_MUSHAF_EDITIONS.find(x => x.id === id) || WORLD_MUSHAF_EDITIONS[0];
}

window.switchMushafEditionMode = function(mode) {
  const ed = getWorldEditionById(mode);
  currentMushafMode = ed.id;
  localStorage.setItem('manarah_mushaf_mode', currentMushafMode);
  mushafPageTajweed = !!ed.tajweed;
  localStorage.setItem('manarah_mushaf_page_tajweed', mushafPageTajweed ? '1' : '0');

  // Apply this World Edition's signature visual styling (theme, frame, font, ayah badge, surah header)
  if (ed.preset && typeof getMushafStylePrefs === 'function') {
    const st = { ...getMushafStylePrefs(), ...ed.preset };
    saveMushafStylePrefs(st);
    applyMushafStylePrefs(st);
  }
  const sel = document.getElementById('mpEditionQuickSel');
  if (sel) sel.value = currentMushafMode;
  if (typeof renderMushafStyleStudioUI === 'function' && document.getElementById('mushafStyleModal') && document.getElementById('mushafStyleModal').classList.contains('open')) {
    renderMushafStyleStudioUI();
    showMushafStyleToast(ed.name);
  }
  loadMushafPage(currentMushafPage);
};

window.onMushafScanImgError = function(imgEl, pageNum, mode, nextTry) {
  const srcs = MUSHAF_SCAN_SOURCES[mode] || [];
  if (nextTry < srcs.length) {
    imgEl.dataset.try = String(nextTry + 1);
    imgEl.src = srcs[nextTry](pageNum);
  } else {
    const wrap = imgEl.parentElement;
    if (wrap) {
      wrap.innerHTML = (window.__lastDigitalMushafHtml || '');
    }
  }
};

window.loadMushafPage = async function(pageNum) {
  const p = Math.max(1, Math.min(604, Number(pageNum) || 1));
  currentMushafPage = p;
  localStorage.setItem('manarah_mushaf_last_page', String(p));
  stopMushafPageAudio();

  const edObj = getWorldEditionById(currentMushafMode);
  const selEl = document.getElementById('mpEditionQuickSel');
  if (selEl && selEl.value !== currentMushafMode) selEl.value = currentMushafMode;
  const edition = edObj.api || (mushafPageTajweed ? 'quran-tajweed' : 'quran-uthmani');
  const cacheKey = `${p}_${edition}`;
  const body = document.getElementById('mpPageBody');
  const strip = document.getElementById('mpTajweedStrip');
  if (strip) strip.style.display = (!edObj.scan && edition === 'quran-tajweed') ? 'flex' : 'none';
  if (mushafPageCache[cacheKey]) {
    renderMushafAyahsList(mushafPageCache[cacheKey]);
    if (MUSHAF_SCAN_SOURCES[currentMushafMode]) {
      window.__lastDigitalMushafHtml = body ? body.innerHTML : '';
      const srcs = MUSHAF_SCAN_SOURCES[currentMushafMode];
      if (body) body.innerHTML = `<img class="mushaf-scan-img" src="${srcs[0](p)}" data-try="1" alt="صفحة ${p}" onerror="onMushafScanImgError(this, ${p}, '${currentMushafMode}', Number(this.dataset.try||1))" />`;
    }
    return;
  }
  if (body) body.innerHTML = `<div class="loader">⏳ جاري فتح صفحة ${p} من المصحف الشريف...</div>`;
  try {
    const res = await fetch(`https://api.alquran.cloud/v1/page/${p}/${edition}`).then(r => r.json());
    const ayahs = (res && res.data && res.data.ayahs) || [];
    if (!ayahs.length) throw 0;
    mushafPageCache[cacheKey] = ayahs;
    renderMushafAyahsList(ayahs);
    if (MUSHAF_SCAN_SOURCES[currentMushafMode]) {
      window.__lastDigitalMushafHtml = body ? body.innerHTML : '';
      const srcs = MUSHAF_SCAN_SOURCES[currentMushafMode];
      if (body) body.innerHTML = `<img class="mushaf-scan-img" src="${srcs[0](p)}" data-try="1" alt="صفحة ${p}" onerror="onMushafScanImgError(this, ${p}, '${currentMushafMode}', Number(this.dataset.try||1))" />`;
    }
    // Quietly prefetch next page for instant flip!
    if (p < 604 && !mushafPageCache[`${p + 1}_${edition}`]) {
      fetch(`https://api.alquran.cloud/v1/page/${p + 1}/${edition}`).then(r => r.json()).then(d => {
        if (d && d.data && d.data.ayahs) mushafPageCache[`${p + 1}_${edition}`] = d.data.ayahs;
      }).catch(() => {});
    }
  } catch (e) {
    if (body) body.innerHTML = `<div class="loader">⚠️ تعذّر تحميل صفحة ${p} — تأكد من اتصال الإنترنت ثم أعد المحاولة.</div>`;
  }
};

window.flipMushafPage = function(delta) {
  const next = Math.max(1, Math.min(604, currentMushafPage + delta));
  const hb = document.getElementById('mpPageHighlightBanner');
  if (hb) hb.style.display = 'none';
  loadMushafPage(next);
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
window.jumpMushafToSurah = function(sNum) { loadMushafPage(SURAH_START_PAGES[(sNum || 1) - 1] || 1); };
window.jumpMushafToJuz = function(jNum) { loadMushafPage(JUZ_START_PAGES[(jNum || 1) - 1] || 1); };
window.changeMushafPageFont = function(d) {
  const st = getMushafStylePrefs();
  st.fontSize = Math.max(18, Math.min(42, (Number(st.fontSize) || 25) + d));
  mushafPageFont = st.fontSize;
  saveMushafStylePrefs(st);
  applyMushafStylePrefs(st);
};
window.toggleMushafPageTajweed = function() {
  mushafPageTajweed = !mushafPageTajweed;
  localStorage.setItem('manarah_mushaf_page_tajweed', mushafPageTajweed ? '1' : '0');
  loadMushafPage(currentMushafPage);
};
window.toggleMushafPagePaperTheme = function() {
  const st = getMushafStylePrefs();
  const cycle = ['madinah_classic', 'tajweed_dar', 'shammarly_vintage', 'rawda_emerald', 'sepia_warm', 'night_navy', 'oled_gold'];
  const idx = cycle.indexOf(st.theme);
  st.theme = cycle[(idx + 1) % cycle.length];
  saveMushafStylePrefs(st);
  applyMushafStylePrefs(st);
};
window.saveMushafPageBookmark = function() {
  localStorage.setItem('manarah_mushaf_last_page', String(currentMushafPage));
  saveItem('فاصل مصحف', `صفحة ${currentMushafPage} — ${getSurahNameByPage(currentMushafPage)}`, `موضع الوقف في المصحف الشريف: صفحة ${currentMushafPage} (الجزء ${getJuzByPage(currentMushafPage)})`);
};

window.openVoiceTasmeeForCurrentMushafPage = function() {
  if (!currentMushafPageAyahs.length) return openVoiceTasmeeModal();
  const first = currentMushafPageAyahs[0];
  const sNum = (first.surah && first.surah.number) || 1;
  const sameSurahAyahs = currentMushafPageAyahs.filter(a => a.surah && a.surah.number === sNum);
  const fromA = sameSurahAyahs[0] ? sameSurahAyahs[0].numberInSurah : 1;
  const toA = sameSurahAyahs[sameSurahAyahs.length - 1] ? sameSurahAyahs[sameSurahAyahs.length - 1].numberInSurah : fromA;
  openVoiceTasmeeModal(sNum, fromA, toA, false);
};

window.inspectMushafPageAyah = async function(idx) {
  const a = currentMushafPageAyahs[idx];
  if (!a) return;
  const sName = (a.surah && a.surah.name) || '';
  const cleanTxt = String(a.text || '').replace(/\[[a-z]+(?::\d+)?\[|\]/gi, '');
  document.getElementById('modalTitle').textContent = `📖 ${sName} — آية ${a.numberInSurah} (ص ${currentMushafPage})`;
  document.getElementById('modalToolbar').style.display = 'none';
  const body = document.getElementById('modalBody');
  body.innerHTML = `<div class="mushaf-frame quran-text" style="font-size:1.55rem;line-height:2.3;text-align:center;margin-bottom:12px;">${cleanTxt} <span class="ayah-num">${a.numberInSurah}</span></div>
    <div id="mpAyahTafsirOut" class="fed-box"><div class="loader">⏳ جاري جلب التفسير الميسر...</div></div>
    <div class="card-actions" style="margin-top:10px;justify-content:center;">
      <button type="button" class="btn btn-gold btn-sm" onclick="playSingleAyahAudio(${a.number})">🔊 استماع للآية</button>
      <button type="button" class="btn btn-outline btn-sm" onclick="copyText('${escapeJs(cleanTxt + ' [' + sName + ': ' + a.numberInSurah + ']')}')">📋 نسخ</button>
      <button type="button" class="btn btn-outline btn-sm" onclick="saveItem('آية', '${escapeJs(sName + ' — آية ' + a.numberInSurah)}', '${escapeJs(cleanTxt)}')">🔖 حفظ</button>
    </div>`;
  openModal('readerModal');
  try {
    const r = await fetch(`https://api.alquran.cloud/v1/ayah/${a.number}/ar.muyassar`).then(x => x.json());
    const tTxt = (r && r.data && r.data.text) || 'التفسير غير متاح حالياً.';
    const out = document.getElementById('mpAyahTafsirOut');
    if (out) out.innerHTML = `<strong style="color:var(--gold);display:block;margin-bottom:4px;">📘 التفسير الميسر:</strong><p style="line-height:1.85;">${tTxt}</p>`;
  } catch (e) {
    const out = document.getElementById('mpAyahTafsirOut');
    if (out) out.innerHTML = '<span class="meta">⚠️ تعذّر تحميل التفسير — تأكد من الإنترنت.</span>';
  }
};

window.stopMushafPageAudio = function() {
  mpAudioPlaying = false;
  const el = document.getElementById('mpPageAudioEl');
  const bar = document.getElementById('mpAudioBar');
  const btn = document.getElementById('mpPlayPageBtn');
  if (el) { el.pause(); el.onended = null; }
  if (bar) bar.style.display = 'none';
  if (btn) btn.textContent = '▶️ استماع للصفحة';
  document.querySelectorAll('.mp-ayah-inline.active-play').forEach(x => x.classList.remove('active-play'));
};

window.toggleMushafPageAudio = function() {
  if (mpAudioPlaying) return stopMushafPageAudio();
  if (!currentMushafPageAyahs.length) return;
  const el = document.getElementById('mpPageAudioEl');
  const bar = document.getElementById('mpAudioBar');
  const btn = document.getElementById('mpPlayPageBtn');
  const reciter = (document.getElementById('reciterSelect') && document.getElementById('reciterSelect').value) || 'ar.alafasy';
  if (!el) return;
  mpAudioPlaying = true;
  mpAudioIdx = 0;
  if (bar) bar.style.display = 'block';
  if (btn) btn.textContent = '⏹️ إيقاف التلاوة';

  const playNext = () => {
    if (!mpAudioPlaying || mpAudioIdx >= currentMushafPageAyahs.length) {
      stopMushafPageAudio();
      return;
    }
    const ay = currentMushafPageAyahs[mpAudioIdx];
    document.querySelectorAll('.mp-ayah-inline.active-play').forEach(x => x.classList.remove('active-play'));
    const sp = document.getElementById('mpAy_' + mpAudioIdx);
    if (sp) { sp.classList.add('active-play'); sp.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    const lbl = document.getElementById('mpAudioNowText');
    if (lbl) lbl.textContent = `🔊 يتلو: ${(ay.surah && ay.surah.name) || ''} — آية ${ay.numberInSurah}`;
    el.src = `https://cdn.islamic.network/quran/audio/128/${reciter}/${ay.number}.mp3`;
    el.onended = () => { mpAudioIdx++; playNext(); };
    el.play().catch(() => {});
  };
  playNext();
};

// Swipe Left/Right gesture on Mushaf Sheet (RTL: swipe right -> next page, swipe left -> previous page)
(function attachMushafSwipeGesture() {
  const sheet = document.getElementById('mushafPageSheet');
  if (!sheet) return;
  let sx = 0, sy = 0;
  sheet.addEventListener('touchstart', e => {
    if (e.touches && e.touches[0]) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
  }, { passive: true });
  sheet.addEventListener('touchend', e => {
    if (!e.changedTouches || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      flipMushafPage(dx > 0 ? 1 : -1);
    }
  }, { passive: true });
})();

// ---------------- DEDICATED SPECIAL SURAH SCREENS (سورة الملك / سورة الكهف / سورة يس) ----------------
const SPECIAL_SURAH_META = {
  67: {
    name: 'سورة الملك',
    ico: '🌟',
    page: 562,
    sub: 'المنجية من عذاب القبر — يُستحب قراءتها كل ليلة قبل النوم',
    virtues: [
      'عن أبي هريرة رضي الله عنه عن النبي ﷺ قال: «إن سورةً من القرآن ثلاثون آيةً شفعت لرجلٍ حتى غُفر له، وهي سورة تبارك الذي بيده الملك» [رواه الترمذي وأبو داود وصححه الألباني].',
      'عن جابر رضي الله عنه: «أن النبي ﷺ كان لا ينام حتى يقرأ ألم تنزيل وتبارك الذي بيده الملك» [رواه الترمذي وصححه الألباني].',
      'قال ابن مسعود رضي الله عنه: «هي المانعة، من قرأها في ليلة فقد أكثر وأطاب».'
    ]
  },
  18: {
    name: 'سورة الكهف',
    ico: '🕌',
    page: 293,
    sub: 'نور ما بين الجمعتين — وعصمة من فتنة الدجال',
    virtues: [
      'عن أبي سعيد الخدري رضي الله عنه أن النبي ﷺ قال: «من قرأ سورة الكهف في يوم الجمعة أضاء له من النور ما بين الجمعتين» [رواه الحاكم والبيهقي وصححه الألباني].',
      'عن أبي الدرداء رضي الله عنه أن النبي ﷺ قال: «من حفظ عشر آيات من أول سورة الكهف عُصم من الدجال» [رواه مسلم].'
    ]
  },
  36: {
    name: 'سورة يس',
    ico: '✨',
    page: 440,
    sub: 'سورة مكية عظيمة تذكّر بالتوحيد والبعث والنشور',
    virtues: [
      'سورة يس من السور المكية الجليلة التي تعالج أصول العقيدة: الوحي والرسالة، والبعث والحساب، وقدرة الله في الكون وإحياء الأرض الميتة.',
      'قال ﷺ: «اقرؤوا القرآن فإنه يأتي يوم القيامة شفيعاً لأصحابه» [رواه مسلم] — وكل حرف منه بحسنة والحسنة بعشر أمثالها.'
    ]
  }
};

window.openSpecialSurahScreen = function(surahNum) {
  const info = SPECIAL_SURAH_META[surahNum];
  if (!info) return openSurah(surahNum, SURAHS[surahNum - 1] || '');
  openQuranSubScreen('special', `${info.ico} ${info.name}`);
  const box = document.getElementById('specialSurahBox');
  if (!box) return;
  box.innerHTML = `
    <div style="font-size:2.6rem;margin-bottom:4px;">${info.ico}</div>
    <h2 style="font-size:1.25rem;color:var(--gold);margin-bottom:4px;">${info.name}</h2>
    <p class="meta" style="margin-bottom:16px;">${info.sub}</p>
    <button type="button" class="btn btn-gold special-surah-btn" onclick="openMushafPageScreen(${info.page}, '${escapeJs(info.name + ' — صفحة ' + info.page)}')">📖 قراءة ${info.name} في المصحف (ص ${info.page})</button>
    <button type="button" class="btn btn-outline special-surah-btn" onclick="document.getElementById('specialSurahVirtuePanel').style.display = document.getElementById('specialSurahVirtuePanel').style.display === 'none' ? 'block' : 'none'">✨ فضل قراءة ${info.name}</button>
    <button type="button" class="btn btn-outline special-surah-btn" onclick="openSurah(${surahNum}, '${escapeJs(SURAHS[surahNum - 1])}')">🎧 استماع وتفسير ${info.name}</button>
    <button type="button" class="btn btn-outline special-surah-btn" onclick="openVoiceTasmeeModal(${surahNum}, 1, ${SURAH_AYAH_COUNTS[surahNum - 1]})">🎤 سمّع ${info.name} بصوتك</button>
    <div id="specialSurahVirtuePanel" class="fed-box" style="display:none;text-align:right;margin-top:14px;">
      <strong style="color:var(--gold);display:block;margin-bottom:8px;">✨ فضائل ${info.name} الصحيحة:</strong>
      ${info.virtues.map(v => `<p style="font-size:0.88rem;line-height:1.9;margin-bottom:8px;">• ${v}</p>`).join('')}
    </div>
  `;
};

window.renderQuranVirtuesScreen = function() {
  const box = document.getElementById('quranVirtuesBox');
  if (!box) return;
  const virtuesList = [
    ['سورة الفاتحة', 1, '«أعظم سورة في القرآن، والسبع المثاني والقرآن العظيم، وهي رقية وشافية» [رواه البخاري].'],
    ['سورة البقرة وآل عمران', 2, '«اقرؤوا الزهراوين البقرة وسورة آل عمران فإنهما تأتيان يوم القيامة كأنهما غمامتان تحاجان عن أصحابهما» [رواه مسلم]، وفي البقرة آية الكرسي وخواتيمها.'],
    ['سورة الكهف', 18, '«من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين، ومن حفظ عشر آيات من أولها عُصم من الدجال».'],
    ['سورة الملك', 67, '«سورة ثلاثون آية شفعت لرجل حتى غفر له، وهي المانعة المنجية من عذاب القبر».'],
    ['سورة الإخلاص', 112, '«قل هو الله أحد تعدل ثلث القرآن» [رواه البخاري ومسلم].'],
    ['المعوذتان (الفلق والناس)', 113, '«ما تعوّذ متعوّذ بمثلهما» [رواه النسائي وأبو داود]، تُقرآن في الصباح والمساء وبعد الصلوات وقبل النوم.']
  ];
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
      <h2 class="section-title" style="margin:0;">🤲 دعاء ختم القرآن وفضائل السور</h2>
      <button type="button" class="btn btn-gold btn-sm" onclick="openKhatmQuranDua()">🤲 فتح دعاء ختم القرآن كاملاً</button>
    </div>
    <div class="grid">
      ${virtuesList.map(([name, num, txt]) => `
        <div class="item-card">
          <div>
            <h3 style="color:var(--gold);margin-bottom:4px;">📖 ${name}</h3>
            <p class="meta" style="font-size:0.84rem;line-height:1.75;">${txt}</p>
          </div>
          <div class="card-actions" style="margin-top:8px;">
            <button type="button" class="btn btn-sm btn-gold" onclick="openMushafPageScreen(${SURAH_START_PAGES[num - 1]})">📖 اقرأ في المصحف</button>
            <button type="button" class="btn btn-sm btn-outline" onclick="openSurah(${num}, '${escapeJs(SURAHS[num - 1])}')">🎧 استماع</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
};

/* =================== V9.2.3 MEGA MUSHAF STYLES, FRAMES & QURANIC CALLIGRAPHY STUDIO ENGINE =================== */
const MANARAH_MUSHAF_THEMES = [
  { id: 'madinah_classic', name: 'مصحف المدينة الكلاسيكي', tag: 'كريمي × ذهبي', bg: '#FCF6E7', text: '#1A1814', border: '#C89B3C', accent: '#9A6F18', barBg: 'linear-gradient(90deg,rgba(200,155,60,0.16),rgba(14,52,84,0.10),rgba(200,155,60,0.16))', lineCol: 'rgba(180,145,75,0.22)', dark: false },
  { id: 'tajweed_dar', name: 'مصحف التجويد الملون', tag: 'أبيض × عنابي مذهب', bg: '#FFFDFB', text: '#141414', border: '#B9466E', accent: '#A62D57', barBg: 'linear-gradient(90deg,rgba(185,70,110,0.16),rgba(200,155,60,0.16),rgba(185,70,110,0.16))', lineCol: 'rgba(185,70,110,0.16)', dark: false },
  { id: 'shammarly_vintage', name: 'مصحف الشمرلي المصري', tag: 'عاجي × أخضر تراثي', bg: '#F7F1D8', text: '#1C221B', border: '#2E6F4E', accent: '#1F5C3D', barBg: 'linear-gradient(90deg,rgba(46,111,78,0.18),rgba(200,155,60,0.16),rgba(46,111,78,0.18))', lineCol: 'rgba(46,111,78,0.18)', dark: false },
  { id: 'royal_navy', name: 'المصحف الملكي الكحلي', tag: 'لؤلؤي × كحلي وذهب', bg: '#F8F9FC', text: '#0F1C2E', border: '#143A5E', accent: '#C89B3C', barBg: 'linear-gradient(90deg,rgba(20,58,94,0.15),rgba(200,155,60,0.18),rgba(20,58,94,0.15))', lineCol: 'rgba(20,58,94,0.15)', dark: false },
  { id: 'rawda_emerald', name: 'مصحف الروضة الزمردي', tag: 'أخضر هادئ للعين', bg: '#EEF7F2', text: '#0F261D', border: '#147A57', accent: '#0F6B4B', barBg: 'linear-gradient(90deg,rgba(20,122,87,0.16),rgba(200,155,60,0.14),rgba(20,122,87,0.16))', lineCol: 'rgba(20,122,87,0.18)', dark: false },
  { id: 'andalusi_antique', name: 'المصحف الأندلسي التراثي', tag: 'بردي معتّق × نحاسي', bg: '#F2E5CE', text: '#2E1E12', border: '#9E582C', accent: '#8C461B', barBg: 'linear-gradient(90deg,rgba(158,88,44,0.18),rgba(200,155,60,0.18),rgba(158,88,44,0.18))', lineCol: 'rgba(158,88,44,0.20)', dark: false },
  { id: 'ottoman_gold', name: 'المصحف العثماني المذهّب', tag: 'ذهبي فاتح × بني فاخر', bg: '#FBF3DF', text: '#2A1D0D', border: '#B8860B', accent: '#8C6200', barBg: 'linear-gradient(90deg,rgba(184,134,11,0.22),rgba(140,98,0,0.12),rgba(184,134,11,0.22))', lineCol: 'rgba(184,134,11,0.22)', dark: false },
  { id: 'damascus_parchment', name: 'مصحف الشام الدمشقي', tag: 'ورق دافئ × فيروزي', bg: '#F9F4EA', text: '#1C252C', border: '#0E7490', accent: '#0E7490', barBg: 'linear-gradient(90deg,rgba(14,116,144,0.16),rgba(200,155,60,0.14),rgba(14,116,144,0.16))', lineCol: 'rgba(14,116,144,0.16)', dark: false },
  { id: 'qatar_heritage', name: 'المصحف القطري التراثي', tag: 'عنابي ملكي × عاجي', bg: '#FAF5F0', text: '#241418', border: '#8A1538', accent: '#8A1538', barBg: 'linear-gradient(90deg,rgba(138,21,56,0.15),rgba(200,155,60,0.16),rgba(138,21,56,0.15))', lineCol: 'rgba(138,21,56,0.15)', dark: false },
  { id: 'azhar_classic', name: 'مصحف الأزهر الشريف', tag: 'رملي فاتح × أزرق أزهري', bg: '#F6F2E7', text: '#17202A', border: '#1D4E89', accent: '#1D4E89', barBg: 'linear-gradient(90deg,rgba(29,78,137,0.15),rgba(200,155,60,0.16),rgba(29,78,137,0.15))', lineCol: 'rgba(29,78,137,0.15)', dark: false },
  { id: 'pure_white', name: 'المصحف الأبيض الحديث', tag: 'ناصع وواضح نهاراً', bg: '#FFFFFF', text: '#111827', border: '#CBD5E1', accent: '#0E3454', barBg: 'linear-gradient(90deg,rgba(14,52,84,0.08),rgba(200,155,60,0.12),rgba(14,52,84,0.08))', lineCol: 'rgba(100,116,139,0.16)', dark: false },
  { id: 'sepia_warm', name: 'مصحف راحة العين الدافئ', tag: 'رملي مانع للإجهاد', bg: '#EFE3CA', text: '#352718', border: '#B38951', accent: '#8F642B', barBg: 'linear-gradient(90deg,rgba(179,137,81,0.18),rgba(143,100,43,0.10),rgba(179,137,81,0.18))', lineCol: 'rgba(143,100,43,0.20)', dark: false },
  { id: 'soft_mint', name: 'مصحف النعناع الهادئ', tag: 'أخضر سماوي مريح', bg: '#EDF7F5', text: '#132A26', border: '#0F766E', accent: '#0F766E', barBg: 'linear-gradient(90deg,rgba(15,118,110,0.15),rgba(200,155,60,0.12),rgba(15,118,110,0.15))', lineCol: 'rgba(15,118,110,0.16)', dark: false },
  { id: 'lavender_calm', name: 'مصحف الخزامى الهادئ', tag: 'بنفسجي ناعم مريح', bg: '#F6F3FA', text: '#1E1630', border: '#6D28D9', accent: '#5B21B6', barBg: 'linear-gradient(90deg,rgba(109,40,217,0.14),rgba(200,155,60,0.12),rgba(109,40,217,0.14))', lineCol: 'rgba(109,40,217,0.14)', dark: false },
  { id: 'rose_blush', name: 'المصحف الوردي الناعم', tag: 'وردي هادئ وأنيق', bg: '#FDF4F6', text: '#2C151D', border: '#BE185D', accent: '#9D174D', barBg: 'linear-gradient(90deg,rgba(190,24,93,0.13),rgba(200,155,60,0.14),rgba(190,24,93,0.13))', lineCol: 'rgba(190,24,93,0.14)', dark: false },
  { id: 'sky_blue', name: 'مصحف السماء الصافية', tag: 'أزرق سماوي لطيف', bg: '#F0F7FD', text: '#0F2238', border: '#0284C7', accent: '#0369A1', barBg: 'linear-gradient(90deg,rgba(2,132,199,0.14),rgba(200,155,60,0.12),rgba(2,132,199,0.14))', lineCol: 'rgba(2,132,199,0.15)', dark: false },
  { id: 'sunset_amber', name: 'مصحف الشفق الدافئ', tag: 'كهرماني مريح للعين', bg: '#FEF6E8', text: '#2E1C0B', border: '#D97706', accent: '#B45309', barBg: 'linear-gradient(90deg,rgba(217,119,6,0.16),rgba(180,83,9,0.10),rgba(217,119,6,0.16))', lineCol: 'rgba(217,119,6,0.18)', dark: false },
  { id: 'warm_charcoal', name: 'المصحف الرمادي الليلي', tag: 'فحمي ناعم بلا وهج', bg: '#1E2229', text: '#EAECEF', border: '#D4A843', accent: '#F2C96B', barBg: 'linear-gradient(90deg,rgba(212,168,67,0.16),rgba(255,255,255,0.06),rgba(212,168,67,0.16))', lineCol: 'rgba(255,255,255,0.08)', dark: true },
  { id: 'night_navy', name: 'المصحف الليلي الكحلي', tag: 'كحلي ليلي مريح', bg: '#101B29', text: '#EFF4FA', border: '#D4A843', accent: '#F2C96B', barBg: 'linear-gradient(90deg,rgba(212,168,67,0.16),rgba(30,58,95,0.35),rgba(212,168,67,0.16))', lineCol: 'rgba(212,168,67,0.16)', dark: true },
  { id: 'night_emerald', name: 'مصحف الليل الزمردي', tag: 'أخضر داكن × ذهب', bg: '#091E17', text: '#E8F5EF', border: '#34D399', accent: '#6EE7B7', barBg: 'linear-gradient(90deg,rgba(52,211,153,0.16),rgba(200,155,60,0.14),rgba(52,211,153,0.16))', lineCol: 'rgba(52,211,153,0.14)', dark: true },
  { id: 'night_burgundy', name: 'المصحف المخملي الليلي', tag: 'عنابي داكن × ذهب', bg: '#1E0D14', text: '#F7ECEF', border: '#E5A952', accent: '#F6D365', barBg: 'linear-gradient(90deg,rgba(229,169,82,0.18),rgba(138,21,56,0.28),rgba(229,169,82,0.18))', lineCol: 'rgba(229,169,82,0.14)', dark: true },
  { id: 'dark_sepia', name: 'مصحف الخشب الداكن', tag: 'بني ليلي دافئ', bg: '#1C1611', text: '#F0E4D2', border: '#C89B3C', accent: '#E5BE67', barBg: 'linear-gradient(90deg,rgba(200,155,60,0.18),rgba(110,76,40,0.25),rgba(200,155,60,0.18))', lineCol: 'rgba(200,155,60,0.14)', dark: true },
  { id: 'deep_forest', name: 'مصحف السكينة الداكن', tag: 'رمادي مزرق هادئ', bg: '#0F172A', text: '#E2E8F0', border: '#38BDF8', accent: '#7DD3FC', barBg: 'linear-gradient(90deg,rgba(56,189,248,0.16),rgba(200,155,60,0.12),rgba(56,189,248,0.16))', lineCol: 'rgba(56,189,248,0.12)', dark: true },
  { id: 'oled_gold', name: 'المصحف الأسود الفاخر', tag: 'أسود OLED × ذهب', bg: '#050608', text: '#F5EFE0', border: '#DFB14B', accent: '#F6D365', barBg: 'linear-gradient(90deg,rgba(223,177,75,0.18),rgba(255,255,255,0.06),rgba(223,177,75,0.18))', lineCol: 'rgba(223,177,75,0.15)', dark: true }
];

const MANARAH_QURAN_FONTS = [
  { id: 'Amiri Quran', label: 'أميري قرآن (المصحف العثماني)', css: "'Amiri Quran', 'Amiri', serif" },
  { id: 'Scheherazade New', label: 'شهرزاد (نسخ قرآني واضح)', css: "'Scheherazade New', 'Amiri', serif" },
  { id: 'Amiri', label: 'أميري الكلاسيكي (المطبعة الأميرية)', css: "'Amiri', serif" },
  { id: 'Lateef', label: 'لطيف (نسخ ناعم ومريح)', css: "'Lateef', 'Amiri', serif" },
  { id: 'Harmattan', label: 'هرمتان (واضح للقراءة السريعة)', css: "'Harmattan', 'Amiri', serif" },
  { id: 'Noto Naskh Arabic', label: 'نوتو نسخ (متوازن وحديث)', css: "'Noto Naskh Arabic', serif" },
  { id: 'Markazi Text', label: 'مركزي (خط مطبعي فخم)', css: "'Markazi Text', 'Amiri', serif" },
  { id: 'Aref Ruqaa', label: 'عارف رقعة (فني تراثي)', css: "'Aref Ruqaa', 'Amiri', serif" },
  { id: 'Reem Kufi', label: 'ريم كوفي (هندسي مزخرف)', css: "'Reem Kufi', 'Cairo', sans-serif" },
  { id: 'Cairo', label: 'القاهرة (بسيط وواضح للجميع)', css: "'Cairo', sans-serif" },
  { id: 'Tajawal', label: 'تجوّل (خفيف وعصري)', css: "'Tajawal', sans-serif" },
  { id: 'Almarai', label: 'المراعي (واضح جداً للشاشات)', css: "'Almarai', sans-serif" },
  { id: 'IBM Plex Sans Arabic', label: 'IBM العربي (دقيق ومنظّم)', css: "'IBM Plex Sans Arabic', sans-serif" },
  { id: 'Alexandria', label: 'الإسكندرية (حديث وأنيق)', css: "'Alexandria', sans-serif" },
  { id: 'Readex Pro', label: 'ريدكس (مخصص للقراءة الطويلة)', css: "'Readex Pro', sans-serif" },
  { id: 'Changa', label: 'تشانجا (عريض وبارز)', css: "'Changa', sans-serif" },
  { id: 'Noto Nastaliq Urdu', label: 'نستعليق (المصحف الهندي الباكستاني)', css: "'Noto Nastaliq Urdu', 'Lateef', serif" }
];

function ensureMushafFontsLoaded() {
  if (document.getElementById('manarahQuranFontsLink')) return;
  const lnk = document.createElement('link');
  lnk.id = 'manarahQuranFontsLink';
  lnk.rel = 'stylesheet';
  lnk.href = 'https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Aref+Ruqaa:wght@400;700&family=Harmattan:wght@400;600;700&family=Lateef:wght@400;600;700&family=Markazi+Text:wght@400;600;700&family=Reem+Kufi:wght@400;600;700&family=Noto+Nastaliq+Urdu:wght@400;700&family=Scheherazade+New:wght@400;600;700&display=swap';
  document.head.appendChild(lnk);
}

function getMushafStylePrefs() {
  const def = {
    theme: 'tajweed_dar_signature',
    font: 'Amiri Quran',
    frame: 'dar_maarifa_floral',
    ayahBadge: 'teal_rosette',
    surahHeader: 'dar_maarifa_banner',
    fontSize: Number(localStorage.getItem('manarah_mushaf_page_font') || '25') || 25,
    lineHeight: 2.3,
    fontWeight: 400,
    align: 'justify',
    ruledLines: false
  };
  try {
    const saved = JSON.parse(localStorage.getItem('manarah_mushaf_style_v1') || 'null');
    return saved ? { ...def, ...saved } : def;
  } catch (e) { return def; }
}

function saveMushafStylePrefs(st) {
  try {
    localStorage.setItem('manarah_mushaf_style_v1', JSON.stringify(st));
    localStorage.setItem('manarah_mushaf_page_font', String(st.fontSize || 25));
  } catch (e) {}
}

function showMushafStyleToast(msg) {
  const el = document.getElementById('mushafStyleToast');
  if (!el) return;
  el.textContent = '✅ تم التعديل: ' + msg;
  el.style.display = 'block';
  clearTimeout(window.__msToastTimer);
  window.__msToastTimer = setTimeout(() => { el.style.display = 'none'; }, 2000);
}

function formatMushafAyahEndBadge(num) {
  const st = getMushafStylePrefs();
  const b = st.ayahBadge || 'rosette_classic';
  const arN = toArabicIndicDigits(num);
  if (b === 'teal_rosette') return `<span class="mp-ayah-end badge-teal_rosette">${arN}</span>`;
  if (b === 'western_digits') return `<span class="mp-ayah-end badge-western_digits">(${num})</span>`;
  if (b === 'octagram') return `<span class="mp-ayah-end badge-octagram">۞${arN}</span>`;
  if (b === 'plain_brackets') return `<span class="mp-ayah-end badge-plain_brackets">﴿${arN}﴾</span>`;
  if (b === 'medallion_gold') return `<span class="mp-ayah-end badge-medallion_gold">${arN}</span>`;
  if (b === 'diamond_badge') return `<span class="mp-ayah-end badge-diamond_badge">◆ ${arN} ◆</span>`;
  if (b === 'circle_ring') return `<span class="mp-ayah-end badge-circle_ring">${arN}</span>`;
  if (b === 'square_badge') return `<span class="mp-ayah-end badge-square_badge">${arN}</span>`;
  return `<span class="mp-ayah-end">﴿${arN}﴾</span>`;
}

window.applyMushafStylePrefs = function(cfg) {
  ensureMushafFontsLoaded();
  const st = cfg || getMushafStylePrefs();
  const th = MANARAH_MUSHAF_THEMES.find(x => x.id === st.theme) || MANARAH_MUSHAF_THEMES[0];
  const fn = MANARAH_QURAN_FONTS.find(x => x.id === st.font) || MANARAH_QURAN_FONTS[0];
  const fSize = Math.max(18, Math.min(44, Number(st.fontSize) || 25));
  const lHeight = Math.max(1.7, Math.min(3.1, Number(st.lineHeight) || 2.3));
  const fWeight = Number(st.fontWeight) || 400;
  const align = st.align || 'justify';
  const alignLast = align === 'justify' ? 'center' : align;
  const linePx = Math.round(fSize * lHeight);

  const ruledBg = st.ruledLines
    ? `repeating-linear-gradient(to bottom, transparent 0, transparent ${linePx - 1}px, ${th.lineCol} ${linePx - 1}px, ${th.lineCol} ${linePx}px)`
    : 'none';

  let dyn = document.getElementById('manarahMushafCustomCSS');
  if (!dyn) {
    dyn = document.createElement('style');
    dyn.id = 'manarahMushafCustomCSS';
  }
  document.head.appendChild(dyn);
  dyn.textContent = `
    .mushaf-ornate-sheet, #msLivePreviewSheet {
      background: ${th.bg} !important;
      color: ${th.text} !important;
      border-color: ${th.border} !important;
      outline-color: ${th.border} !important;
    }
    .mushaf-ornate-sheet .mp-corner { color: ${th.border} !important; }
    .mushaf-ornate-sheet .mushaf-page-meta-bar, #msLivePreviewSheet .mushaf-page-meta-bar {
      background: ${th.barBg} !important;
      border-color: ${th.border} !important;
      color: ${th.text} !important;
    }
    .mushaf-ornate-sheet .mp-page-num-pill, #msLivePreviewSheet .mp-page-num-pill {
      background: ${th.border} !important;
      color: ${th.dark ? '#101820' : '#FFFFFF'} !important;
    }
    .mushaf-ornate-sheet .mushaf-surah-cartouche {
      background: ${th.barBg} !important;
      border-color: ${th.border} !important;
      color: ${th.text} !important;
      font-family: ${fn.css} !important;
    }
    .mushaf-page-body, #msLivePreviewBody {
      font-family: ${fn.css} !important;
      font-size: ${fSize}px !important;
      line-height: ${lHeight} !important;
      font-weight: ${fWeight} !important;
      text-align: ${align} !important;
      text-align-last: ${alignLast} !important;
      color: ${th.text} !important;
      background-image: ${ruledBg} !important;
      background-size: 100% ${linePx}px !important;
    }
    .mushaf-ornate-sheet .mp-ayah-end, #msLivePreviewSheet .mp-ayah-end {
      color: ${th.accent} !important;
      border-color: ${th.border} !important;
    }
    #surahAyahs .mushaf-frame {
      background: ${th.bg} !important;
      color: ${th.text} !important;
      border-color: ${th.border} !important;
    }
    #surahAyahs .quran-text, #vtWordsBox.quran-text {
      font-family: ${fn.css} !important;
      line-height: ${lHeight} !important;
      font-weight: ${fWeight} !important;
    }
    #surahAyahs .quran-text { color: ${th.text} !important; }
  `;

  const allFrames = ['frame-dar_maarifa_floral','frame-ornate_double','frame-islamic_corners','frame-tajweed_ribbon','frame-ottoman_arch','frame-royal_triple','frame-manuscript_dots','frame-side_bars','frame-soft_shadow','frame-minimal_line','frame-borderless'];
  const allHdrs = ['shdr-dar_maarifa_banner','shdr-classic_cartouche','shdr-royal_solid','shdr-gold_ribbon','shdr-floral_brackets','shdr-dotted_heritage','shdr-minimal_underline'];

  ['mushafPageSheet', 'msLivePreviewSheet'].forEach(sid => {
    const sh = document.getElementById(sid);
    if (!sh) return;
    sh.classList.remove(...allFrames, ...allHdrs);
    sh.classList.add('frame-' + (st.frame || 'ornate_double'));
    sh.classList.add('shdr-' + (st.surahHeader || 'dar_maarifa_banner'));
    sh.classList.toggle('mp-light-ink', !th.dark);
  });

  const tBtn = document.getElementById('mpThemeToggleBtn');
  if (tBtn) tBtn.textContent = th.dark ? '🌙 ليلي' : ('📜 ' + (th.name.split(' ')[1] || 'ورقي'));
};

window.renderMushafStyleStudioUI = function() {
  const st = getMushafStylePrefs();

  const wGrid = document.getElementById('msWorldEditionsGrid');
  if (wGrid && typeof WORLD_MUSHAF_EDITIONS !== 'undefined') {
    wGrid.innerHTML = WORLD_MUSHAF_EDITIONS.map(ed => `
      <div class="ms-theme-card ${currentMushafMode === ed.id ? 'active' : ''}" onclick="switchMushafEditionMode('${ed.id}')">
        <div style="font-size:1.35rem;line-height:1.2;">${ed.flag}</div>
        <div class="ms-theme-name">${ed.name}</div>
        <div class="ms-theme-tag">${ed.region}</div>
      </div>
    `).join('');
  }

  const thGrid = document.getElementById('msThemeGrid');
  if (thGrid) {
    thGrid.innerHTML = MANARAH_MUSHAF_THEMES.map(th => `
      <div class="ms-theme-card ${st.theme === th.id ? 'active' : ''}" onclick="updateMushafStyleField('theme', '${th.id}')">
        <div class="ms-theme-swatch" style="background:${th.bg};color:${th.text};border:2.5px double ${th.border};">بِسْمِ اللَّهِ</div>
        <div class="ms-theme-name">${th.name}</div>
        <div class="ms-theme-tag">${th.tag}</div>
      </div>
    `).join('');
  }

  const fnGrid = document.getElementById('msFontGrid');
  if (fnGrid) {
    fnGrid.innerHTML = MANARAH_QURAN_FONTS.map(fn => `
      <div class="ms-font-card ${st.font === fn.id ? 'active' : ''}" onclick="updateMushafStyleField('font', '${fn.id}')">
        <div class="ms-font-sample" style="font-family:${fn.css};">بِسْمِ اللَّهِ الرَّحْمَٰنِ</div>
        <div class="ms-font-label">${fn.label}</div>
      </div>
    `).join('');
  }

  document.querySelectorAll('#msFrameChips .chip').forEach(c => c.classList.toggle('active', c.dataset.msframe === (st.frame || 'ornate_double')));
  document.querySelectorAll('#msBadgeChips .chip').forEach(c => c.classList.toggle('active', c.dataset.msbadge === (st.ayahBadge || 'rosette_classic')));
  document.querySelectorAll('#msSurahHdrChips .chip').forEach(c => c.classList.toggle('active', c.dataset.mshdr === (st.surahHeader || 'classic_cartouche')));
  document.querySelectorAll('#msWeightChips .chip').forEach(c => c.classList.toggle('active', Number(c.dataset.msw) === Number(st.fontWeight || 400)));
  document.querySelectorAll('#msAlignChips .chip').forEach(c => c.classList.toggle('active', c.dataset.msa === (st.align || 'justify')));

  const fsSl = document.getElementById('msFontSizeSlider'), fsVl = document.getElementById('msFontSizeVal');
  if (fsSl) fsSl.value = String(st.fontSize || 25);
  if (fsVl) fsVl.textContent = (st.fontSize || 25) + 'px';

  const lhSl = document.getElementById('msLineHeightSlider'), lhVl = document.getElementById('msLineHeightVal');
  if (lhSl) lhSl.value = String(st.lineHeight || 2.3);
  if (lhVl) lhVl.textContent = Number(st.lineHeight || 2.3).toFixed(2);

  const rlChk = document.getElementById('msRuledLinesChk');
  if (rlChk) rlChk.checked = !!st.ruledLines;
  const tjChk = document.getElementById('msTajweedChk');
  if (tjChk) tjChk.checked = !!mushafPageTajweed;

  const pv = document.getElementById('msLivePreviewBody');
  if (pv) {
    pv.innerHTML = `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ${formatMushafAyahEndBadge(1)} الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ${formatMushafAyahEndBadge(2)} الرَّحْمَٰنِ الرَّحِيمِ ${formatMushafAyahEndBadge(3)}`;
  }
  applyMushafStylePrefs(st);
};

window.openMushafStyleStudio = function() {
  ensureMushafFontsLoaded();
  renderMushafStyleStudioUI();
  openModal('mushafStyleModal');
};

window.updateMushafStyleField = function(key, val) {
  const st = getMushafStylePrefs();
  st[key] = val;
  saveMushafStylePrefs(st);
  applyMushafStylePrefs(st);
  renderMushafStyleStudioUI();
  if (key === 'ayahBadge' && currentMushafPageAyahs && currentMushafPageAyahs.length) {
    renderMushafAyahsList(currentMushafPageAyahs);
  }
  const labels = {
    theme: 'طبعة المصحف', font: 'الخط القرآني', frame: 'إطار المصحف',
    ayahBadge: 'شكل أرقام الآيات', surahHeader: 'زخرفة عنوان السورة',
    fontSize: 'حجم الخط', lineHeight: 'تباعد الأسطر',
    fontWeight: 'سُمك الخط', align: 'المحاذاة', ruledLines: 'سطور المصحف'
  };
  showMushafStyleToast(labels[key] || 'تم التحديث');
};

window.randomizeMushafStyle = function() {
  const st = getMushafStylePrefs();
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  st.theme = pick(MANARAH_MUSHAF_THEMES).id;
  st.font = pick(MANARAH_QURAN_FONTS).id;
  st.frame = pick(['ornate_double','islamic_corners','tajweed_ribbon','ottoman_arch','royal_triple','manuscript_dots','side_bars','soft_shadow','minimal_line']);
  st.ayahBadge = pick(['rosette_classic','medallion_gold','octagram','diamond_badge','circle_ring','square_badge','plain_brackets']);
  st.surahHeader = pick(['classic_cartouche','royal_solid','gold_ribbon','floral_brackets','dotted_heritage','minimal_underline']);
  saveMushafStylePrefs(st);
  applyMushafStylePrefs(st);
  renderMushafStyleStudioUI();
  if (currentMushafPageAyahs && currentMushafPageAyahs.length) renderMushafAyahsList(currentMushafPageAyahs);
  showMushafStyleToast('تصميم عشوائي جديد');
};

window.toggleMushafTajweedFromStudio = function(checked) {
  mushafPageTajweed = !!checked;
  localStorage.setItem('manarah_mushaf_page_tajweed', mushafPageTajweed ? '1' : '0');
  localStorage.setItem('manarah_quran_tajweed', mushafPageTajweed ? '1' : '0');
  if (typeof quranTajweedOn !== 'undefined') quranTajweedOn = mushafPageTajweed;
  if (window.__activeQuranSubScreen === 'mushaf') loadMushafPage(currentMushafPage);
  if (typeof renderCurrentSurahAyahs === 'function') renderCurrentSurahAyahs();
  applyMushafPageStyle();
  showMushafStyleToast(mushafPageTajweed ? 'تفعيل ألوان التجويد' : 'إيقاف ألوان التجويد');
};

window.resetMushafStylePrefs = function() {
  localStorage.removeItem('manarah_mushaf_style_v1');
  applyMushafStylePrefs();
  renderMushafStyleStudioUI();
  if (currentMushafPageAyahs && currentMushafPageAyahs.length) renderMushafAyahsList(currentMushafPageAyahs);
  showMushafStyleToast('استعادة الشكل الافتراضي');
};

applyMushafStylePrefs();

/* =================== V9.2.9 iOS + DESKTOP (WINDOWS/MAC/LINUX) PWA, OFFLINE SW & KEYBOARD ENGINE =================== */
(function initManarahCrossPlatformEngine() {
  const isNativeCapacitor = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  const isDesktopExe = !!window.MANARAH_DESKTOP_EXE;
  const isStandalonePwa = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || (window.navigator && window.navigator.standalone === true);
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isDesktopBrowser = !isNativeCapacitor && !isDesktopExe && !/Android|iPhone|iPad|iPod|Mobile/i.test(ua);

  let deferredInstallPrompt = null;

  // 1. Register Offline Service Worker ONLY in Web / iOS / Desktop Browsers (never interfere with Capacitor Android OTA!)
  if (!isNativeCapacitor && !isDesktopExe && 'serviceWorker' in navigator && /^https?:$/i.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // 2. Capture native 1-click install prompt (Windows / macOS / Linux Chrome & Edge + Android Chrome)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const modalBtn = document.getElementById('modalDirectInstallBtn');
    if (modalBtn) modalBtn.style.display = 'inline-flex';
    showSmartInstallBanner('prompt');
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    const b = document.getElementById('manarahInstallBanner');
    if (b) b.style.display = 'none';
    const modalBtn = document.getElementById('modalDirectInstallBtn');
    if (modalBtn) modalBtn.style.display = 'none';
  });

  function showSmartInstallBanner(mode) {
    if (isNativeCapacitor || isDesktopExe || isStandalonePwa) return;
    if (sessionStorage.getItem('manarah_install_banner_dismissed') === '1') return;
    const banner = document.getElementById('manarahInstallBanner');
    const title = document.getElementById('installBannerTitle');
    const sub = document.getElementById('installBannerSub');
    const btn = document.getElementById('installBannerActionBtn');
    if (!banner) return;

    if (mode === 'ios') {
      if (title) title.textContent = '🍎 ثبّت «منارة» على الآيفون / الآيباد مجاناً';
      if (sub) sub.textContent = 'اضغط زر المشاركة ⬆️ ← «إضافة إلى الشاشة الرئيسية» للعمل أوفلاين وبملء الشاشة';
      if (btn) btn.textContent = '📖 خطوات التثبيت';
      banner.style.display = 'flex';
    } else if (mode === 'prompt') {
      if (title) title.textContent = isDesktopBrowser ? '💻 ثبّت «منارة» كبرنامج على الكمبيوتر' : '📲 ثبّت تطبيق «منارة» على جهازك';
      if (sub) sub.textContent = 'بضغطة واحدة — يعمل أوفلاين وبملء الشاشة وبتحديث تلقائي';
      if (btn) btn.textContent = '⚡ تثبيت الآن';
      banner.style.display = 'flex';
    }
  }

  // Show iOS Safari banner smoothly after load if user is on iPhone/iPad browser and hasn't installed yet
  if (isIOS && !isStandalonePwa && !isNativeCapacitor) {
    setTimeout(() => showSmartInstallBanner('ios'), 1200);
  }

  window.openInstallAppModal = function() {
    const modalBtn = document.getElementById('modalDirectInstallBtn');
    if (modalBtn) modalBtn.style.display = deferredInstallPrompt ? 'inline-flex' : 'none';
    openModal('installAppModal');
  };

  window.dismissManarahInstallBanner = function() {
    sessionStorage.setItem('manarah_install_banner_dismissed', '1');
    const b = document.getElementById('manarahInstallBanner');
    if (b) b.style.display = 'none';
  };

  window.triggerManarahInstall = async function() {
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          dismissManarahInstallBanner();
        }
        return;
      } catch (e) {}
    }
    openInstallAppModal();
  };

  // 3. Handle PWA App Shortcut Deep-Links (?tab=quran, ?tab=mizan, ?tab=azkar, ?action=tasmee)
  try {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const actParam = params.get('action');
    if (tabParam && document.getElementById('tab-' + tabParam)) {
      setTimeout(() => {
        switchTab(tabParam);
        if (tabParam === 'quran' && params.get('mushaf') === '1' && typeof openMushafPageScreen === 'function') {
          openMushafPageScreen();
        }
      }, 150);
    } else if (actParam === 'tasmee' && typeof openVoiceTasmeeModal === 'function') {
      setTimeout(() => openVoiceTasmeeModal(), 250);
    }
  } catch (e) {}

  // 4. Desktop PC Keyboard Shortcuts (Mushaf page flipping, zoom, Escape modal close)
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;

    if (e.key === 'Escape') {
      ['courseViewerModal','installAppModal','mushafStyleModal','voiceTasmeeModal','layoutStudioModal','themeStudioModal','settingsModal','readerModal'].forEach(mid => {
        const el = document.getElementById(mid);
        if (el && el.classList.contains('open')) closeModal(mid);
      });
      if (typeof closeManarahDrawer === 'function') closeManarahDrawer();
      return;
    }

    const qTab = document.getElementById('tab-quran');
    if (qTab && qTab.classList.contains('active') && window.__activeQuranSubScreen === 'mushaf') {
      if (e.key === 'ArrowLeft') { e.preventDefault(); if (typeof flipMushafPage === 'function') flipMushafPage(1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (typeof flipMushafPage === 'function') flipMushafPage(-1); }
      else if (e.key === '+' || e.key === '=') { if (typeof changeMushafPageFont === 'function') changeMushafPageFont(2); }
      else if (e.key === '-') { if (typeof changeMushafPageFont === 'function') changeMushafPageFont(-2); }
    }
  });
})();

/* =================== V9.3.2 MEGA ACADEMY, PODCASTS ("مع مين؟"), MULTI-QUALITY SELECTOR & OFFLINE TRANSIT ENGINE =================== */
let coursesInitialized = false;
let activeAcademyMode = 'courses'; // 'courses' | 'podcasts' | 'scholars' | 'offline'
let courseFilterCat = 'all';
let courseFilterPlat = 'all';
let courseFilterScholar = 'all';
let courseFilterLevel = 'all';
let courseOnlyMine = false;
let coursesPageLimit = 24;
let currentOpenCourseIdx = -1;

// Multi-Quality Episodes state
let preferredMediaQuality = localStorage.getItem('manarah_media_quality') || 'auto';
let currentGroupedEpisodes = []; // [{ baseTitle, courseTitle, variants: [{ qKey, qLabel, kind, url, sizeMb }] }]
let currentPlayingEpIdx = -1;
let activeBlobUrls = [];

// Podcasts Filter State
let podcastFilterGuest = 'all';
let podcastFilterShow = 'all';
let podcastFilterTopic = 'all';

const OFFLINE_MEDIA_CACHE_NAME = 'manarah-offline-media-v1';
const OFFLINE_MEDIA_META_KEY = 'manarah_offline_media_v1';
const PODCAST_LISTENED_KEY = 'manarah_podcasts_done_v1';
const COURSE_LEVEL_LABELS = ['🌱 مبتدئ', '📘 متوسط', '🎓 متقدم', '🏆 شامل'];
const COURSE_MEDIA_LABELS = { avp: '🎬 فيديو + صوت + PDF', av: '🎬 فيديو وصوت', a: '🎧 صوتي', ap: '🎧 صوتي + PDF', v: '🎬 مرئي' };

function getCoursesProgressStore() {
  try { return JSON.parse(localStorage.getItem('manarah_courses_prog_v1') || '{}'); } catch (e) { return {}; }
}
function saveCoursesProgressStore(st) {
  try { localStorage.setItem('manarah_courses_prog_v1', JSON.stringify(st)); } catch (e) {}
}
function getPodcastListenedSet() {
  try { return new Set(JSON.parse(localStorage.getItem(PODCAST_LISTENED_KEY) || '[]')); } catch (e) { return new Set(); }
}
function savePodcastListenedSet(set) {
  try { localStorage.setItem(PODCAST_LISTENED_KEY, JSON.stringify(Array.from(set))); } catch (e) {}
}
function getOfflineMediaList() {
  try { return JSON.parse(localStorage.getItem(OFFLINE_MEDIA_META_KEY) || '[]'); } catch (e) { return []; }
}
function saveOfflineMediaList(arr) {
  try { localStorage.setItem(OFFLINE_MEDIA_META_KEY, JSON.stringify(arr)); } catch (e) {}
  updateOfflineVaultBadge();
}
function isMediaSavedOffline(url) {
  return getOfflineMediaList().some(x => x.url === url);
}
function updateOfflineVaultBadge() {
  const list = getOfflineMediaList();
  const cEl = document.getElementById('courseOfflineCount');
  if (cEl) cEl.textContent = String(list.length);
}
function getPlatformById(pid) {
  if (typeof MANARAH_COURSE_PLATFORMS === 'undefined') return { id: pid, name: pid, ico: '🎓', url: '', search: 'https://www.youtube.com/results?search_query={q}' };
  return MANARAH_COURSE_PLATFORMS.find(p => p.id === pid) || MANARAH_COURSE_PLATFORMS[0];
}
function getPodcastShowById(sid) {
  if (typeof MANARAH_PODCAST_SHOWS === 'undefined') return { id: sid, name: 'بودكاست', ico: '🎙️', hosts: '' };
  return MANARAH_PODCAST_SHOWS.find(x => x.id === sid) || MANARAH_PODCAST_SHOWS[0];
}

// ---------------- GLOBAL QUALITY PREFERENCE & MULTI-QUALITY VARIANT PICKER ----------------
window.setPreferredMediaQuality = function(qVal) {
  preferredMediaQuality = qVal || 'auto';
  localStorage.setItem('manarah_media_quality', preferredMediaQuality);
  ['globalMediaQualitySel', 'cvModalQualitySel'].forEach(id => {
    const el = document.getElementById(id);
    if (el && el.value !== preferredMediaQuality) el.value = preferredMediaQuality;
  });
  if (currentGroupedEpisodes.length) {
    renderGroupedEpisodesUI();
  }
};

function classifyArchiveFileQuality(f) {
  const fname = String(f.name || '');
  const lower = fname.toLowerCase();
  const fmt = String(f.format || '').toLowerCase();
  const sizeMb = f.size ? Number((Number(f.size) / 1048576).toFixed(1)) : 0;

  if (lower.endsWith('.pdf')) {
    return { qKey: 'pdf', qLabel: '📄 كتاب/ملخص PDF', kind: 'pdf', rank: 90, sizeMb };
  }
  if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.ogv') || lower.endsWith('.mkv')) {
    const isLowVid = lower.includes('.ia.mp4') || lower.endsWith('.ogv') || fmt.includes('512kb') || fmt.includes('360') || fmt.includes('240') || (sizeMb > 0 && sizeMb < 25);
    return isLowVid
      ? { qKey: 'sd_video', qLabel: '📹 فيديو متوسط', kind: 'video', rank: 20, sizeMb }
      : { qKey: 'hd_video', qLabel: '🎬 فيديو HD عالي', kind: 'video', rank: 10, sizeMb };
  }
  // Audio files: MP3 / M4A / OGG
  const isLowAudio = lower.includes('_64kb') || lower.includes('64kb') || fmt.includes('64kbps') || lower.endsWith('.ogg') || lower.endsWith('.opus');
  const isMidAudio = lower.endsWith('.m4a') || fmt.includes('vbr') || fmt.includes('96');
  if (isLowAudio) {
    return { qKey: 'saver_audio', qLabel: '📶 صوت موفّر (64k/OGG)', kind: 'audio', rank: 50, sizeMb };
  }
  if (isMidAudio) {
    return { qKey: 'hq_audio', qLabel: '🎧 صوت عالي (MP3/M4A)', kind: 'audio', rank: 35, sizeMb };
  }
  return { qKey: 'hq_audio', qLabel: '🎧 صوت عالي (MP3 128k+)', kind: 'audio', rank: 30, sizeMb };
}

function pickBestVariantForEpisode(ep, overrideKey) {
  const vs = ep.variants || [];
  if (!vs.length) return null;
  const pref = overrideKey || ep.selectedQKey || preferredMediaQuality || 'auto';
  if (pref !== 'auto') {
    const exact = vs.find(v => v.qKey === pref);
    if (exact) return exact;
    if (pref === 'saver_audio') {
      const anyAudio = vs.filter(v => v.kind === 'audio').sort((a, b) => (a.sizeMb || 999) - (b.sizeMb || 999));
      if (anyAudio.length) return anyAudio[0];
    }
    if (pref === 'hq_audio') {
      const anyAudio = vs.filter(v => v.kind === 'audio').sort((a, b) => (b.sizeMb || 0) - (a.sizeMb || 0));
      if (anyAudio.length) return anyAudio[0];
    }
    if (pref === 'hd_video' || pref === 'sd_video') {
      const anyVid = vs.filter(v => v.kind === 'video');
      if (anyVid.length) return pref === 'hd_video' ? anyVid[0] : anyVid[anyVid.length - 1];
    }
  }
  // Auto smart order: HQ audio / HD video first
  return vs[0];
}

// ---------------- 4-MODE ACADEMY SWITCHER ----------------
window.switchAcademyMode = function(mode) {
  activeAcademyMode = mode || 'courses';
  document.querySelectorAll('#academyModeTabs .chip').forEach(c => {
    c.classList.toggle('active', c.dataset.amode === activeAcademyMode);
  });
  ['courses', 'podcasts', 'scholars', 'offline'].forEach(m => {
    const el = document.getElementById('acadView_' + m);
    if (el) el.style.display = (m === activeAcademyMode) ? 'block' : 'none';
  });
  if (activeAcademyMode === 'podcasts') renderPodcastsHub();
  else if (activeAcademyMode === 'scholars') renderScholarsDirectoryView();
  else if (activeAcademyMode === 'offline') renderOfflineVaultList();
  else renderCoursesCatalog();
};

window.openPodcastsHubDirectly = function() {
  switchTab('courses');
  setTimeout(() => switchAcademyMode('podcasts'), 60);
};

// ---------------- IN-APP OFFLINE TRANSIT VAULT (خزينة المواصلات — بدون نت) ----------------
window.toggleOfflineVaultPanel = function(forceState) {
  switchAcademyMode(forceState === false ? 'courses' : 'offline');
};

window.renderOfflineVaultList = function() {
  const list = getOfflineMediaList();
  updateOfflineVaultBadge();
  const box = document.getElementById('courseOfflineVaultList');
  const stLine = document.getElementById('offlineVaultStorageLine');
  const totalMb = list.reduce((acc, x) => acc + (Number(x.sizeMb) || 0), 0);
  if (stLine) {
    stLine.textContent = list.length
      ? `محفوظ ${list.length} ملف/حلقة (${totalMb.toFixed(1)} MB) — جاهزة للتشغيل داخل منارة بدون إنترنت في المواصلات.`
      : 'لا توجد حلقات محمّلة أوفلاين بعد — افتح أي دورة أو بودكاست واختر الجودة ثم اضغط «📥 حفظ بدون نت».';
  }
  if (!box) return;
  if (!list.length) {
    box.innerHTML = '<div class="meta" style="text-align:center;padding:12px;font-size:0.84rem;">💡 افتح أي دورة أو بودكاست أو شيخ، اختر الجودة الموفّرة للمواصلات واضغط <b>📥 حفظ بدون نت</b> لتعمل معك هنا في وضع الطيران!</div>';
    return;
  }
  box.innerHTML = list.map((item, idx) => `
    <div class="course-ep-row" style="border-color:rgba(16,185,129,0.4);">
      <div style="flex:1;min-width:160px;word-break:break-word;">
        <span class="badge" style="background:rgba(16,185,129,0.16);color:#059669;font-size:0.68rem;">${item.qLabel || (item.kind === 'video' ? '🎬 فيديو أوفلاين' : '🎧 صوت أوفلاين')} • ${Number(item.sizeMb || 0).toFixed(1)} MB</span>
        <strong style="display:block;font-size:0.84rem;margin-top:2px;">${item.title}</strong>
        <div class="meta" style="font-size:0.72rem;">📚 ${item.courseTitle || 'أكاديمية منارة'} • ${item.date || ''}</div>
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-gold" onclick="playOfflineVaultItem(${idx})">▶️ تشغيل بدون نت</button>
        <button type="button" class="btn btn-sm btn-outline" onclick="exportOfflineVaultItem(${idx})" title="حفظ في ملفات الجهاز">⬇️</button>
        <button type="button" class="btn btn-sm btn-outline" style="color:#DC2626;" onclick="deleteOfflineVaultItem(${idx})" title="حذف">🗑️</button>
      </div>
    </div>
  `).join('');
};

window.saveEpisodeOfflineInApp = async function(url, label, kind, courseTitle, btnEl, qLabel) {
  if (!('caches' in window)) { window.open(url, '_blank', 'noopener'); return; }
  if (isMediaSavedOffline(url)) { if (btnEl) btnEl.textContent = '✅ محفوظ بدون نت'; return; }
  const origTxt = btnEl ? btnEl.textContent : '';
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = '⏳ 0%...'; }
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const totalBytes = Number(res.headers.get('content-length') || 0);
    let blob;
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks = [];
      let loaded = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.length;
        if (btnEl) {
          btnEl.textContent = totalBytes > 0
            ? `⏳ ${Math.min(99, Math.round((loaded / totalBytes) * 100))}%`
            : `⏳ ${(loaded / 1048576).toFixed(1)} MB`;
        }
      }
      blob = new Blob(chunks, { type: res.headers.get('content-type') || (kind === 'video' ? 'video/mp4' : (kind === 'pdf' ? 'application/pdf' : 'audio/mpeg')) });
    } else {
      blob = await res.blob();
    }
    const cache = await caches.open(OFFLINE_MEDIA_CACHE_NAME);
    await cache.put(url, new Response(blob, { headers: { 'Content-Type': blob.type || 'application/octet-stream' } }));
    const list = getOfflineMediaList().filter(x => x.url !== url);
    list.unshift({
      url, title: label, courseTitle: courseTitle || 'أكاديمية منارة',
      kind: kind || 'audio', qLabel: qLabel || '',
      sizeMb: Number((blob.size / 1048576).toFixed(2)),
      date: new Date().toLocaleDateString('ar-EG')
    });
    saveOfflineMediaList(list);
    if (btnEl) {
      btnEl.disabled = false; btnEl.textContent = '✅ محفوظ بدون نت';
      btnEl.style.background = '#059669'; btnEl.style.color = '#fff'; btnEl.style.borderColor = '#059669';
    }
    if (navigator.vibrate) navigator.vibrate([30, 30, 50]);
  } catch (e) {
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = origTxt || '📥 حفظ بدون نت'; }
    const a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.download = label || 'lesson';
    document.body.appendChild(a); a.click(); a.remove();
  }
};

async function getOfflineBlobUrl(url) {
  if (!('caches' in window)) return null;
  try {
    const cache = await caches.open(OFFLINE_MEDIA_CACHE_NAME);
    const hit = await cache.match(url);
    if (!hit) return null;
    const blob = await hit.blob();
    const bUrl = URL.createObjectURL(blob);
    activeBlobUrls.push(bUrl);
    return bUrl;
  } catch (e) { return null; }
}

window.playOfflineVaultItem = async function(idx) {
  const item = getOfflineMediaList()[idx];
  if (!item) return;
  const bUrl = await getOfflineBlobUrl(item.url);
  if (!bUrl) { alert('⚠️ تعذّر قراءة الملف من الذاكرة — أعد تحميله عند توفر الإنترنت.'); return; }
  if (item.kind === 'pdf') { window.open(bUrl, '_blank'); return; }
  const box = document.getElementById('offlineVaultPlayerBox');
  const vEl = document.getElementById('ovVideoPlayer');
  const aEl = document.getElementById('ovAudioPlayer');
  const tEl = document.getElementById('ovNowPlayingTitle');
  if (!box || !vEl || !aEl) return;
  box.style.display = 'block';
  if (tEl) tEl.textContent = '📴 يعمل بدون نت: ' + item.title;
  if (item.kind === 'video') {
    aEl.pause(); aEl.style.display = 'none';
    vEl.style.display = 'block'; vEl.src = bUrl; vEl.play().catch(() => {});
  } else {
    vEl.pause(); vEl.style.display = 'none';
    aEl.style.display = 'block'; aEl.src = bUrl; aEl.play().catch(() => {});
  }
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

window.exportOfflineVaultItem = async function(idx) {
  const item = getOfflineMediaList()[idx];
  if (!item) return;
  const bUrl = await getOfflineBlobUrl(item.url);
  const a = document.createElement('a');
  a.href = bUrl || item.url;
  a.download = (item.title || 'manarah-lesson') + (item.kind === 'video' ? '.mp4' : (item.kind === 'pdf' ? '.pdf' : '.mp3'));
  document.body.appendChild(a); a.click(); a.remove();
};

window.deleteOfflineVaultItem = async function(idx) {
  const list = getOfflineMediaList();
  const item = list[idx];
  if (!item) return;
  try { if ('caches' in window) { const cache = await caches.open(OFFLINE_MEDIA_CACHE_NAME); await cache.delete(item.url); } } catch (e) {}
  list.splice(idx, 1);
  saveOfflineMediaList(list);
  renderOfflineVaultList();
};

window.clearAllOfflineMedia = async function() {
  if (!confirm('هل تريد حذف جميع الحلقات المحفوظة أوفلاين لتحرير مساحة الجهاز؟')) return;
  try { if ('caches' in window) await caches.delete(OFFLINE_MEDIA_CACHE_NAME); } catch (e) {}
  saveOfflineMediaList([]);
  const box = document.getElementById('offlineVaultPlayerBox');
  if (box) box.style.display = 'none';
  renderOfflineVaultList();
};

window.seekActivePlayer = function(prefix, sec) {
  const v = document.getElementById(prefix + 'VideoPlayer');
  const a = document.getElementById(prefix + 'AudioPlayer');
  const el = (v && v.style.display !== 'none') ? v : a;
  if (el && !isNaN(el.currentTime)) el.currentTime = Math.max(0, el.currentTime + sec);
};

window.setActivePlayerSpeed = function(prefix, rate) {
  const v = document.getElementById(prefix + 'VideoPlayer');
  const a = document.getElementById(prefix + 'AudioPlayer');
  if (v) v.playbackRate = rate;
  if (a) a.playbackRate = rate;
};

// ---------------- INITIALIZATION ----------------
window.initCoursesAcademy = function() {
  if (typeof MANARAH_COURSES_DB === 'undefined') return;
  updateOfflineVaultBadge();
  const gq = document.getElementById('globalMediaQualitySel');
  if (gq) gq.value = preferredMediaQuality;

  if (!coursesInitialized) {
    coursesInitialized = true;
    const catSel = document.getElementById('courseCatSel');
    if (catSel) {
      catSel.innerHTML = `<option value="all">🗂️ كل التخصصات (${MANARAH_COURSE_CATS.length})</option>` +
        MANARAH_COURSE_CATS.map((c, i) => `<option value="${i}">${c.ico} ${c.name}</option>`).join('');
    }
    const platSel = document.getElementById('coursePlatSel');
    if (platSel) {
      platSel.innerHTML = `<option value="all">🌍 كل الأكاديميات (${MANARAH_COURSE_PLATFORMS.length})</option>` +
        MANARAH_COURSE_PLATFORMS.map(p => `<option value="${p.id}">${p.ico} ${p.name}</option>`).join('');
    }
    const schSel = document.getElementById('courseScholarSel');
    if (schSel && typeof MANARAH_COURSE_SCHOLARS !== 'undefined') {
      schSel.innerHTML = `<option value="all">👤 كل الشيوخ (${MANARAH_COURSE_SCHOLARS.length}+)</option>` +
        MANARAH_COURSE_SCHOLARS.map(sc => `<option value="${sc.name.replace(/"/g,'&quot;')}">${sc.name} (${sc.count})</option>`).join('');
    }
    // Podcast selects
    const pgSel = document.getElementById('podcastGuestSel');
    if (pgSel && typeof MANARAH_PODCAST_GUESTS !== 'undefined') {
      pgSel.innerHTML = `<option value="all">👤 مع مين؟ (كل الضيوف — ${MANARAH_PODCAST_GUESTS.length})</option>` +
        MANARAH_PODCAST_GUESTS.map(g => `<option value="${g.name.replace(/"/g,'&quot;')}">مع ${g.name} (${g.count})</option>`).join('');
    }
    const psSel = document.getElementById('podcastShowSel');
    if (psSel && typeof MANARAH_PODCAST_SHOWS !== 'undefined') {
      psSel.innerHTML = `<option value="all">🎙️ كل البودكاستات (${MANARAH_PODCAST_SHOWS.length})</option>` +
        MANARAH_PODCAST_SHOWS.map(sh => `<option value="${sh.id}">${sh.ico} ${sh.name}</option>`).join('');
    }
    renderCourseCatsAndPlats();
  }
  switchAcademyMode(activeAcademyMode);
};

function renderCourseCatsAndPlats() {
  const cGrid = document.getElementById('courseCatsGrid');
  if (cGrid && typeof MANARAH_COURSE_CATS !== 'undefined') {
    const counts = {};
    MANARAH_COURSES_DB.forEach(c => { counts[c[3]] = (counts[c[3]] || 0) + 1; });
    cGrid.innerHTML = MANARAH_COURSE_CATS.map((c, idx) => `
      <button type="button" class="course-cat-pill ${String(courseFilterCat) === String(idx) ? 'active' : ''}" onclick="selectCourseCategory('${idx}')">
        <span style="font-size:1.3rem;">${c.ico}</span>
        <div style="min-width:0;">
          <div style="font-size:0.78rem;font-weight:800;line-height:1.3;">${c.name}</div>
          <div class="meta" style="font-size:0.68rem;">${counts[idx] || 0} دورة</div>
        </div>
      </button>
    `).join('');
  }
  const pGrid = document.getElementById('coursePlatsGrid');
  if (pGrid && typeof MANARAH_COURSE_PLATFORMS !== 'undefined') {
    pGrid.innerHTML = MANARAH_COURSE_PLATFORMS.map(p => `
      <button type="button" class="chip ${courseFilterPlat === p.id ? 'active' : ''}" onclick="selectCoursePlatform('${p.id}')">${p.ico} ${p.name}</button>
    `).join('');
  }
}

// ---------------- VIEW 3: FULL SCHOLARS & CONTENT CREATORS DIRECTORY ----------------
window.renderScholarsDirectoryView = function() {
  const grid = document.getElementById('scholarsDirectoryGrid');
  if (!grid || typeof MANARAH_COURSE_SCHOLARS === 'undefined') return;
  const q = normalizeAr((document.getElementById('scholarDirSearchInp') && document.getElementById('scholarDirSearchInp').value.trim()) || '');
  const list = MANARAH_COURSE_SCHOLARS.filter(sc => !q || normalizeAr(sc.name).includes(q));
  if (!list.length) {
    grid.innerHTML = '<div class="loader" style="grid-column:1/-1;">لا يوجد شيخ مطابق — جرّب كتابة الاسم بشكل مختلف أو ابحث مباشرة في «الدورات والدروس».</div>';
    return;
  }
  grid.innerHTML = list.map(sc => `
    <div class="course-cat-pill" style="flex-direction:column;align-items:stretch;gap:6px;padding:10px;" onclick="openScholarProfile('${escapeJs(sc.name)}')">
      <div style="display:flex;align-items:center;gap:7px;">
        <span style="font-size:1.35rem;">👤</span>
        <div style="min-width:0;flex:1;">
          <div style="font-size:0.82rem;font-weight:800;line-height:1.3;">${sc.name}</div>
          <div class="meta" style="font-size:0.7rem;">🎓 ${sc.count} دورة / سلسلة / بودكاست</div>
        </div>
      </div>
      <div style="display:flex;gap:4px;">
        <button type="button" class="btn btn-sm btn-gold" style="flex:1;padding:3px 6px;font-size:0.72rem;" onclick="event.stopPropagation();openScholarProfile('${escapeJs(sc.name)}')">📂 عرض كل محتواه</button>
        <button type="button" class="btn btn-sm btn-outline" style="padding:3px 7px;font-size:0.72rem;" onclick="event.stopPropagation();fetchLiveSheikhLessons('${escapeJs(sc.name)}')" title="جلب دروس أوفلاين من الأرشيف">📥</button>
      </div>
    </div>
  `).join('');
};

window.openScholarProfile = function(schName) {
  courseFilterScholar = schName;
  courseFilterCat = 'all'; courseFilterPlat = 'all'; courseFilterLevel = 'all'; courseOnlyMine = false;
  if (document.getElementById('courseSearchInp')) document.getElementById('courseSearchInp').value = '';
  ['courseCatSel','coursePlatSel','courseLevelSel'].forEach(id => { if (document.getElementById(id)) document.getElementById(id).value = 'all'; });
  if (document.getElementById('courseScholarSel')) document.getElementById('courseScholarSel').value = schName;
  coursesPageLimit = 36;
  switchAcademyMode('courses');
  renderCoursesCatalog();
};

window.fetchLiveSheikhLessons = function(schName) {
  if (document.getElementById('courseSearchInp')) document.getElementById('courseSearchInp').value = schName;
  switchAcademyMode('courses');
  searchLiveArchiveCourses();
};

// ---------------- VIEW 2: PODCASTS HUB ("مع مين؟" + SHOW + TOPIC) ----------------
window.onPodcastSelectChange = function() {
  if (document.getElementById('podcastGuestSel')) podcastFilterGuest = document.getElementById('podcastGuestSel').value;
  if (document.getElementById('podcastShowSel')) podcastFilterShow = document.getElementById('podcastShowSel').value;
  if (document.getElementById('podcastTopicSel')) podcastFilterTopic = document.getElementById('podcastTopicSel').value;
  renderPodcastsHub();
};

window.selectPodcastGuest = function(gName) {
  podcastFilterGuest = (podcastFilterGuest === gName) ? 'all' : gName;
  if (document.getElementById('podcastGuestSel')) document.getElementById('podcastGuestSel').value = podcastFilterGuest;
  renderPodcastsHub();
};

window.selectPodcastShow = function(sId) {
  podcastFilterShow = (podcastFilterShow === sId) ? 'all' : sId;
  if (document.getElementById('podcastShowSel')) document.getElementById('podcastShowSel').value = podcastFilterShow;
  renderPodcastsHub();
};

window.resetPodcastFilters = function() {
  podcastFilterGuest = 'all'; podcastFilterShow = 'all'; podcastFilterTopic = 'all';
  if (document.getElementById('podcastSearchInp')) document.getElementById('podcastSearchInp').value = '';
  ['podcastGuestSel','podcastShowSel','podcastTopicSel'].forEach(id => { if (document.getElementById(id)) document.getElementById(id).value = 'all'; });
  renderPodcastsHub();
};

window.togglePodcastListened = function(epIdx) {
  const set = getPodcastListenedSet();
  if (set.has(epIdx)) set.delete(epIdx); else set.add(epIdx);
  savePodcastListenedSet(set);
  renderPodcastsHub();
};

window.searchLivePodcastArchive = function() {
  const q = (document.getElementById('podcastSearchInp') && document.getElementById('podcastSearchInp').value.trim()) ||
            (podcastFilterGuest !== 'all' ? podcastFilterGuest : 'بودكاست إسلامي');
  if (document.getElementById('courseSearchInp')) document.getElementById('courseSearchInp').value = q;
  switchAcademyMode('courses');
  searchLiveArchiveCourses();
};

window.renderPodcastsHub = function() {
  if (typeof MANARAH_PODCASTS_DB === 'undefined') return;

  // Render Guest ("مع مين؟") Chips
  const gChips = document.getElementById('podcastGuestsChips');
  if (gChips && typeof MANARAH_PODCAST_GUESTS !== 'undefined') {
    gChips.innerHTML = MANARAH_PODCAST_GUESTS.map(g => `
      <button type="button" class="chip ${podcastFilterGuest === g.name ? 'active' : ''}" onclick="selectPodcastGuest('${escapeJs(g.name)}')">👤 مع ${g.name} (${g.count})</button>
    `).join('');
  }

  // Render Podcast Shows Grid
  const sGrid = document.getElementById('podcastShowsGrid');
  if (sGrid && typeof MANARAH_PODCAST_SHOWS !== 'undefined') {
    const sc = {};
    MANARAH_PODCASTS_DB.forEach(p => { sc[p[1]] = (sc[p[1]] || 0) + 1; });
    sGrid.innerHTML = MANARAH_PODCAST_SHOWS.map(sh => `
      <button type="button" class="course-cat-pill ${podcastFilterShow === sh.id ? 'active' : ''}" onclick="selectPodcastShow('${sh.id}')">
        <span style="font-size:1.3rem;">${sh.ico}</span>
        <div style="min-width:0;">
          <div style="font-size:0.78rem;font-weight:800;line-height:1.3;">${sh.name}</div>
          <div class="meta" style="font-size:0.67rem;">${sc[sh.id] || 0} حلقات • ${sh.cat}</div>
        </div>
      </button>
    `).join('');
  }

  // Filter Episodes
  const qNorm = normalizeAr((document.getElementById('podcastSearchInp') && document.getElementById('podcastSearchInp').value.trim()) || '');
  const listened = getPodcastListenedSet();
  const list = [];
  for (let i = 0; i < MANARAH_PODCASTS_DB.length; i++) {
    const ep = MANARAH_PODCASTS_DB[i];
    if (podcastFilterGuest !== 'all' && ep[2] !== podcastFilterGuest) continue;
    if (podcastFilterShow !== 'all' && ep[1] !== podcastFilterShow) continue;
    if (podcastFilterTopic !== 'all' && ep[3] !== podcastFilterTopic) continue;
    if (qNorm) {
      const sh = getPodcastShowById(ep[1]);
      if (!normalizeAr(ep[0] + ' ' + ep[2] + ' ' + ep[3] + ' ' + sh.name).includes(qNorm)) continue;
    }
    list.push({ idx: i, ep });
  }

  const hdr = document.getElementById('podcastsListHeading');
  if (hdr) {
    hdr.textContent = podcastFilterGuest !== 'all'
      ? `🎙️ حلقات البودكاست مع ${podcastFilterGuest}`
      : (podcastFilterShow !== 'all' ? `🎙️ حلقات ${getPodcastShowById(podcastFilterShow).name}` : '🎙️ جميع حلقات البودكاست المختارة');
  }
  if (document.getElementById('podcastsCountBadge')) document.getElementById('podcastsCountBadge').textContent = `${list.length} حلقة`;

  const grid = document.getElementById('podcastsEpisodesGrid');
  if (!grid) return;
  if (!list.length) {
    grid.innerHTML = '<div class="loader" style="grid-column:1/-1;">لا توجد حلقات مطابقة — جرّب زر <b>«🌐 جلب حلقات أوفلاين»</b> أو اعرض الكل.</div>';
    return;
  }
  grid.innerHTML = list.map(({ idx, ep }) => {
    const sh = getPodcastShowById(ep[1]);
    const done = listened.has(idx);
    return `<div class="course-card ${done ? 'enrolled' : ''}">
      <div>
        <div class="course-meta-row" style="margin-bottom:5px;">
          <span class="badge" style="background:rgba(124,58,237,0.14);color:#7C3AED;">${sh.ico} ${sh.name}</span>
          <span class="badge">${ep[3]}</span>
          <span class="badge">⏱️ ~${ep[4]} د</span>
        </div>
        <h4 style="margin:0 0 4px;font-size:0.92rem;line-height:1.45;">${ep[0]}</h4>
        <div class="meta" style="font-size:0.79rem;font-weight:700;color:var(--gold);">👤 مع ${ep[2]}</div>
      </div>
      <div class="card-actions" style="margin-top:4px;">
        <button type="button" class="btn btn-sm btn-gold" style="flex:1;" onclick="openPodcastEpisodeViewer(${idx})">▶️ تشغيل وحفظ أوفلاين</button>
        <button type="button" class="btn btn-sm btn-outline" onclick="togglePodcastListened(${idx})">${done ? '✅ سمعتها' : '⬜'}</button>
      </div>
    </div>`;
  }).join('');
};

window.openPodcastEpisodeViewer = function(epIdx) {
  if (typeof MANARAH_PODCASTS_DB === 'undefined' || !MANARAH_PODCASTS_DB[epIdx]) return;
  const ep = MANARAH_PODCASTS_DB[epIdx];
  const sh = getPodcastShowById(ep[1]);
  currentOpenCourseIdx = -1;
  window.__cvAltCollections = [];

  if (document.getElementById('cvModalTitle')) document.getElementById('cvModalTitle').textContent = `🎙️ ${ep[0]}`;
  const body = document.getElementById('cvModalBody');
  if (!body) return;

  body.innerHTML = `
    <div class="fed-box" style="margin-bottom:10px;border-color:#7C3AED;">
      <div class="course-meta-row" style="margin-bottom:6px;">
        <span class="badge" style="background:rgba(124,58,237,0.16);color:#7C3AED;">${sh.ico} ${sh.name}</span>
        <span class="badge">👤 مع ${ep[2]}</span>
        <span class="badge">${ep[3]}</span>
        <span class="badge">⏱️ ~${ep[4]} دقيقة</span>
      </div>
      <div class="meta" style="font-size:0.78rem;">🎬 تشغيل الفيديو مباشرة داخل «منارة» + جلب ملفات الصوت والفيديو للحفظ بدون نت في المواصلات.</div>
    </div>

    ${buildInAppMediaPlayerMarkup()}

    <!-- 1. In-App Video Episodes (Exact Matching Videos Played Directly Inside Manarah — NO External YouTube Button!) -->
    <div class="tool-box" style="box-shadow:none;margin-bottom:10px;border-color:var(--gold);">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
        <strong style="color:var(--gold);font-size:0.88rem;">🎬 تشغيل الفيديو داخل منارة (الحلقات المطابقة):</strong>
        <button type="button" class="btn btn-sm btn-outline" style="padding:2px 8px;font-size:0.72rem;" onclick="fetchInAppVideosForItem('${escapeJs(sh.name + ' ' + ep[2] + ' ' + ep[0])}', '${escapeJs(ep[0])}', true)">🔄 تحديث</button>
      </div>
      <div id="cvInAppVideosBox"><div class="loader">⏳ جاري تجهيز الفيديو للتشغيل داخل منارة...</div></div>
    </div>

    <!-- 2. Direct Offline Downloadable Audio/Video Files (Archive.org Strict Relevance + Multi-Quality) -->
    <div class="tool-box" style="box-shadow:none;border-color:#059669;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
        <strong style="color:#059669;font-size:0.88rem;">📥 ملفات متاحة للحفظ بدون نت في المواصلات:</strong>
        ${buildQualityPickerInlineHtml()}
      </div>
      <div id="cvArchiveMediaBox"><div class="loader">⏳ جاري البحث عن نسخ قابلة للحفظ أوفلاين...</div></div>
    </div>
  `;
  openModal('courseViewerModal');
  fetchInAppVideosForItem(`${sh.name} ${ep[2]} ${ep[0]}`, ep[0], true);
  fetchArchiveMediaForCourse(`${sh.name} ${ep[0]}`, ep[2], true);
};

// ---------------- VIEW 1: COURSES CATALOG & FILTERS ----------------
window.selectCourseCategory = function(catIdx) {
  courseFilterCat = (String(courseFilterCat) === String(catIdx)) ? 'all' : String(catIdx);
  if (document.getElementById('courseCatSel')) document.getElementById('courseCatSel').value = courseFilterCat;
  coursesPageLimit = 24;
  renderCourseCatsAndPlats();
  renderCoursesCatalog();
};

window.selectCoursePlatform = function(pid) {
  courseFilterPlat = (courseFilterPlat === pid) ? 'all' : pid;
  if (document.getElementById('coursePlatSel')) document.getElementById('coursePlatSel').value = courseFilterPlat;
  coursesPageLimit = 24;
  renderCourseCatsAndPlats();
  renderCoursesCatalog();
};

window.quickCourseSearch = function(q) {
  if (document.getElementById('courseSearchInp')) document.getElementById('courseSearchInp').value = q;
  courseFilterCat = 'all'; courseFilterPlat = 'all'; courseFilterScholar = 'all'; courseFilterLevel = 'all'; courseOnlyMine = false;
  ['courseCatSel','coursePlatSel','courseScholarSel','courseLevelSel'].forEach(id => { if (document.getElementById(id)) document.getElementById(id).value = 'all'; });
  coursesPageLimit = 24;
  renderCourseCatsAndPlats();
  renderCoursesCatalog();
};

window.resetCourseFilters = function() {
  if (document.getElementById('courseSearchInp')) document.getElementById('courseSearchInp').value = '';
  courseFilterCat = 'all'; courseFilterPlat = 'all'; courseFilterScholar = 'all'; courseFilterLevel = 'all'; courseOnlyMine = false;
  ['courseCatSel','coursePlatSel','courseScholarSel','courseLevelSel'].forEach(id => { if (document.getElementById(id)) document.getElementById(id).value = 'all'; });
  coursesPageLimit = 24;
  renderCourseCatsAndPlats();
  renderCoursesCatalog();
};

window.toggleMyCoursesFilter = function() {
  courseOnlyMine = !courseOnlyMine;
  coursesPageLimit = 24;
  const btn = document.getElementById('courseMyBtn');
  if (btn) btn.className = courseOnlyMine ? 'btn btn-sm btn-gold' : 'btn btn-sm btn-outline';
  renderCoursesCatalog();
};

window.onCourseFilterChange = function() {
  if (document.getElementById('courseCatSel')) courseFilterCat = document.getElementById('courseCatSel').value;
  if (document.getElementById('coursePlatSel')) courseFilterPlat = document.getElementById('coursePlatSel').value;
  if (document.getElementById('courseScholarSel')) courseFilterScholar = document.getElementById('courseScholarSel').value;
  if (document.getElementById('courseLevelSel')) courseFilterLevel = document.getElementById('courseLevelSel').value;
  coursesPageLimit = 24;
  renderCourseCatsAndPlats();
  renderCoursesCatalog();
};

window.loadMoreCourses = function() {
  coursesPageLimit += 36;
  renderCoursesCatalog();
};

window.renderCoursesCatalog = function() {
  if (typeof MANARAH_COURSES_DB === 'undefined') return;
  const grid = document.getElementById('coursesCatalogGrid');
  if (!grid) return;

  const prog = getCoursesProgressStore();
  const enrolledCount = Object.values(prog).filter(x => x && x.enrolled).length;
  if (document.getElementById('courseMyCount')) document.getElementById('courseMyCount').textContent = String(enrolledCount);

  const qRaw = (document.getElementById('courseSearchInp') && document.getElementById('courseSearchInp').value.trim()) || '';
  const qNorm = normalizeAr(qRaw);
  const schNorm = courseFilterScholar !== 'all' ? normalizeAr(courseFilterScholar) : '';

  const matches = [];
  for (let i = 0; i < MANARAH_COURSES_DB.length; i++) {
    const c = MANARAH_COURSES_DB[i];
    if (courseFilterCat !== 'all' && String(c[3]) !== String(courseFilterCat)) continue;
    if (courseFilterPlat !== 'all' && c[2] !== courseFilterPlat) continue;
    if (courseFilterLevel !== 'all' && String(c[4]) !== String(courseFilterLevel)) continue;
    if (schNorm && !normalizeAr(c[1]).includes(schNorm)) continue;
    if (courseOnlyMine && !(prog[i] && prog[i].enrolled)) continue;
    if (qNorm) {
      const plat = getPlatformById(c[2]);
      const cat = MANARAH_COURSE_CATS[c[3]] || { name: '' };
      const hay = normalizeAr(c[0] + ' ' + c[1] + ' ' + plat.name + ' ' + cat.name);
      if (!hay.includes(qNorm)) continue;
    }
    matches.push({ idx: i, c });
  }

  const shown = matches.slice(0, coursesPageLimit);
  if (document.getElementById('coursesListHeading')) {
    document.getElementById('coursesListHeading').textContent = courseOnlyMine
      ? `📌 دوراتي المسجّلة (${matches.length})`
      : (courseFilterScholar !== 'all' ? `👤 دورات ودروس ${courseFilterScholar} (${matches.length})` : `🎓 الدورات والدروس (${matches.length.toLocaleString('ar-EG')})`);
  }
  if (document.getElementById('coursesShownBadge')) {
    document.getElementById('coursesShownBadge').textContent = `عرض ${shown.length} من ${matches.length}`;
  }

  const extraSheikhFetchBar = (courseFilterScholar !== 'all')
    ? `<div class="fed-box" style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:4px;">
        <span style="font-size:0.84rem;font-weight:700;">👤 هل تريد المزيد من خطب ودروس <b>${courseFilterScholar}</b> للتحميل أوفلاين؟</span>
        <button type="button" class="btn btn-sm btn-gold" onclick="fetchLiveSheikhLessons('${escapeJs(courseFilterScholar)}')">🌐 جلب كل دروس الشيخ من الأرشيف</button>
      </div>`
    : '';

  if (!shown.length) {
    grid.innerHTML = extraSheikhFetchBar + `<div class="loader" style="grid-column:1/-1;">
      لا توجد نتائج مطابقة في الدليل المحلي — اضغط <b>«🌐 جلب دروس للتحميل»</b> لتشغيلها وحفظها أوفلاين من الأرشيف!<br/>
      <button type="button" class="btn btn-sm btn-gold" style="margin-top:8px;" onclick="searchLiveArchiveCourses()">🌐 جلب دروس للتحميل أوفلاين الآن</button>
    </div>`;
    if (document.getElementById('coursesLoadMoreWrap')) document.getElementById('coursesLoadMoreWrap').innerHTML = '';
    return;
  }

  grid.innerHTML = extraSheikhFetchBar + shown.map(({ idx, c }) => {
    const plat = getPlatformById(c[2]);
    const cat = MANARAH_COURSE_CATS[c[3]] || { ico: '🎓', name: '' };
    const p = prog[idx] || {};
    const doneL = Math.min(c[5], Number(p.done) || 0);
    const pct = c[5] > 0 ? Math.round((doneL / c[5]) * 100) : 0;
    return `<div class="course-card ${p.enrolled ? 'enrolled' : ''}">
      <div>
        <div class="course-meta-row" style="margin-bottom:5px;">
          <span class="badge">${plat.ico} ${plat.name}</span>
          <span class="badge" style="background:rgba(2,132,199,0.12);color:#0284C7;">${COURSE_LEVEL_LABELS[c[4]] || 'شامل'}</span>
          <span class="badge">${c[5]} درساً</span>
        </div>
        <h4 style="margin:0 0 4px;font-size:0.93rem;line-height:1.45;color:var(--text);">${c[0]}</h4>
        <div class="meta" style="font-size:0.78rem;margin-bottom:4px;">👤 ${c[1]} • ${cat.ico} ${cat.name}</div>
        <div class="meta" style="font-size:0.72rem;color:var(--gold);font-weight:700;">${COURSE_MEDIA_LABELS[c[6]] || '🎬 فيديو وصوت'}</div>
        ${p.enrolled ? `<div class="progress-track" style="margin:6px 0 2px;height:6px;"><div class="progress-fill" style="width:${pct}%;"></div></div><div class="meta" style="font-size:0.7rem;color:#059669;font-weight:700;">✅ أنجزت ${doneL} من ${c[5]} (${pct}%)</div>` : ''}
      </div>
      <div class="card-actions" style="margin-top:4px;">
        <button type="button" class="btn btn-sm btn-gold" style="flex:1;" onclick="openCourseViewer(${idx})">▶️ تشغيل وحفظ أوفلاين</button>
        <button type="button" class="btn btn-sm btn-outline" onclick="toggleEnrollCourse(${idx})">${p.enrolled ? '📌 في دوراتي' : '➕ حفظ'}</button>
      </div>
    </div>`;
  }).join('');

  const lmWrap = document.getElementById('coursesLoadMoreWrap');
  if (lmWrap) {
    lmWrap.innerHTML = matches.length > shown.length
      ? `<button type="button" class="btn btn-gold" onclick="loadMoreCourses()">⬇️ عرض المزيد (${(matches.length - shown.length).toLocaleString('ar-EG')} متبقية)</button>`
      : '';
  }
};

window.toggleEnrollCourse = function(idx) {
  const prog = getCoursesProgressStore();
  if (!prog[idx]) prog[idx] = { enrolled: true, done: 0, note: '' };
  else prog[idx].enrolled = !prog[idx].enrolled;
  saveCoursesProgressStore(prog);
  renderCoursesCatalog();
  if (currentOpenCourseIdx === idx) openCourseViewer(idx, true);
};

window.adjustCourseProgress = function(idx, delta) {
  if (typeof MANARAH_COURSES_DB === 'undefined' || !MANARAH_COURSES_DB[idx]) return;
  const total = MANARAH_COURSES_DB[idx][5] || 10;
  const prog = getCoursesProgressStore();
  if (!prog[idx]) prog[idx] = { enrolled: true, done: 0, note: '' };
  prog[idx].enrolled = true;
  prog[idx].done = Math.max(0, Math.min(total, (Number(prog[idx].done) || 0) + delta));
  saveCoursesProgressStore(prog);
  renderCoursesCatalog();
  openCourseViewer(idx, true);
};

window.saveCourseNote = function(idx) {
  const inp = document.getElementById('cvCourseNoteInp');
  if (!inp) return;
  const prog = getCoursesProgressStore();
  if (!prog[idx]) prog[idx] = { enrolled: true, done: 0, note: '' };
  prog[idx].enrolled = true;
  prog[idx].note = inp.value.trim();
  saveCoursesProgressStore(prog);
  alert('💾 تم حفظ ملاحظاتك وفوائدك من الدورة!');
};

window.closeCourseViewerModal = function() {
  const aEl = document.getElementById('cvAudioPlayer');
  const vEl = document.getElementById('cvVideoPlayer');
  const emb = document.getElementById('cvEmbedFrame');
  if (aEl) { aEl.pause(); aEl.src = ''; }
  if (vEl) { vEl.pause(); vEl.src = ''; }
  if (emb) { emb.src = 'about:blank'; }
  currentOpenCourseIdx = -1;
  closeModal('courseViewerModal');
};

function buildQualityPickerInlineHtml() {
  const q = preferredMediaQuality || 'auto';
  return `<select id="cvModalQualitySel" class="tool-input" style="padding:3px 7px;font-size:0.74rem;font-weight:700;width:auto;" onchange="setPreferredMediaQuality(this.value)">
    <option value="auto" ${q==='auto'?'selected':''}>⚡ تلقائي</option>
    <option value="hd_video" ${q==='hd_video'?'selected':''}>🎬 فيديو HD</option>
    <option value="sd_video" ${q==='sd_video'?'selected':''}>📹 فيديو متوسط</option>
    <option value="hq_audio" ${q==='hq_audio'?'selected':''}>🎧 صوت عالي</option>
    <option value="saver_audio" ${q==='saver_audio'?'selected':''}>📶 صوت موفّر</option>
  </select>`;
}

function buildInAppMediaPlayerMarkup() {
  return `
    <div id="cvPlayerBox" class="tool-box" style="display:none;box-shadow:none;margin-bottom:10px;border-color:var(--gold);">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
        <strong id="cvNowPlayingTitle" style="color:var(--gold);font-size:0.84rem;flex:1;">▶️ مشغّل منارة المدمج</strong>
        <div id="cvHtml5Controls" style="display:none;gap:4px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-outline" style="padding:2px 7px;font-size:0.72rem;" onclick="seekActivePlayer('cv', -15)">⏪ 15ث</button>
          <button type="button" class="btn btn-sm btn-outline" style="padding:2px 7px;font-size:0.72rem;" onclick="seekActivePlayer('cv', 15)">15ث ⏩</button>
          <select class="tool-input" style="padding:2px 5px;font-size:0.74rem;width:auto;" onchange="setActivePlayerSpeed('cv', Number(this.value))">
            <option value="0.75">0.75x</option>
            <option value="1" selected>1x</option>
            <option value="1.25">1.25x</option>
            <option value="1.5">1.5x</option>
            <option value="2">2x</option>
          </select>
          <label style="font-size:0.72rem;display:inline-flex;align-items:center;gap:3px;cursor:pointer;">
            <input type="checkbox" id="cvAutoNextChk" checked /> تلقائي
          </label>
        </div>
      </div>
      <!-- Unified 16:9 Video Stage (Supports BOTH Direct HTML5 MP4 Video AND Built-in Embedded HD Video!) -->
      <div id="cvVideoStage" class="cv-video-stage" style="display:none;">
        <iframe id="cvEmbedFrame" src="about:blank" style="display:none;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
        <video id="cvVideoPlayer" controls playsinline preload="metadata" style="display:none;"></video>
      </div>
      <audio id="cvAudioPlayer" controls preload="metadata" style="display:none;width:100%;"></audio>
      <div id="cvPlayerHint" class="meta" style="display:none;font-size:0.74rem;margin-top:5px;"></div>
    </div>`;
}

// ---------------- IN-APP VIDEO SEARCH & DIRECT PLAYBACK ENGINE (ZERO EXTERNAL YOUTUBE BUTTONS!) ----------------
const MANARAH_INAPP_VIDEO_API = 'https://manarah-quran.vercel.app/api/yt';
const PIPED_API_MIRRORS = [
  'https://api.piped.private.coffee',
  'https://pipedapi.kavin.rocks'
];
const INVIDIOUS_API_MIRRORS = [
  'https://inv.nadeko.net',
  'https://yewtu.be'
];

async function fetchJsonWithTimeout(url, ms) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms || 6500);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(tid);
  }
}

window.fetchInAppVideosForItem = async function(searchQuery, courseLabel, autoPlayFirst) {
  const box = document.getElementById('cvInAppVideosBox');
  if (!box) return;
  box.innerHTML = '<div class="loader">⏳ جاري جلب الفيديوهات المطابقة للتشغيل مباشرة داخل منارة...</div>';

  const cleanQ = String(searchQuery || '').replace(/[—–\-()\[\]،:؟]/g, ' ').replace(/\s+/g, ' ').trim();
  let videos = [];

  // 1. Primary: Manarah's own Vercel serverless resolver (exact Arabic results, zero CORS issues!)
  try {
    const data = await fetchJsonWithTimeout(`${MANARAH_INAPP_VIDEO_API}?q=${encodeURIComponent(cleanQ)}&max=12`, 7500);
    if (data && Array.isArray(data.items) && data.items.length) {
      videos = data.items;
    }
  } catch (e) {}

  // 2. Fallback A: Piped public mirrors
  if (!videos.length) {
    for (const host of PIPED_API_MIRRORS) {
      try {
        const d = await fetchJsonWithTimeout(`${host}/search?q=${encodeURIComponent(cleanQ)}&filter=videos`, 5500);
        const arr = (d && d.items) || [];
        videos = arr.filter(x => x.url && x.url.includes('v=')).slice(0, 12).map(x => {
          const vid = (x.url.split('v=')[1] || '').slice(0, 11);
          const mins = x.duration > 0 ? `${Math.floor(x.duration / 60)}:${String(x.duration % 60).padStart(2, '0')}` : '';
          return { id: vid, title: x.title || '', author: x.uploaderName || '', duration: mins, thumb: x.thumbnail || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` };
        }).filter(x => x.id.length === 11);
        if (videos.length) break;
      } catch (e) {}
    }
  }

  // 3. Fallback B: Invidious public mirrors
  if (!videos.length) {
    for (const host of INVIDIOUS_API_MIRRORS) {
      try {
        const arr = await fetchJsonWithTimeout(`${host}/api/v1/search?q=${encodeURIComponent(cleanQ)}&type=video`, 5500);
        if (Array.isArray(arr) && arr.length) {
          videos = arr.filter(x => x.videoId).slice(0, 12).map(x => {
            const mins = x.lengthSeconds > 0 ? `${Math.floor(x.lengthSeconds / 60)}:${String(x.lengthSeconds % 60).padStart(2, '0')}` : '';
            return { id: x.videoId, title: x.title || '', author: x.author || '', duration: mins, thumb: `https://i.ytimg.com/vi/${x.videoId}/hqdefault.jpg` };
          });
          if (videos.length) break;
        }
      } catch (e) {}
    }
  }

  window.__cvResolvedVideos = videos;

  if (!videos.length) {
    box.innerHTML = `<div class="meta" style="font-size:0.82rem;line-height:1.7;">⚠️ تعذّر جلب قائمة الفيديو الآن — تأكد من اتصال الإنترنت ثم اضغط <b>🔄 تحديث</b>، أو شغّل الحلقات القابلة للحفظ أوفلاين بالأسفل.</div>`;
    return;
  }

  box.innerHTML = `<div style="max-height:280px;overflow-y:auto;">
    ${videos.map((v, idx) => `
      <div class="cv-vid-item" id="cvVidRow_${idx}" onclick="playResolvedVideoInApp(${idx}, '${escapeJs(courseLabel || v.title)}')">
        <img class="cv-vid-thumb" src="${v.thumb}" loading="lazy" alt="" />
        <div style="flex:1;min-width:0;">
          <div style="font-weight:800;font-size:0.82rem;line-height:1.35;">${v.title}</div>
          <div class="meta" style="font-size:0.71rem;margin-top:2px;">${v.author ? `👤 ${v.author}` : ''}${v.duration ? ` • ⏱️ ${v.duration}` : ''}</div>
          <div style="display:flex;gap:5px;margin-top:4px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-gold" style="padding:2px 9px;font-size:0.72rem;" onclick="event.stopPropagation();playResolvedVideoInApp(${idx}, '${escapeJs(courseLabel || v.title)}')">▶️ تشغيل الفيديو</button>
            <button type="button" class="btn btn-sm btn-outline" style="padding:2px 8px;font-size:0.72rem;" onclick="event.stopPropagation();downloadDirectStreamForVideo('${v.id}', '${escapeJs(v.title)}', '${escapeJs(courseLabel || v.title)}', this)">📥 حفظ بدون نت</button>
          </div>
        </div>
      </div>
    `).join('')}
  </div>`;

  if (autoPlayFirst && videos[0]) {
    playResolvedVideoInApp(0, courseLabel || videos[0].title);
  }
};

window.playResolvedVideoInApp = function(vIdx, courseLabel) {
  const v = window.__cvResolvedVideos && window.__cvResolvedVideos[vIdx];
  if (!v || !v.id) return;
  const box = document.getElementById('cvPlayerBox');
  const stage = document.getElementById('cvVideoStage');
  const emb = document.getElementById('cvEmbedFrame');
  const vEl = document.getElementById('cvVideoPlayer');
  const aEl = document.getElementById('cvAudioPlayer');
  const ctrl = document.getElementById('cvHtml5Controls');
  const tEl = document.getElementById('cvNowPlayingTitle');
  const hint = document.getElementById('cvPlayerHint');
  if (!box || !stage || !emb) return;

  // Stop any HTML5 audio/video
  if (vEl) { vEl.pause(); vEl.src = ''; vEl.style.display = 'none'; }
  if (aEl) { aEl.pause(); aEl.src = ''; aEl.style.display = 'none'; }
  if (ctrl) ctrl.style.display = 'none';

  box.style.display = 'block';
  stage.style.display = 'block';
  emb.style.display = 'block';
  emb.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&hl=ar`;
  if (tEl) tEl.textContent = '🎬 يشغّل الآن داخل منارة: ' + v.title;
  if (hint) {
    hint.style.display = 'block';
    hint.textContent = '💡 يمكنك تغيير جودة الفيديو (360p / 720p / 1080p) أو تكبير الشاشة كاملة مباشرة من زر ⚙️ داخل المشغّل.';
  }

  document.querySelectorAll('#cvInAppVideosBox .cv-vid-item.playing').forEach(r => r.classList.remove('playing'));
  const row = document.getElementById('cvVidRow_' + vIdx);
  if (row) row.classList.add('playing');
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

// Direct Offline Stream Extractor for resolved video (via Piped/Invidious mirrors, matching chosen Quality!)
window.downloadDirectStreamForVideo = async function(videoId, title, courseLabel, btnEl) {
  const origTxt = btnEl ? btnEl.textContent : '📥 حفظ بدون نت';
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = '⏳ جاري تجهيز الرابط...'; }
  const q = preferredMediaQuality || 'auto';
  const wantAudioOnly = (q === 'hq_audio' || q === 'saver_audio');

  let streamUrl = '';
  let kind = wantAudioOnly ? 'audio' : 'video';
  let qLabel = wantAudioOnly ? '🎧 صوت أوفلاين' : '🎬 فيديو أوفلاين';

  for (const host of PIPED_API_MIRRORS) {
    try {
      const d = await fetchJsonWithTimeout(`${host}/streams/${encodeURIComponent(videoId)}`, 6500);
      if (wantAudioOnly && Array.isArray(d.audioStreams) && d.audioStreams.length) {
        const sorted = d.audioStreams.filter(s => s.url).sort((a, b) => (a.bitrate || 0) - (b.bitrate || 0));
        const pick = q === 'saver_audio' ? sorted[0] : sorted[sorted.length - 1];
        if (pick) { streamUrl = pick.url; kind = 'audio'; qLabel = `🎧 صوت ${Math.round((pick.bitrate||64000)/1000)}k`; break; }
      }
      if (Array.isArray(d.videoStreams) && d.videoStreams.length) {
        const muxed = d.videoStreams.filter(s => s.url && !s.videoOnly).sort((a, b) => (parseInt(b.quality)||0) - (parseInt(a.quality)||0));
        if (muxed.length) {
          const pick = (q === 'sd_video') ? muxed[muxed.length - 1] : muxed[0];
          streamUrl = pick.url; kind = 'video'; qLabel = `🎬 فيديو ${pick.quality || 'HD'}`; break;
        }
      }
      if (Array.isArray(d.audioStreams) && d.audioStreams.length) {
        streamUrl = d.audioStreams[0].url; kind = 'audio'; qLabel = '🎧 صوت أوفلاين'; break;
      }
    } catch (e) {}
  }

  if (!streamUrl) {
    for (const host of INVIDIOUS_API_MIRRORS) {
      try {
        const d = await fetchJsonWithTimeout(`${host}/api/v1/videos/${encodeURIComponent(videoId)}`, 6500);
        const fmts = (d && d.formatStreams) || [];
        if (fmts.length) {
          const pick = (q === 'sd_video') ? fmts[0] : fmts[fmts.length - 1];
          streamUrl = pick.url; kind = 'video'; qLabel = `🎬 فيديو ${pick.qualityLabel || 'MP4'}`; break;
        }
      } catch (e) {}
    }
  }

  if (!streamUrl) {
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = origTxt; }
    alert('⚠️ تعذّر استخراج رابط التحميل المباشر لهذه الحلقة الآن — جرّب التحميل من قسم «📥 ملفات متاحة للحفظ بدون نت» بالأسفل أو أعد المحاولة بعد قليل.');
    return;
  }

  if (btnEl) { btnEl.disabled = false; btnEl.textContent = origTxt; }
  await saveEpisodeOfflineInApp(streamUrl, title, kind, courseLabel, btnEl, qLabel);
};

// ---------------- CLEAN COURSE VIEWER (ZERO YOUTUBE BUTTONS — DIRECT IN-APP VIDEO + OFFLINE VAULT) ----------------
window.openCourseViewer = function(idx, skipAutoFetch) {
  if (typeof MANARAH_COURSES_DB === 'undefined' || !MANARAH_COURSES_DB[idx]) return;
  currentOpenCourseIdx = idx;
  const c = MANARAH_COURSES_DB[idx];
  const plat = getPlatformById(c[2]);
  const cat = MANARAH_COURSE_CATS[c[3]] || { ico: '🎓', name: '' };
  const prog = getCoursesProgressStore()[idx] || { enrolled: false, done: 0, note: '' };
  const doneL = Math.min(c[5], Number(prog.done) || 0);
  const pct = c[5] > 0 ? Math.round((doneL / c[5]) * 100) : 0;

  if (document.getElementById('cvModalTitle')) document.getElementById('cvModalTitle').textContent = `🎓 ${c[0]}`;
  const body = document.getElementById('cvModalBody');
  if (!body) return;

  body.innerHTML = `
    <div class="fed-box" style="margin-bottom:10px;">
      <div class="course-meta-row" style="margin-bottom:6px;">
        <span class="badge">${plat.ico} ${plat.name}</span>
        <span class="badge">${cat.ico} ${cat.name}</span>
        <span class="badge">${COURSE_LEVEL_LABELS[c[4]] || 'شامل'}</span>
        <span class="badge">${c[5]} درساً</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <div style="font-weight:800;font-size:0.93rem;">👤 المحاضر: ${c[1]}</div>
        <button type="button" class="btn btn-sm btn-outline" onclick="toggleEnrollCourse(${idx})">${prog.enrolled ? '📌 في دوراتي ✓' : '➕ أضف لدوراتي'}</button>
      </div>
    </div>

    ${buildInAppMediaPlayerMarkup()}

    <!-- 1. In-App Video Lessons (Direct Embedded Video Inside Manarah — NO External YouTube Link!) -->
    <div class="tool-box" style="box-shadow:none;margin-bottom:10px;border-color:var(--gold);">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
        <strong style="color:var(--gold);font-size:0.88rem;">🎬 دروس الفيديو (تشغيل مباشر داخل منارة):</strong>
        <button type="button" class="btn btn-sm btn-outline" style="padding:2px 8px;font-size:0.72rem;" onclick="fetchInAppVideosForItem('${escapeJs(c[0] + ' ' + c[1])}', '${escapeJs(c[0])}', true)">🔄 تحديث</button>
      </div>
      <div id="cvInAppVideosBox"><div class="loader">⏳ جاري تجهيز دروس الفيديو داخل منارة...</div></div>
    </div>

    <!-- 2. Direct Offline Downloadable Files (Archive.org Strict Relevance + Multi-Quality) -->
    <div class="tool-box" style="box-shadow:none;margin-bottom:10px;border-color:#059669;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
        <strong style="color:#059669;font-size:0.88rem;">📥 حلقات وملفات للحفظ بدون نت في المواصلات:</strong>
        ${buildQualityPickerInlineHtml()}
      </div>
      <div id="cvArchiveMediaBox"><div class="loader">⏳ جاري البحث عن نسخ قابلة للحفظ أوفلاين...</div></div>
    </div>

    <!-- 3. Personal Course Progress Tracker & Notes -->
    <div class="tool-box" style="box-shadow:none;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
        <strong style="color:var(--gold);font-size:0.9rem;">📊 متابع إنجازك في هذه الدورة:</strong>
        <span class="badge" style="background:rgba(16,185,129,0.16);color:#059669;">${doneL} / ${c[5]} درس (${pct}%)</span>
      </div>
      <div class="progress-track" style="margin-bottom:8px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
      <div class="card-actions" style="margin-bottom:10px;">
        <button type="button" class="btn btn-sm btn-gold" onclick="adjustCourseProgress(${idx}, 1)">✅ أتممت درساً (+1)</button>
        <button type="button" class="btn btn-sm btn-outline" onclick="adjustCourseProgress(${idx}, -1)">➖ تراجع (-1)</button>
        <button type="button" class="btn btn-sm btn-outline" onclick="adjustCourseProgress(${idx}, ${c[5]})">🏆 إتمام الكل</button>
      </div>
      <label class="meta" style="font-size:0.78rem;font-weight:700;display:block;margin-bottom:4px;">📝 فوائدك وملاحظاتك الشخصية:</label>
      <div style="display:flex;gap:6px;">
        <input id="cvCourseNoteInp" class="tool-input" value="${String(prog.note || '').replace(/"/g, '&quot;')}" placeholder="اكتب أهم الفوائد أو رقم الحلقة..." />
        <button type="button" class="btn btn-sm btn-gold" onclick="saveCourseNote(${idx})">💾 حفظ</button>
      </div>
    </div>
  `;

  openModal('courseViewerModal');
  if (!skipAutoFetch) {
    fetchInAppVideosForItem(`${c[0]} ${c[1]}`, c[0], true);
    fetchArchiveMediaForCourse(c[0], c[1], true);
  }
};

// ---------------- STRICT-RELEVANCE ARCHIVE.ORG SEARCH (FIXES UNRELATED NASHEEDS BUG!) ----------------
const AR_STOP_WORDS = new Set([
  'في','من','عن','الي','إلى','علي','على','كيف','ما','هل','مع','هذا','هذه','او','أو','و','ان','أن','لا','لم','لن',
  'دوره','دورة','سلسله','سلسلة','بودكاست','حلقات','حلقه','حلقة','شرح','كتاب','متن','الشيخ','دكتور','الدكتور','الامام','الإمام',
  'الكامل','الكامله','الكاملة','الميسر','الميسرة','المستوي','المستوى','الاول','الثاني','الثالث','الرابع','برنامج','دروس','محاضرات','مجالس'
]);

function extractKeyTokens(str) {
  return normalizeAr(str || '')
    .replace(/[^\u0621-\u064Aa-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !AR_STOP_WORDS.has(w));
}

function scoreArchiveDocRelevance(doc, topicTokens, scholarTokens) {
  const hay = normalizeAr((Array.isArray(doc.title) ? doc.title.join(' ') : (doc.title || '')) + ' ' + (Array.isArray(doc.creator) ? doc.creator.join(' ') : (doc.creator || '')));
  if (!hay) return 0;
  // Reject obvious junk / unrelated music/nasheed packs unless user specifically asked for nasheed
  const asksNasheed = topicTokens.some(t => t.includes('اناشيد') || t.includes('نشيد'));
  if (!asksNasheed && (hay.includes('اناشيد') || hay.includes('موسوعه اناشيد') || hay.includes('اغاني'))) return -10;

  let tHits = 0, sHits = 0;
  topicTokens.forEach(t => { if (hay.includes(t)) tHits++; });
  scholarTokens.forEach(t => { if (hay.includes(t)) sHits++; });
  if (scholarTokens.length && sHits === 0 && tHits < 2) return 0;
  if (tHits === 0 && sHits < 2) return 0;
  return (sHits * 3) + (tHits * 2);
}

window.fetchArchiveMediaForCourse = async function(title, scholar, autoExpandBest) {
  const box = document.getElementById('cvArchiveMediaBox');
  if (!box) return;
  box.innerHTML = '<div class="loader">⏳ جاري البحث الدقيق عن ملفات صوت وفيديو مطابقة للحفظ بدون نت...</div>';

  const topicTokens = extractKeyTokens(title).slice(0, 4);
  const scholarTokens = extractKeyTokens(scholar).slice(0, 3);

  const queries = [];
  if (topicTokens.length && scholarTokens.length) {
    queries.push(`(${topicTokens.slice(0, 2).join(' AND ')}) AND (${scholarTokens.slice(0, 2).join(' AND ')})`);
  }
  if (topicTokens.length >= 2) {
    queries.push(`(${topicTokens.slice(0, 3).join(' AND ')})`);
  }
  if (scholarTokens.length >= 2) {
    queries.push(`(${scholarTokens.slice(0, 2).join(' AND ')})`);
  }

  try {
    let ranked = [];
    const seenIds = new Set();
    for (const qCore of queries) {
      const qExpr = `${qCore} AND mediatype:(audio OR movies) AND NOT access-restricted-item:true`;
      const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(qExpr)}&fl[]=identifier,title,mediatype,creator&rows=10&output=json`;
      const data = await fetchJsonWithTimeout(url, 6500);
      const docs = (data && data.response && data.response.docs) || [];
      docs.forEach(d => {
        if (!d.identifier || seenIds.has(d.identifier)) return;
        const sc = scoreArchiveDocRelevance(d, topicTokens, scholarTokens);
        if (sc >= 3) {
          seenIds.add(d.identifier);
          ranked.push({ d, sc });
        }
      });
      if (ranked.length >= 3) break;
    }

    ranked.sort((a, b) => b.sc - a.sc);
    const docs = ranked.slice(0, 6).map(x => x.d);

    if (!docs.length) {
      box.innerHTML = `<div class="meta" style="font-size:0.81rem;line-height:1.7;">لا توجد أرشيفات MP3/MP4 مطابقة بدقة على Archive.org لهذا العنوان — يمكنك تشغيل الفيديو مباشرة من قسم <b>🎬 دروس الفيديو</b> بالأعلى، أو الضغط على <b>📥 حفظ بدون نت</b> بجانب أي حلقة فيديو.</div>`;
      return;
    }

    window.__cvAltCollections = docs.map(d => ({
      id: d.identifier,
      title: Array.isArray(d.title) ? d.title[0] : (d.title || d.identifier),
      mt: d.mediatype === 'movies' ? '🎬 فيديو' : '🎧 صوتي'
    }));

    if (autoExpandBest && docs[0]) {
      loadArchiveCourseEpisodes(docs[0].identifier, window.__cvAltCollections[0].title, title);
      return;
    }

    box.innerHTML = window.__cvAltCollections.map(d => `
      <div class="course-ep-row">
        <div style="flex:1;min-width:160px;">
          <span class="badge" style="font-size:0.68rem;">${d.mt}</span>
          <strong style="display:block;font-size:0.83rem;margin-top:2px;">${d.title}</strong>
        </div>
        <button type="button" class="btn btn-sm btn-gold" onclick="loadArchiveCourseEpisodes('${escapeJs(d.id)}', '${escapeJs(d.title)}', '${escapeJs(title)}')">📂 عرض الحلقات</button>
      </div>
    `).join('');
  } catch (e) {
    box.innerHTML = `<div class="meta" style="font-size:0.82rem;">⚠️ أنت بدون اتصال حالياً — افتح تبويب <b>📥 تحميلاتي بدون نت</b> لتشغيل الحلقات المحفوظة!</div>`;
  }
};

window.loadArchiveCourseEpisodes = async function(identifier, itemTitle, courseName) {
  const box = document.getElementById('cvArchiveMediaBox');
  if (!box) return;
  box.innerHTML = `<div class="loader">⏳ جاري استخراج الحلقات والجودات القابلة للتشغيل والحفظ أوفلاين...</div>`;
  try {
    const meta = await fetchJsonWithTimeout(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, 7500);
    const files = (meta && meta.files) || [];
    // Strictly keep mobile-playable formats (.mp4 H264, .webm, .mp3, .m4a, .ogg, .pdf) — skip .ogv/.mkv/.avi that fail in Android WebView!
    const mediaFiles = files.filter(f => {
      const n = String(f.name || '').toLowerCase();
      return (n.endsWith('.mp3') || n.endsWith('.mp4') || n.endsWith('.m4a') || n.endsWith('.ogg') || n.endsWith('.pdf'))
        && !n.includes('_thumb') && !n.includes('__ia_thumb') && !n.includes('_spectrogram');
    });

    if (!mediaFiles.length) {
      box.innerHTML = `<div class="meta" style="font-size:0.82rem;">لا توجد ملفات MP4/MP3 متوافقة مع الهاتف في هذه السلسلة — جرّب تشغيل الفيديو من القسم العلوي.</div>`;
      return;
    }

    const groupsMap = new Map();
    mediaFiles.forEach(f => {
      const fname = String(f.name || '');
      const baseKey = fname.replace(/(_64kb|_vbr|\.ia)?\.(mp3|mp4|m4a|ogg|pdf)$/i, '').trim();
      const qInfo = classifyArchiveFileQuality(f);
      const dlUrl = `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(fname).replace(/%2F/g, '/')}`;
      const displayTitle = (f.title || baseKey).replace(/\.(mp3|mp4|m4a|ogg|pdf)$/i, '');
      if (!groupsMap.has(baseKey)) {
        groupsMap.set(baseKey, { baseKey, label: displayTitle, courseTitle: courseName || itemTitle, selectedQKey: '', variants: [] });
      }
      const g = groupsMap.get(baseKey);
      if (!g.variants.some(v => v.qKey === qInfo.qKey && v.sizeMb === qInfo.sizeMb)) {
        g.variants.push({ ...qInfo, url: dlUrl });
      }
    });

    currentGroupedEpisodes = Array.from(groupsMap.values())
      .map(g => { g.variants.sort((a, b) => a.rank - b.rank); return g; })
      .sort((a, b) => a.baseKey.localeCompare(b.baseKey, 'ar', { numeric: true }))
      .slice(0, 100);

    window.__cvCurrentIdentifier = identifier;
    window.__cvCurrentItemTitle = itemTitle;
    renderGroupedEpisodesUI();
  } catch (e) {
    box.innerHTML = `<div class="meta">⚠️ تعذّر استخراج الحلقات حالياً — تأكد من اتصال الإنترنت.</div>`;
  }
};

window.onEpisodeQualityChanged = function(epIdx, qKey) {
  if (!currentGroupedEpisodes[epIdx]) return;
  currentGroupedEpisodes[epIdx].selectedQKey = qKey;
  renderGroupedEpisodesUI();
  if (currentPlayingEpIdx === epIdx) playCourseEpisodeInApp(epIdx);
};

function renderGroupedEpisodesUI() {
  const box = document.getElementById('cvArchiveMediaBox');
  if (!box) return;
  const identifier = window.__cvCurrentIdentifier || '';
  const itemTitle = window.__cvCurrentItemTitle || '';
  const zipAllUrl = `https://archive.org/compress/${encodeURIComponent(identifier)}/formats=VBR%20MP3,MPEG4,TEXT%20PDF`;

  const altSwitcher = (window.__cvAltCollections && window.__cvAltCollections.length > 1)
    ? `<div style="margin-bottom:8px;">
        <div class="meta" style="font-size:0.72rem;font-weight:700;margin-bottom:4px;">📚 سلاسل أخرى مطابقة (اضغط للتبديل):</div>
        <div class="chips" style="margin:0;">
          ${window.__cvAltCollections.map(d => `<button type="button" class="chip ${d.id === identifier ? 'active' : ''}" style="font-size:0.72rem;padding:3px 8px;" onclick="loadArchiveCourseEpisodes('${escapeJs(d.id)}', '${escapeJs(d.title)}', '${escapeJs(itemTitle)}')">${d.mt} ${d.title.slice(0, 34)}</button>`).join('')}
        </div>
      </div>`
    : '';

  box.innerHTML = `
    ${altSwitcher}
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
      <span class="badge" style="background:rgba(16,185,129,0.16);color:#059669;">✅ ${currentGroupedEpisodes.length} حلقة جاهزة للحفظ بدون نت</span>
      <a class="btn btn-sm btn-outline" href="${zipAllUrl}" target="_blank" rel="noopener">📦 تحميل الكل (ZIP)</a>
    </div>
    <div style="max-height:290px;overflow-y:auto;">
      ${currentGroupedEpisodes.map((ep, idx) => {
        const chosen = pickBestVariantForEpisode(ep);
        if (!chosen) return '';
        const saved = isMediaSavedOffline(chosen.url);
        const qSelectHtml = ep.variants.length > 1
          ? `<select class="tool-input" style="padding:2px 5px;font-size:0.71rem;width:auto;" onchange="onEpisodeQualityChanged(${idx}, this.value)">
              ${ep.variants.map(v => `<option value="${v.qKey}" ${v.url === chosen.url ? 'selected' : ''}>${v.qLabel}${v.sizeMb ? ` (${v.sizeMb}MB)` : ''}</option>`).join('')}
            </select>`
          : `<span class="badge" style="font-size:0.66rem;">${chosen.qLabel}${chosen.sizeMb ? ` • ${chosen.sizeMb} MB` : ''}</span>`;

        return `<div class="course-ep-row ${currentPlayingEpIdx === idx ? 'playing' : ''}" id="cvEp_${idx}">
          <div style="flex:1;min-width:140px;word-break:break-word;">
            <b>${idx + 1}.</b> ${ep.label}
            <div style="margin-top:3px;">${qSelectHtml}</div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
            ${chosen.kind === 'pdf'
              ? `<a class="btn btn-sm btn-gold" href="${chosen.url}" target="_blank" rel="noopener">📖 فتح</a>`
              : `<button type="button" class="btn btn-sm btn-gold" onclick="playCourseEpisodeInApp(${idx})">${chosen.kind === 'video' ? '▶️ مشاهدة' : '🎧 استماع'}</button>`
            }
            <button type="button" class="btn btn-sm btn-outline" style="${saved ? 'background:#059669;color:#fff;border-color:#059669;' : ''}" onclick="saveEpisodeOfflineInApp('${escapeJs(chosen.url)}', '${escapeJs(ep.label)}', '${chosen.kind}', '${escapeJs(ep.courseTitle)}', this, '${escapeJs(chosen.qLabel)}')">${saved ? '✅ محفوظ' : '📥 حفظ بدون نت'}</button>
          </div>
        </div>`;
      }).join('')}
    </div>
  `;
}

window.playCourseEpisodeInApp = async function(epIdx) {
  const ep = currentGroupedEpisodes[epIdx];
  if (!ep) return;
  const chosen = pickBestVariantForEpisode(ep);
  if (!chosen) return;
  currentPlayingEpIdx = epIdx;

  const box = document.getElementById('cvPlayerBox');
  const stage = document.getElementById('cvVideoStage');
  const emb = document.getElementById('cvEmbedFrame');
  const vEl = document.getElementById('cvVideoPlayer');
  const aEl = document.getElementById('cvAudioPlayer');
  const ctrl = document.getElementById('cvHtml5Controls');
  const tEl = document.getElementById('cvNowPlayingTitle');
  const hint = document.getElementById('cvPlayerHint');
  if (!box || !vEl || !aEl) return;

  // Stop embedded iframe if running
  if (emb) { emb.src = 'about:blank'; emb.style.display = 'none'; }

  const offlineBlobUrl = await getOfflineBlobUrl(chosen.url);
  const srcUrl = offlineBlobUrl || chosen.url;

  box.style.display = 'block';
  if (ctrl) ctrl.style.display = 'flex';
  if (hint) hint.style.display = 'none';
  if (tEl) tEl.textContent = (offlineBlobUrl ? '📴 (بدون نت) ' : '') + `${ep.label} • ${chosen.qLabel}`;
  document.querySelectorAll('#cvArchiveMediaBox .course-ep-row.playing').forEach(r => r.classList.remove('playing'));
  const row = document.getElementById('cvEp_' + epIdx);
  if (row) row.classList.add('playing');

  const onEndedNext = () => {
    const chk = document.getElementById('cvAutoNextChk');
    if (chk && chk.checked && epIdx + 1 < currentGroupedEpisodes.length) {
      const nxt = pickBestVariantForEpisode(currentGroupedEpisodes[epIdx + 1]);
      if (nxt && nxt.kind !== 'pdf') playCourseEpisodeInApp(epIdx + 1);
    }
  };

  if (chosen.kind === 'video') {
    aEl.pause(); aEl.style.display = 'none'; aEl.onended = null;
    if (stage) stage.style.display = 'block';
    vEl.style.display = 'block';
    vEl.onerror = () => {
      // Auto-fallback to next playable variant if codec unsupported on device
      const alt = ep.variants.find(v => v.url !== chosen.url && v.kind !== 'pdf');
      if (alt) {
        ep.selectedQKey = alt.qKey;
        playCourseEpisodeInApp(epIdx);
      } else if (hint) {
        hint.style.display = 'block';
        hint.textContent = '⚠️ صيغة هذا الفيديو غير مدعومة على هذا المتصفح — اضغط «📥 حفظ بدون نت» أو شغّل الفيديو من القسم العلوي.';
      }
    };
    vEl.src = srcUrl;
    vEl.onended = onEndedNext;
    vEl.play().catch(() => {});
  } else {
    vEl.pause(); vEl.style.display = 'none'; vEl.onended = null;
    if (stage) stage.style.display = 'none';
    aEl.style.display = 'block';
    aEl.src = srcUrl;
    aEl.onended = onEndedNext;
    aEl.play().catch(() => {});
  }
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

window.searchLiveArchiveCourses = async function() {
  const qInp = (document.getElementById('courseSearchInp') && document.getElementById('courseSearchInp').value.trim()) || '';
  const q = qInp || (courseFilterScholar !== 'all' ? courseFilterScholar : 'دروس شرعية');
  const card = document.getElementById('courseLiveArchiveCard');
  const list = document.getElementById('courseLiveArchiveList');
  if (!card || !list) return;
  card.style.display = 'block';
  list.innerHTML = '<div class="loader" style="grid-column:1/-1;">⏳ جاري البحث في الفيديوهات والأرشيف للتشغيل والتحميل أوفلاين...</div>';
  card.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const tokens = extractKeyTokens(q).slice(0, 3);
  const qCore = tokens.length ? `(${tokens.join(' AND ')})` : `(${q})`;

  try {
    const [ytRes, archRes] = await Promise.allSettled([
      fetchJsonWithTimeout(`${MANARAH_INAPP_VIDEO_API}?q=${encodeURIComponent(q)}&max=8`, 6500),
      fetchJsonWithTimeout(`https://archive.org/advancedsearch.php?q=${encodeURIComponent(qCore + ' AND mediatype:(audio OR movies) AND NOT access-restricted-item:true')}&fl[]=identifier,title,mediatype,creator&rows=12&output=json`, 6500)
    ]);

    const ytItems = (ytRes.status === 'fulfilled' && ytRes.value && ytRes.value.items) || [];
    const archDocs = (archRes.status === 'fulfilled' && archRes.value && archRes.value.response && archRes.value.response.docs) || [];

    window.__cvResolvedVideos = ytItems;

    let html = '';
    if (ytItems.length) {
      html += ytItems.map((v, i) => `
        <div class="course-card">
          <div>
            <img src="${v.thumb}" style="width:100%;height:110px;object-fit:cover;border-radius:10px;margin-bottom:6px;" loading="lazy" alt="" />
            <span class="badge">🎬 فيديو مباشر داخل منارة${v.duration ? ' • ' + v.duration : ''}</span>
            <h4 style="margin:5px 0 3px;font-size:0.88rem;">${v.title}</h4>
            <div class="meta" style="font-size:0.75rem;">👤 ${v.author || 'درس مرئي'}</div>
          </div>
          <div class="card-actions">
            <button type="button" class="btn btn-sm btn-gold" style="flex:1;" onclick="openDirectInAppVideoModal(${i})">▶️ مشاهدة داخل منارة</button>
          </div>
        </div>
      `).join('');
    }
    if (archDocs.length) {
      html += archDocs.map(d => {
        const t = Array.isArray(d.title) ? d.title[0] : (d.title || d.identifier);
        const by = Array.isArray(d.creator) ? d.creator[0] : (d.creator || 'أرشيف الدروس');
        const mt = d.mediatype === 'movies' ? '🎬 فيديو' : '🎧 صوتي';
        return `<div class="course-card">
          <div>
            <span class="badge" style="background:rgba(16,185,129,0.14);color:#059669;">${mt} • تحميل أوفلاين</span>
            <h4 style="margin:6px 0 3px;font-size:0.88rem;">${t}</h4>
            <div class="meta" style="font-size:0.75rem;">👤 ${by}</div>
          </div>
          <div class="card-actions">
            <button type="button" class="btn btn-sm btn-gold" style="flex:1;" onclick="openDirectArchiveCourseModal('${escapeJs(d.identifier)}', '${escapeJs(t)}')">📥 تشغيل وحفظ أوفلاين</button>
          </div>
        </div>`;
      }).join('');
    }

    list.innerHTML = html || '<div class="loader" style="grid-column:1/-1;">لم يتم العثور على نتائج مطابقة — جرّب اسم الشيخ أو عنوان الدورة مختصراً.</div>';
  } catch (e) {
    list.innerHTML = '<div class="loader" style="grid-column:1/-1;">⚠️ تعذّر الاتصال بالخادم — تأكد من الإنترنت أو افتح «📥 تحميلاتي بدون نت».</div>';
  }
};

window.openDirectInAppVideoModal = function(vIdx) {
  const v = window.__cvResolvedVideos && window.__cvResolvedVideos[vIdx];
  if (!v) return;
  currentOpenCourseIdx = -1;
  if (document.getElementById('cvModalTitle')) document.getElementById('cvModalTitle').textContent = `🎬 ${v.title}`;
  const body = document.getElementById('cvModalBody');
  if (!body) return;
  body.innerHTML = `
    ${buildInAppMediaPlayerMarkup()}
    <div class="fed-box" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div>
        <strong style="font-size:0.88rem;">${v.title}</strong>
        <div class="meta" style="font-size:0.76rem;">👤 ${v.author || 'أكاديمية منارة'} ${v.duration ? '• ⏱️ ' + v.duration : ''}</div>
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        ${buildQualityPickerInlineHtml()}
        <button type="button" class="btn btn-sm btn-gold" onclick="downloadDirectStreamForVideo('${v.id}', '${escapeJs(v.title)}', '${escapeJs(v.author || v.title)}', this)">📥 حفظ بدون نت</button>
      </div>
    </div>
  `;
  openModal('courseViewerModal');
  playResolvedVideoInApp(vIdx, v.title);
};

window.openDirectArchiveCourseModal = function(identifier, title) {
  currentOpenCourseIdx = -1;
  window.__cvAltCollections = [];
  if (document.getElementById('cvModalTitle')) document.getElementById('cvModalTitle').textContent = `📦 ${title}`;
  const body = document.getElementById('cvModalBody');
  if (!body) return;
  body.innerHTML = `
    ${buildInAppMediaPlayerMarkup()}
    <div class="tool-box" style="box-shadow:none;border-color:#059669;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
        <strong style="color:#059669;font-size:0.88rem;">📥 الحلقات المتاحة للتشغيل والحفظ أوفلاين:</strong>
        ${buildQualityPickerInlineHtml()}
      </div>
      <div id="cvArchiveMediaBox"><div class="loader">⏳ جاري استخراج الحلقات والجودات المتاحة...</div></div>
    </div>
  `;
  openModal('courseViewerModal');
  loadArchiveCourseEpisodes(identifier, title, title);
};
