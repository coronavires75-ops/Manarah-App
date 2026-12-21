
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
  document.getElementById('themeBtn').textContent = isDark ? '☀️ نهاري' : '🌙 ليلي';
}
if (localStorage.getItem('manarah_theme') === 'dark') toggleTheme();

function switchTab(tab) {
  document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('tab-' + tab);
  if (target) target.classList.add('active');
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'books' && !document.getElementById('booksResults').innerHTML) searchArchiveBooks();
  if (tab === 'quran' && !document.getElementById('surahList').innerHTML) renderSurahList();
  if (tab === 'hadith' && !allHadiths.length) loadHadithBook();
  if (tab === 'saved') renderSaved();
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

/* =================== 1. ISLAMIC WEBSITES DB & FEDERATED SEARCH =================== */
function buildSiteSearchUrl(site, query) {
  const q = query.trim();
  if (!q) return site.url;
  if (site.nativeSearch) return site.nativeSearch.replace('{q}', encodeURIComponent(q));
  return `https://www.google.com/search?q=${encodeURIComponent('site:' + site.domain + ' ' + q)}`;
}

function quickFedSearch(q) {
  document.getElementById('federatedQueryInput').value = q;
  runFederatedSearch();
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

function runFederatedSearch() {
  const raw = document.getElementById('federatedQueryInput').value.trim();
  if (!raw) return;
  const area = document.getElementById('federatedResultsArea');
  area.style.display = 'block';
  document.getElementById('fedSearchHeading').textContent = `نتائج البحث الشامل عن: «${raw}»`;

  const terms = expandColloquialWords(raw).filter(t => t.length > 1);
  const db = (typeof LOCAL_FATWA_ENC_DB !== 'undefined') ? LOCAL_FATWA_ENC_DB : [];
  const scored = db.map(item => {
    const hay = normalizeAr(`${item.title} ${item.keywords} ${item.summary} ${item.details}`);
    let score = 0;
    terms.forEach(t => { if (hay.includes(t)) score += (normalizeAr(item.title + ' ' + item.keywords).includes(t) ? 2 : 1); });
    return { item, score };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);

  const localBox = document.getElementById('fedLocalMatches');
  if (scored.length) {
    localBox.innerHTML = `<h4 style="margin-bottom:8px;color:var(--gold);">✅ إجابات موثقة جاهزة من القاعدة المدمجة (تعمل بدون نت):</h4>` +
      scored.map(({ item }) => `
        <div class="fatwa-hit">
          <span class="badge">${item.cat} • ${item.source}</span>
          <h3 style="margin:6px 0;">${item.title}</h3>
          <p><strong>الخلاصة:</strong> ${item.summary}</p>
          <p style="margin-top:6px;"><strong>الدليل:</strong> ${item.evidence}</p>
          <p class="meta" style="margin-top:6px;"><strong>التفصيل الفقهي:</strong> ${item.details}</p>
          <div class="card-actions" style="margin-top:8px;">
            <button class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(item.title + '\\n' + item.summary + '\\n' + item.evidence)}')">📋 نسخ</button>
            <button class="btn btn-sm btn-gold" onclick="saveItem('فتوى موثقة', '${escapeJs(item.title)}', '${escapeJs(item.summary + '\\n\\nالدليل: ' + item.evidence + '\\n\\nالمصدر: ' + item.source)}')">🔖 حفظ</button>
          </div>
        </div>
      `).join('');
  } else {
    localBox.innerHTML = `<div class="meta" style="margin-bottom:8px;">💡 لم يُعثر على مطابقة مباشرة في القاعدة المدمجة — افتح النتائج من كبرى المواقع بالأسفل أو اضغط <strong>«🔎 بحث موسوعي شامل»</strong> للبحث في الآيات والكتب والسير أيضاً.</div>`;
  }

  const sites = (typeof ISLAMIC_SITES_DB !== 'undefined') ? ISLAMIC_SITES_DB : [];
  const topIds = ['islamweb', 'islamqa', 'binbaz', 'binothaimin', 'dorar_hadith', 'shamela', 'turath', 'tafsir_app', 'alifta', 'daralifta', 'islamway', 'alukah'];
  const prioritySites = topIds.map(id => sites.find(s => s.id === id)).filter(Boolean);

  document.getElementById('fedSitesLinks').innerHTML = prioritySites.map(s => {
    const searchUrl = buildSiteSearchUrl(s, raw);
    return `
      <div class="item-card" style="padding:12px;">
        <div>
          <span class="badge">${s.cat}</span>
          <h3 style="font-size:0.94rem;margin-top:4px;">${s.name}</h3>
          <div class="meta">${s.domain}</div>
        </div>
        <div class="card-actions">
          <a class="btn btn-sm btn-gold" href="${searchUrl}" target="_blank" rel="noopener">🔍 اعرض النتائج</a>
          <a class="btn btn-sm btn-outline" href="${s.url}" target="_blank" rel="noopener">🏠 الرئيسية</a>
        </div>
      </div>
    `;
  }).join('');
}

function synthesizeQueryWithAI() {
  const q = document.getElementById('federatedQueryInput').value.trim();
  if (!q) return;
  switchTab('ai');
  fillAndAsk(q);
}

function setSiteCategory(cat, btn) {
  currentSiteCat = cat;
  document.querySelectorAll('#siteCatChips .chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderSitesDirectory();
}

function renderSitesDirectory() {
  const sites = (typeof ISLAMIC_SITES_DB !== 'undefined') ? ISLAMIC_SITES_DB : [];
  document.getElementById('sitesCountBadge').textContent = sites.length;
  document.getElementById('statSites').textContent = sites.length;
  const q = normalizeAr(document.getElementById('siteFilterInput').value);
  const filtered = sites.filter(s => {
    const matchCat = currentSiteCat === 'الكل' || s.cat === currentSiteCat;
    const matchTxt = !q || normalizeAr(`${s.name} ${s.domain} ${s.cat} ${s.badge} ${s.desc}`).includes(q);
    return matchCat && matchTxt;
  });

  document.getElementById('sitesDirectoryGrid').innerHTML = filtered.map(s => `
    <div class="item-card">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="badge">${s.cat}</span>
          <span class="meta" style="font-weight:700;">${s.badge}</span>
        </div>
        <h3 style="margin-top:6px;">${s.name}</h3>
        <div class="meta" style="direction:ltr;text-align:right;margin-bottom:4px;">🔗 ${s.domain}</div>
        <p class="meta">${s.desc}</p>
      </div>
      <div>
        <div class="site-mini-search">
          <input id="mini_q_${s.id}" type="text" placeholder="ابحث داخل ${s.domain}..." onkeydown="if(event.key==='Enter') searchInsideSite('${s.id}')" />
          <button class="btn btn-sm btn-gold" onclick="searchInsideSite('${s.id}')">بحث</button>
        </div>
        <div class="card-actions" style="margin-top:8px;">
          <a class="btn btn-sm" href="${s.url}" target="_blank" rel="noopener">🌐 فتح الموقع</a>
          <button class="btn btn-sm btn-outline" onclick="saveItem('موقع إسلامي', '${escapeJs(s.name)}', '${escapeJs(s.desc + '\\nالرابط: ' + s.url)}')">🔖 حفظ</button>
        </div>
      </div>
    </div>
  `).join('') || '<div class="loader">لا يوجد موقع مطابق لبحثك.</div>';
}

function searchInsideSite(siteId) {
  const sites = (typeof ISLAMIC_SITES_DB !== 'undefined') ? ISLAMIC_SITES_DB : [];
  const site = sites.find(s => s.id === siteId);
  if (!site) return;
  const inp = document.getElementById('mini_q_' + siteId);
  const q = inp ? inp.value.trim() : '';
  window.open(buildSiteSearchUrl(site, q), '_blank', 'noopener');
}

/* =================== 2. MASSIVE BOOKS CATALOG + ARCHIVE.ORG =================== */
function initBooksCatalogUI() {
  const cats = (typeof BOOKS_CATEGORIES !== 'undefined') ? BOOKS_CATEGORIES : [];
  const allBooks = (typeof BOOKS_CATALOG_DB !== 'undefined') ? BOOKS_CATALOG_DB : [];
  document.getElementById('catalogCountBadge').textContent = allBooks.length;
  document.getElementById('statBooks').textContent = allBooks.length;
  document.getElementById('catalogCatChips').innerHTML =
    `<button class="chip active" onclick="setCatalogCat('الكل', this)">الكل (${allBooks.length})</button>` +
    cats.map(c => {
      const cnt = allBooks.filter(b => b.c === c).length;
      return `<button class="chip" onclick="setCatalogCat('${escapeJs(c)}', this)">${c} (${cnt})</button>`;
    }).join('');
  renderBooksCatalog();
}

function setCatalogCat(cat, btn) {
  currentCatalogCat = cat;
  catalogPage = 1;
  document.querySelectorAll('#catalogCatChips .chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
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
        <button class="btn btn-sm" onclick="searchBookFromCatalog('${escapeJs(b.t)}')">📖 اقرأ في الأرشيف</button>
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

function searchBookFromCatalog(title) {
  const cleanTitle = title.replace(/\(.*?\)/g, '').trim();
  document.getElementById('bookSearchInput').value = cleanTitle;
  searchArchiveBooks();
  document.getElementById('booksResults').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function searchArchiveBooks() {
  const q = document.getElementById('bookSearchInput').value.trim() || 'ابن القيم';
  const box = document.getElementById('booksResults');
  box.innerHTML = '<div class="loader">⏳ جاري البحث في أرشيف الكتب الإسلامية...</div>';
  try {
    const apiUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent('(' + smartQuery(q) + ') AND mediatype:texts')}&fl[]=identifier,title,creator,downloads&rows=18&page=1&output=json`;
    const res = await fetch(apiUrl);
    const data = await res.json();
    const docs = data?.response?.docs || [];
    if (!docs.length) {
      box.innerHTML = '<div class="loader">لم يتم العثور على نتائج مطابقة في الأرشيف، جرّب اسم الكتاب مختصراً.</div>';
      return;
    }
    box.innerHTML = docs.map(d => {
      const title = (Array.isArray(d.title) ? d.title[0] : d.title) || d.identifier;
      const creator = (Array.isArray(d.creator) ? d.creator[0] : d.creator) || 'مؤلف غير محدد';
      return `
        <div class="item-card">
          <div>
            <span class="badge">Archive.org</span>
            <h3 style="margin-top:4px;">${title}</h3>
            <div class="meta">✍️ ${creator}</div>
          </div>
          <div class="card-actions">
            <button class="btn btn-sm" onclick="openArchiveReader('${d.identifier}', '${escapeJs(title)}')">📖 قراءة مدمجة</button>
            <a class="btn btn-sm btn-outline" href="https://archive.org/details/${d.identifier}" target="_blank" rel="noopener">⬇️ PDF</a>
            <button class="btn btn-sm btn-gold" onclick="summarizeBookAI('${escapeJs(title)}', '${escapeJs(creator)}')">📋 بطاقة ومراجع</button>
          </div>
        </div>
      `;
    }).join('');
  } catch (e) {
    box.innerHTML = '<div class="loader">⚠️ تعذر الاتصال بـ Archive.org حالياً — يمكنك تصفح فهرس الـ 218 كتاباً أدناه أوفلاين.</div>';
  }
}

function openArchiveReader(identifier, title) {
  document.getElementById('modalTitle').textContent = '📖 ' + title;
  document.getElementById('modalToolbar').style.display = 'none';
  document.getElementById('modalBody').innerHTML = `
    <iframe src="https://archive.org/embed/${identifier}" style="width:100%;height:72vh;border:none;border-radius:10px;" allowfullscreen></iframe>
    <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
      <a class="btn btn-gold btn-sm" href="https://archive.org/details/${identifier}" target="_blank" rel="noopener">🔗 فتح وتحميل PDF من Archive.org</a>
    </div>
  `;
  openModal('readerModal');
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
    : 'كتاب متوفر للقراءة والتحميل عبر أرشيف الكتب الإسلامية والمكتبات التراثية الموثوقة.';

  // Find related books by same author or same category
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
        <button class="btn btn-sm btn-gold" onclick="closeModal('readerModal');switchTab('books');searchBookFromCatalog('${escapeJs(cleanTitle)}')">📖 قراءة في الأرشيف (Archive.org)</button>
        <a class="btn btn-sm" href="https://shamela.ws/search?q=${encodeURIComponent(cleanTitle)}" target="_blank" rel="noopener">📚 المكتبة الشاملة</a>
        <a class="btn btn-sm btn-outline" href="https://app.turath.io/?q=${encodeURIComponent(cleanTitle)}" target="_blank" rel="noopener">⚡ منصة تراث</a>
        <a class="btn btn-sm btn-outline" href="https://www.google.com/search?q=${encodeURIComponent('site:waqfeya.net ' + cleanTitle)}" target="_blank" rel="noopener">⬇️ مصوّر PDF (الوقفية)</a>
        <button class="btn btn-sm btn-outline" onclick="saveItem('كتاب مرجعي', '${escapeJs(title)}', '${escapeJs('المؤلف: ' + displayAuthor + '\\nالقسم: ' + displayCat + '\\n' + displayDesc)}')">🔖 حفظ</button>
      </div>
    </div>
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
}

/* =================== 3. COMPREHENSIVE ZERO-KEY SCHOLARLY RESEARCHER =================== */
const AR_STOPWORDS = new Set(['ما','هو','هي','هل','في','من','عن','على','الي','إلى','ان','أن','او','أو','و','مع','لا','لم','لن','كان','يكون','كيف','متى','اين','لماذا','ايه','إيه','ازاي','امتى','اللي','الذي','التي','ده','دي','عشان','علشان','يا','لو','بس','لي','له','لها','عنها','عنه','فيه','فيها','بين','كل','بعض','عند','حكم','ماحكم']);

function extractSmartTokens(rawQuery) {
  const expanded = expandColloquialWords(rawQuery);
  const tokens = new Set();
  expanded.forEach(w => {
    const clean = normalizeAr(w).replace(/[^\u0600-\u06FFa-z0-9]/gi, '');
    if (clean.length < 2 || AR_STOPWORDS.has(clean)) return;
    tokens.add(clean);
    // Strip common Arabic definite article / conjunction prefixes for better root matching
    if (clean.length > 4 && clean.startsWith('ال')) tokens.add(clean.slice(2));
    if (clean.length > 5 && /^(وال|بال|كال|فال|لل)/.test(clean)) tokens.add(clean.slice(3));
    if (clean.length > 4 && /^[وبفلك]/.test(clean)) tokens.add(clean.slice(1));
  });
  return Array.from(tokens);
}

function scoreTextMatch(haystack, titleText, tokens) {
  const h = normalizeAr(haystack);
  const t = normalizeAr(titleText);
  let score = 0;
  tokens.forEach(tok => {
    if (t.includes(tok)) score += 3;
    else if (h.includes(tok)) score += 1;
  });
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

async function askAI() {
  const raw = document.getElementById('aiInput').value.trim();
  if (!raw) return;
  const box = document.getElementById('aiResponseBox');
  const content = document.getElementById('aiResponseContent');
  box.style.display = 'block';

  const tokens = extractSmartTokens(raw);
  const mode = currentAiMode || 'شامل';

  // 1. Search Verified Offline Fatwas & Sharia Issues DB + User JSON DB
  const fatwaPool = (typeof LOCAL_FATWA_ENC_DB !== 'undefined') ? LOCAL_FATWA_ENC_DB : [];
  let userJsonDb = [];
  try { userJsonDb = JSON.parse(localStorage.getItem('manaraDB') || '[]'); } catch (e) {}

  const fatwaHits = fatwaPool.map(item => ({
    item,
    score: scoreTextMatch(`${item.cat} ${item.keywords} ${item.summary} ${item.evidence} ${item.details}`, `${item.title} ${item.keywords}`, tokens)
  })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 6);

  const userHits = userJsonDb.map(r => ({
    r,
    score: scoreTextMatch(`${r['باب'] || ''} ${r['جواب'] || ''}`, r['سؤال'] || '', tokens)
  })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);

  // 2. Search Curated 218+ Books Catalog
  const booksPool = (typeof BOOKS_CATALOG_DB !== 'undefined') ? BOOKS_CATALOG_DB : [];
  const bookHits = booksPool.map(b => ({
    b,
    score: scoreTextMatch(`${b.a} ${b.c} ${b.d}`, b.t, tokens)
  })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 6);

  // 3. Search 19 Full Stories & Practical Guides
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

  // 4. Select best official websites according to active mode
  const sites = (typeof ISLAMIC_SITES_DB !== 'undefined') ? ISLAMIC_SITES_DB : [];
  const modeSiteMap = {
    'فقه وفتوى': ['islamweb', 'islamqa', 'binbaz', 'binothaimin', 'dorar_fiqh', 'daralifta'],
    'عقيدة': ['dorar_aqeeda', 'islamqa', 'binbaz', 'kalemtayeb', 'bayanelislam', 'dorar_adyan'],
    'حديث وتخريج': ['dorar_hadith', 'sunnah_one', 'hadith_islamweb', 'alalbany', 'sunnah_com', 'hadeethenc'],
    'تفسير قرآن': ['tafsir_app', 'quran_com', 'tafsir_center', 'altafsir', 'surahquran', 'shamela'],
    'تاريخ وسير': ['tarajm', 'dorar_seerah', 'islamstory', 'seerah_islamweb', 'shamela', 'turath'],
    'بحث كتب': ['shamela', 'turath', 'waqfeya', 'archive_islamic', 'ketabonline', 'alukah'],
    'شامل': ['islamweb', 'islamqa', 'binbaz', 'binothaimin', 'dorar_hadith', 'tafsir_app', 'shamela', 'turath']
  };
  const chosenIds = modeSiteMap[mode] || modeSiteMap['شامل'];
  const prioritySites = chosenIds.map(id => sites.find(s => s.id === id)).filter(Boolean);

  // Build crisp structured HTML output immediately (0ms latency!)
  let htmlOut = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
    <span class="badge">🎯 نطاق البحث: ${mode}</span>
    <span class="meta">تم الفحص في 72 مسألة + 218 كتاباً + 19 سيرة + 65 موقعاً موثقاً</span>
  </div>`;

  // Section A: Verified Fatwas & Sharia Answers
  if (fatwaHits.length || userHits.length) {
    htmlOut += `<h3 class="section-title" style="font-size:1.02rem;margin-top:4px;">⚖️ إجابات ومسائل شرعية موثّقة (أوفلاين):</h3>`;
    htmlOut += fatwaHits.map(({ item }) => `
      <div class="fatwa-hit">
        <span class="badge">${item.cat} • ${item.source}</span>
        <h3 style="margin:6px 0;font-size:1rem;">${item.title}</h3>
        <p style="font-size:0.93rem;"><strong>الخلاصة:</strong> ${item.summary}</p>
        <p style="margin-top:6px;font-size:0.92rem;"><strong>الدليل:</strong> ${item.evidence}</p>
        <p class="meta" style="margin-top:6px;"><strong>التفصيل الفقهي:</strong> ${item.details}</p>
        <div class="card-actions" style="margin-top:8px;">
          <button class="btn btn-sm btn-outline" onclick="copyText('${escapeJs(item.title + '\\n' + item.summary + '\\nالدليل: ' + item.evidence)}')">📋 نسخ</button>
          <button class="btn btn-sm btn-gold" onclick="saveItem('فتوى موثقة', '${escapeJs(item.title)}', '${escapeJs(item.summary + '\\n\\nالدليل: ' + item.evidence + '\\nالمصدر: ' + item.source)}')">🔖 حفظ</button>
        </div>
      </div>
    `).join('');
    htmlOut += userHits.map(({ r }) => `
      <div class="fatwa-hit">
        <span class="badge">${r['باب'] || 'قاعدة المسائل'}</span>
        <h3 style="margin:6px 0;font-size:0.98rem;">${r['سؤال']}</h3>
        <p style="font-size:0.92rem;white-space:pre-line;">${r['جواب']}</p>
      </div>
    `).join('');
  }

  // Section B: Practical Guides if matched
  if (guideHits.length) {
    htmlOut += `<h3 class="section-title" style="font-size:1.02rem;margin-top:14px;">📘 أدلة عملية خطوة بخطوة:</h3>`;
    htmlOut += guideHits.map(({ g }) => `
      <details class="acc-box" open style="margin-bottom:10px;">
        <summary>${g.title}</summary>
        <div class="acc-body" style="display:flex;flex-direction:column;gap:5px;">
          ${g.steps.map(st => `<div>${st}</div>`).join('')}
        </div>
      </details>
    `).join('');
  }

  // Section C: Live Quran Verses Container (populated asynchronously from AlQuran.cloud — FREE, NO KEY!)
  htmlOut += `<div id="liveQuranSearchHits" style="margin-top:14px;"></div>`;

  // Section D: Matching Curated Books
  if (bookHits.length) {
    htmlOut += `<h3 class="section-title" style="font-size:1.02rem;margin-top:14px;">📚 أمهات الكتب المرتبطة ببحثك:</h3>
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
              <button class="btn btn-sm" onclick="switchTab('books');searchBookFromCatalog('${escapeJs(b.t)}')">📖 قراءة</button>
              <button class="btn btn-sm btn-gold" onclick="summarizeBookAI('${escapeJs(b.t)}', '${escapeJs(b.a)}')">📋 بطاقة</button>
            </div>
          </div>
        `).join('')}
      </div>`;
  }

  // Section E: Matching Sahaba & Prophets Stories
  if (storyHits.length) {
    htmlOut += `<h3 class="section-title" style="font-size:1.02rem;margin-top:14px;">🛡️ سير وقصص مرتبطة:</h3>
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

  // Section F: Official Verified Institutions Direct Deep Links
  htmlOut += `<h3 class="section-title" style="font-size:1.02rem;margin-top:14px;">🌐 البحث الموثّق المباشر في المصادر الرسمية (${mode}):</h3>
    <div class="grid">
      ${prioritySites.map(s => `
        <div class="item-card" style="padding:11px;">
          <div>
            <span class="badge">${s.cat}</span>
            <h3 style="font-size:0.9rem;margin-top:4px;">${s.name}</h3>
            <div class="meta">${s.domain}</div>
          </div>
          <div class="card-actions">
            <a class="btn btn-sm btn-gold" href="${buildSiteSearchUrl(s, raw)}" target="_blank" rel="noopener">🔍 اعرض الفتاوى والنتائج</a>
          </div>
        </div>
      `).join('')}
    </div>`;

  content.innerHTML = htmlOut;

  // Async Live Quran Search (Free AlQuran.cloud API — Zero Key!)
  const quranSearchTerm = tokens.find(t => t.length >= 3) || raw.split(/\s+/)[0];
  if (quranSearchTerm && quranSearchTerm.length >= 3 && navigator.onLine) {
    const qBox = document.getElementById('liveQuranSearchHits');
    if (qBox) {
      qBox.innerHTML = '<div class="meta">⏳ جاري البحث في آيات القرآن الكريم...</div>';
      try {
        const res = await fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(quranSearchTerm)}/all/ar`);
        if (res.ok) {
          const data = await res.json();
          const matches = (data && data.data && data.data.matches) ? data.data.matches.slice(0, 5) : [];
          if (matches.length) {
            qBox.innerHTML = `<h3 class="section-title" style="font-size:1.02rem;">📖 آيات قرآنية مرتبطة بكلمة «${quranSearchTerm}» (${data.data.count} نتيجة):</h3>` +
              matches.map(m => `
                <div class="fatwa-hit" style="border-right-color:#1E7E4A;">
                  <span class="badge">${m.surah.name} — آية ${m.numberInSurah}</span>
                  <div class="quran-text" style="font-size:1.3rem;margin:6px 0;">﴿${m.text}﴾</div>
                  <div class="card-actions">
                    <button class="btn btn-sm btn-gold" onclick="openSurah(${m.surah.number}, '${escapeJs(m.surah.name.replace('سورة ', ''))}');switchTab('quran');">📖 افتح السورة</button>
                    <button class="btn btn-sm btn-outline" onclick="openCardWithText('${escapeJs('﴿' + m.text + '﴾')}', '${escapeJs(m.surah.name + ' — آية ' + m.numberInSurah)}')">🎨 بطاقة</button>
                  </div>
                </div>
              `).join('');
          } else {
            qBox.innerHTML = '';
          }
        } else {
          qBox.innerHTML = '';
        }
      } catch (e) {
        qBox.innerHTML = '';
      }
    }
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

async function reloadCurrentSurahTafsir() {
  const tafsirEd = document.getElementById('tafsirSelect').value;
  try {
    const [rText, rTaf] = await Promise.all([
      fetch(`https://api.alquran.cloud/v1/surah/${currentSurahNum}/quran-uthmani`).then(r => r.json()),
      fetch(`https://api.alquran.cloud/v1/surah/${currentSurahNum}/${tafsirEd}`).then(r => r.json())
    ]);
    currentSurahAyahs = rText.data.ayahs;
    currentSurahTafsir = rTaf.data.ayahs;
    const savedQFont = parseInt(localStorage.getItem('manarah_quran_font') || '26', 10);
    document.getElementById('surahAyahs').innerHTML = currentSurahAyahs.map((a, idx) => `
      <div class="ayah-box" onclick="showAyahTafsir(${idx})">
        <div class="quran-text" style="font-size:${savedQFont}px;">${a.text} <span class="ayah-num">${a.numberInSurah}</span></div>
      </div>
    `).join('');
  } catch (e) {
    document.getElementById('surahAyahs').innerHTML = '<div class="loader">⚠️ تعذر تحميل السورة، تأكد من اتصال الإنترنت.</div>';
  }
}

function showAyahTafsir(idx) {
  const ayah = currentSurahAyahs[idx];
  const taf = currentSurahTafsir[idx];
  const surahName = SURAHS[currentSurahNum - 1] || '';
  saveLastQuranRead(currentSurahNum, surahName, ayah.numberInSurah);
  document.getElementById('modalTitle').textContent = `سورة ${surahName} — الآية (${ayah.numberInSurah})`;
  document.getElementById('modalToolbar').style.display = 'none';
  document.getElementById('modalBody').innerHTML = `
    <div class="quran-text" style="margin-bottom:14px;">${ayah.text}</div>
    <div class="ai-output" style="margin-top:0;"><strong>التفسير الميسر / الجلالين:</strong>\n${taf.text}</div>
    <div class="card-actions" style="margin-top:12px;">
      <button class="btn btn-sm btn-gold" onclick="saveItem('آية وتفسير', 'سورة ${surahName} (${ayah.numberInSurah})', '${escapeJs(ayah.text + '\\n' + taf.text)}')">🔖 حفظ</button>
      <button class="btn btn-sm" onclick="aiCompareTafsir('${escapeJs(surahName)}', ${ayah.numberInSurah}, '${escapeJs(ayah.text)}')">📚 أمهات التفاسير (ابن كثير والسعدي والطبري والقرطبي)</button>
      <button class="btn btn-sm btn-outline" onclick="closeModal('readerModal');openCardWithText('${escapeJs('﴿' + ayah.text + '﴾')}', '${escapeJs('سورة ' + surahName + ' — آية ' + ayah.numberInSurah)}')">🎨 تصميم بطاقة للآية</button>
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
      `<div class="card-actions" style="margin-top:4px;">
        <a class="btn btn-sm btn-gold" href="https://tafsir.app/${sNum}/${num}" target="_blank" rel="noopener">🌐 مقارنة 40+ تفسيراً في الباحث القرآني</a>
      </div></div>`;
  } else {
    box.innerHTML = `<div class="fed-box" style="margin-top:10px;">
      <p class="meta" style="margin-bottom:8px;">⚠️ تعذّر جلب التفاسير الإضافية الآن (تأكد من الإنترنت)، يمكنك فتح مقارنة أكثر من 40 تفسيراً مباشرة:</p>
      <a class="btn btn-sm btn-gold" href="https://tafsir.app/${sNum}/${num}" target="_blank" rel="noopener">🌐 افتح الآية في الباحث القرآني (tafsir.app)</a>
    </div>`;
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
  const shortQuery = text.replace(/[\u064B-\u065F\u0670\u0640]/g, '').split(/\s+/).slice(0, 9).join(' ');
  const isSahihayn = /البخاري|مسلم/.test(book);
  const gradeBadge = isSahihayn
    ? '✅ صحيح — أخرجه أحد الصحيحين اللذين تلقتهما الأمة بالقبول'
    : '📌 من دواوين السنة المعتمدة — تحقق من درجته الدقيقة وشرحه عبر الدرر السنية أو الباحث الحديثي أدناه';

  // Find any related offline fatwa or issue
  const tokens = extractSmartTokens(shortQuery);
  const relatedFatwas = ((typeof LOCAL_FATWA_ENC_DB !== 'undefined') ? LOCAL_FATWA_ENC_DB : [])
    .map(item => ({ item, score: scoreTextMatch(`${item.title} ${item.keywords} ${item.evidence}`, item.title, tokens) }))
    .filter(x => x.score >= 2).sort((a, b) => b.score - a.score).slice(0, 2);

  document.getElementById('modalTitle').textContent = `🔍 تخريج وفحص الحديث (${book} #${num})`;
  document.getElementById('modalToolbar').style.display = 'none';
  document.getElementById('modalBody').innerHTML = `
    <span class="badge" style="margin-bottom:8px;">${gradeBadge}</span>
    <div class="hadith-text" style="background:var(--bg);padding:14px;border-radius:12px;border-right:4px solid var(--gold);">${text}</div>
    <div class="card-actions" style="margin:12px 0;">
      <a class="btn btn-sm btn-gold" href="https://dorar.net/hadith/search?q=${encodeURIComponent(shortQuery)}" target="_blank" rel="noopener">🔍 تخريج الدرر السنية</a>
      <a class="btn btn-sm" href="https://sunnah.one/?q=${encodeURIComponent(shortQuery)}" target="_blank" rel="noopener">⚡ الباحث الحديثي</a>
      <a class="btn btn-sm btn-outline" href="https://www.google.com/search?q=${encodeURIComponent('site:islamweb.net شرح حديث ' + shortQuery)}" target="_blank" rel="noopener">📖 شرح إسلام ويب</a>
      <a class="btn btn-sm btn-outline" href="https://app.turath.io/?q=${encodeURIComponent(shortQuery)}" target="_blank" rel="noopener">🏛️ شروح تراث</a>
      <button class="btn btn-sm btn-outline" onclick="closeModal('readerModal');openCardWithText('${escapeJs(text.slice(0, 240))}', '${escapeJs(book + ' — حديث #' + num)}')">🎨 بطاقة للحديث</button>
    </div>
    ${relatedFatwas.length ? `
      <h4 style="margin:10px 0 6px;color:var(--gold);font-size:0.93rem;">⚖️ مسائل فقهية مرتبطة في القاعدة المدمجة:</h4>
      ${relatedFatwas.map(({ item }) => `
        <div class="fatwa-hit">
          <h4 style="font-size:0.94rem;margin-bottom:4px;">${item.title}</h4>
          <p style="font-size:0.88rem;">${item.summary}</p>
        </div>
      `).join('')}
    ` : ''}
  `;
  openModal('readerModal');
}

/* =================== 6. SAHABA & PROPHETS STORIES =================== */
function renderStories(filter = 'all') {
  const baseStories = (typeof STORIES_DB !== 'undefined') ? STORIES_DB : [];
  const custom = JSON.parse(localStorage.getItem('manarah_custom_stories') || '[]');
  const combined = [...custom, ...baseStories].filter(s => filter === 'all' || s.cat === filter);
  document.getElementById('storiesGrid').innerHTML = combined.map(s => `
    <div class="item-card">
      <div>
        <span class="badge">${s.cat} • ${s.chapters.length} فصول</span>
        <h3 style="margin-top:5px;">${s.title}</h3>
        <div class="meta">${s.sub}</div>
      </div>
      <div class="card-actions">
        <button class="btn btn-sm btn-gold" onclick="openStoryReader('${s.id}')">📖 اقرأ القصة كاملة</button>
      </div>
    </div>
  `).join('');
}

function filterStories(cat, btn) {
  document.querySelectorAll('#storyCatChips .chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderStories(cat);
}

function openStoryReader(id) {
  const baseStories = (typeof STORIES_DB !== 'undefined') ? STORIES_DB : [];
  const custom = JSON.parse(localStorage.getItem('manarah_custom_stories') || '[]');
  const s = [...custom, ...baseStories].find(x => x.id === id);
  if (!s) return;
  document.getElementById('modalTitle').textContent = s.title;
  document.getElementById('modalToolbar').style.display = 'flex';
  document.getElementById('modalBody').innerHTML = s.chapters.map(c =>
    `<h4 class="chapter-title">${c.h}</h4><p class="story-para" style="font-size:${readerFontSize}px;">${c.p}</p>`
  ).join('');
  document.getElementById('modalSaveBtn').onclick = () => saveItem('سيرة وقصة', s.title, s.chapters.map(c => c.h + '\n' + c.p).join('\n\n'));
  openModal('readerModal');
}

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

  // Check if biography already exists locally
  const localMatch = all.find(s => normalizeAr(s.title).includes(qNorm) || qNorm.includes(normalizeAr(s.title).split(' ')[0]) && normalizeAr(s.title + ' ' + s.sub).includes(qNorm));
  if (localMatch) {
    openStoryReader(localMatch.id);
    return;
  }

  // Otherwise show verified scholarly biography references (Tarajm, Dorar History, IslamStory, Siyar A'lam Al-Nubala)
  const booksMatch = ((typeof BOOKS_CATALOG_DB !== 'undefined') ? BOOKS_CATALOG_DB : [])
    .filter(b => normalizeAr(b.t + ' ' + b.a + ' ' + b.d).includes(qNorm)).slice(0, 4);

  document.getElementById('modalTitle').textContent = '🛡️ ترجمة وسيرة: ' + name;
  document.getElementById('modalToolbar').style.display = 'none';
  document.getElementById('modalBody').innerHTML = `
    <div class="fed-box">
      <h3 style="margin-bottom:6px;">📖 المصادر التاريخية الموثّقة لسيرة «${name}»</h3>
      <p class="meta" style="margin-bottom:12px;">اضغط على أي مرجع معتمد لقراءة الترجمة الكاملة الموثّقة من كتب الطبقات والتراجم:</p>
      <div class="card-actions">
        <a class="btn btn-sm btn-gold" href="https://tarajm.com/search?q=${encodeURIComponent(name)}" target="_blank" rel="noopener">🏛️ موسوعة تراجم (Tarajm)</a>
        <a class="btn btn-sm" href="https://dorar.net/history/search?q=${encodeURIComponent(name)}" target="_blank" rel="noopener">📜 الموسوعة التاريخية (الدرر السنية)</a>
        <a class="btn btn-sm btn-outline" href="https://www.google.com/search?q=${encodeURIComponent('site:islamstory.com ' + name)}" target="_blank" rel="noopener">🌍 قصة الإسلام</a>
        <a class="btn btn-sm btn-outline" href="https://shamela.ws/search?q=${encodeURIComponent('سير أعلام النبلاء ' + name)}" target="_blank" rel="noopener">📚 سير أعلام النبلاء (الشاملة)</a>
      </div>
    </div>
    ${booksMatch.length ? `
      <h4 style="margin:12px 0 6px;color:var(--gold);font-size:0.93rem;">📚 مؤلفات أو كتب مرتبطة بـ «${name}» في مكتبة منارة:</h4>
      <div class="grid">
        ${booksMatch.map(b => `
          <div class="item-card" style="padding:11px;">
            <h4 style="font-size:0.9rem;">${b.t}</h4>
            <div class="meta">✍️ ${b.a}</div>
            <button class="btn btn-sm btn-outline" style="margin-top:6px;" onclick="summarizeBookAI('${escapeJs(b.t)}', '${escapeJs(b.a)}')">📋 عرض الكتاب</button>
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;
  openModal('readerModal');
}

/* =================== 7. AZKAR & 99 NAMES =================== */
function switchAzkarSub(sub, btn) {
  document.querySelectorAll('#azkarCatChips .chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const box = document.getElementById('azkarContainer');
  if (sub === 'names') {
    const names = (typeof NAMES_99_DB !== 'undefined') ? NAMES_99_DB : [];
    box.innerHTML = `<div class="names-grid">` +
      names.map(([n, m], i) => `
        <div class="item-card" style="text-align:center;padding:12px;">
          <span class="badge" style="margin:0 auto;">${i + 1}</span>
          <h3 style="font-family:'Amiri',serif;font-size:1.38rem;margin:4px 0;">${n}</h3>
          <p class="meta" style="font-size:0.78rem;">${m}</p>
        </div>
      `).join('') + `</div>`;
    return;
  }
  const items = (typeof AZKAR_DB !== 'undefined' && AZKAR_DB[sub]) ? AZKAR_DB[sub] : [];
  box.innerHTML = items.map(z => `
    <div class="zikr-card">
      <div class="hadith-text" style="margin:0;">${z.t}</div>
      <button class="zikr-btn" data-left="${z.n}" onclick="countZikr(this)">المتبقي: ${z.n}</button>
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
  } else {
    btn.textContent = 'المتبقي: ' + left;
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
      labels.map(([k, a]) => `<div class="prayer-cell">${a}<b>${t[k].split(' ')[0]}</b></div>`).join('') +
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
      const res = await getJson(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}`);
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
          const res = await getJson(`https://api.aladhan.com/v1/timings?latitude=${coords.latitude}&longitude=${coords.longitude}`);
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

  // Pro Smart Tasbih (Presets + Target + Progress Ring + Haptic Vibration + Lifetime Total)
  let tasState = JSON.parse(localStorage.getItem('manarah_pro_tasbih') || '{"idx":0,"count":0,"rounds":0,"total":0,"target":100}');
  const tasPresets = (typeof TASBIH_PRESETS_DB !== 'undefined') ? TASBIH_PRESETS_DB : [{text:'سبحان الله',target:33}];
  $('tasPresetSel').innerHTML = tasPresets.map((p, i) => `<option value="${i}">${p.text.slice(0, 48)}</option>`).join('');
  $('tasPresetSel').value = String(tasState.idx || 0);
  $('tasTargetSel').value = String(tasState.target !== undefined ? tasState.target : 100);

  window.updateTasbihUI = function() {
    const idx = parseInt($('tasPresetSel').value || '0', 10);
    const target = parseInt($('tasTargetSel').value || '0', 10);
    tasState.idx = idx;
    tasState.target = target;
    $('tasActiveText').textContent = (tasPresets[idx] || tasPresets[0]).text;
    $('tas').textContent = tasState.count;
    const pct = target > 0 ? Math.min(100, Math.round((tasState.count / target) * 100)) : 100;
    $('tasProgressFill').style.width = pct + '%';
    $('tasStatsLine').textContent = `الدورة: ${tasState.count}${target > 0 ? ' / ' + target : ''} • الجولات المكتملة: ${tasState.rounds} • الإجمالي الكلي: ${tasState.total}`;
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
    const target = parseInt($('tasTargetSel').value || '0', 10);
    tasState.count++;
    tasState.total++;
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
  $('tasR').onclick = () => {
    tasState.count = 0;
    updateTasbihUI();
  };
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

  // Live Interactive SVG Qibla Compass (GPS + DeviceOrientation Sensor)
  let qiblaBearing = 136; // Default approx for Cairo/Egypt until GPS
  let compassListening = false;

  function applyCompassRotation(deviceHeading) {
    const svg = $('qiblaCompassSvg');
    const arrow = $('qiblaArrowGroup');
    if (arrow) arrow.setAttribute('transform', `rotate(${qiblaBearing} 100 100)`);
    if (svg && deviceHeading !== null && !isNaN(deviceHeading)) {
      svg.style.transform = `rotate(${-deviceHeading}deg)`;
      const diff = Math.abs(((qiblaBearing - deviceHeading + 540) % 360) - 180);
      if (diff <= 7) {
        $('qOut').textContent = `✅ أنت الآن متجه نحو القبلة تماماً! (زاوية ${Math.round(qiblaBearing)}°)`;
      } else {
        $('qOut').textContent = `🧭 زاوية القبلة: ${Math.round(qiblaBearing)}° • اتجاه هاتفك: ${Math.round(deviceHeading)}° — حرّك الهاتف حتى يتطابق سهم الكعبة للأعلى.`;
      }
    }
  }

  function startCompassSensor() {
    if (compassListening) return;
    const handler = e => {
      let heading = null;
      if (typeof e.webkitCompassHeading === 'number') {
        heading = e.webkitCompassHeading;
      } else if (typeof e.alpha === 'number') {
        heading = (360 - e.alpha) % 360;
      }
      if (heading !== null) applyCompassRotation(heading);
    };
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(res => {
        if (res === 'granted') {
          window.addEventListener('deviceorientation', handler, true);
          compassListening = true;
        }
      }).catch(() => {});
    } else {
      window.addEventListener('deviceorientationabsolute', handler, true);
      window.addEventListener('deviceorientation', handler, true);
      compassListening = true;
    }
  }

  $('qBtn').onclick = () => {
    startCompassSensor();
    if (!navigator.geolocation) return ($('qOut').textContent = '⚠️ الموقع غير مدعوم.');
    $('qOut').textContent = '⏳ جارٍ تحديد إحداثياتك وحساب زاوية الكعبة...';
    navigator.geolocation.getCurrentPosition(
      ({ coords: p }) => {
        const r = Math.PI / 180, a = p.latitude * r, k = 21.4225 * r, d = (39.8262 - p.longitude) * r;
        qiblaBearing = (Math.atan2(Math.sin(d), Math.cos(a) * Math.tan(k) - Math.sin(a) * Math.cos(d)) / r + 360) % 360;
        const arrow = $('qiblaArrowGroup');
        if (arrow) arrow.setAttribute('transform', `rotate(${qiblaBearing} 100 100)`);
        $('qOut').textContent = `🧭 زاوية القبلة من موقعك: ${Math.round(qiblaBearing)}° من الشمال مع عقارب الساعة (وجّه الهاتف أفقياً لتحريك البوصلة).`;
      },
      () => $('qOut').textContent = '⚠️ اسمح بالوصول إلى الموقع (GPS) ثم أعد المحاولة.'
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
          const res = await getJson(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}`);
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

  // Unified Expandable Issues DB (Seeded with all 68 offline fatwas + direct BinBaz/Islamweb links + user JSON)
  let DB = (typeof LOCAL_FATWA_ENC_DB !== 'undefined' ? LOCAL_FATWA_ENC_DB : []).map(x => ({
    "باب": x.cat,
    "سؤال": x.title,
    "جواب": `${x.summary}\n\nالدليل: ${x.evidence}\nالتفصيل: ${x.details} (${x.source})`,
    "دليل": `https://www.google.com/search?q=${encodeURIComponent('site:islamweb.net OR site:binbaz.org.sa ' + x.title)}`
  }));

  DB = DB.concat([
    {"باب": "الصلاة والطهارة", "سؤال": "من عمله سفر دائم، هل يقصر ويجمع؟ (ابن باز)", "جواب": "يرى الشيخ ابن باز أن له حكم المسافر فيقصر، وله الجمع إذا احتاج.", "دليل": "https://binbaz.org.sa/fatwas/5022/%D8%AD%D9%83%D9%85-%D8%A7%D9%84%D9%82%D8%B5%D8%B1-%D9%84%D9%85%D9%86-%D8%B9%D9%85%D9%84%D9%87-%D9%8A%D8%B3%D8%AA%D9%88%D8%AC%D8%A8-%D8%B3%D9%81%D8%B1%D8%A7-%D8%AF%D8%A7%D9%89%D9%85%D8%A7"},
    {"باب": "الصلاة والطهارة", "سؤال": "هل الأفضل للمسافر أن يجمع؟ (ابن باز)", "جواب": "النازل المستقر الأفضل له ترك الجمع، ومن كان على ظهر سير فالأفضل له الجمع.", "دليل": "https://binbaz.org.sa/fatwas/20712/%D8%AD%D9%83%D9%85-%D8%A7%D9%84%D8%AC%D9%85%D8%B9-%D8%A8%D9%8A%D9%86-%D8%B5%D9%84%D8%A7%D8%AA%D9%8A%D9%86-%D9%84%D9%84%D9%85%D8%B3%D8%A7%D9%81%D8%B1"},
    {"باب": "الصلاة والطهارة", "سؤال": "ما مدة القصر لمن نوى الإقامة؟ (ابن باز)", "جواب": "من نوى الإقامة أربعة أيام فأقل يترخص برخص السفر، وفي المسألة خلاف معتبر.", "دليل": "https://binbaz.org.sa/fatwas/5024/%D9%85%D8%AF%D8%A9-%D8%A7%D9%84%D9%82%D8%B5%D8%B1-%D9%81%D9%8A-%D8%A7%D9%84%D8%B3%D9%81%D8%B1"},
    {"باب": "الزكاة والصيام", "سؤال": "من أكل أو شرب ناسياً في رمضان (فتوى ابن باز)", "جواب": "صومه صحيح ويتمه ولا شيء عليه.", "دليل": "https://binbaz.org.sa/fatwas/6020/%D8%AD%D9%83%D9%85-%D8%B5%D9%88%D9%85-%D9%85%D9%86-%D8%A7%D9%83%D9%84-%D8%A7%D9%88-%D8%B4%D8%B1%D8%A8-%D9%86%D8%A7%D8%B3%D9%8A%D8%A7-%D9%81%D9%8A-%D9%86%D9%87%D8%A7%D8%B1-%D8%B1%D9%85%D8%B6%D8%A7%D9%86"}
  ]);

  try { DB = DB.concat(JSON.parse(localStorage.getItem('manaraDB')) || []); } catch (e) {}
  $('statFatwas').textContent = DB.length;

  let activeDbCat = '';
  function drawDb() {
    $('dbCountSpan').textContent = DB.length;
    const rawQ = $('dbQ').value.trim();
    const terms = rawQ ? expandColloquialWords(rawQ) : [];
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
      $('dbOut').innerHTML = '<div class="loader">لا توجد مسألة مطابقة — جرّب أزرار البحث المباشر في المواقع بالأعلى.</div>';
      return;
    }
    matches.slice(0, 40).forEach(r => {
      const d = document.createElement('details');
      d.className = 'acc-box';
      const s = document.createElement('summary');
      s.textContent = `[${r['باب']}] ${r['سؤال']}`;
      const body = document.createElement('div');
      body.className = 'acc-body';
      body.style.whiteSpace = 'pre-line';
      body.textContent = r['جواب'];
      const v = r['دليل'] || '';
      if (v) {
        const a = document.createElement('a');
        a.className = 'acc-link';
        a.textContent = v.startsWith('http') ? '🔗 اقرأ التفاصيل من المصدر' : '🔗 اقرأ الدليل';
        a.href = /^https?:/.test(v) ? v : v[0] === 'q' ? 'https://quran.com/' + v.slice(1) : 'https://dorar.net/hadith/search?q=' + encodeURIComponent(v.slice(1));
        a.target = '_blank'; a.rel = 'noopener';
        body.appendChild(document.createElement('br'));
        body.appendChild(a);
      }
      d.append(s, body);
      $('dbOut').appendChild(d);
    });
  }

  $('dbQ').oninput = drawDb;
  document.querySelectorAll('.ext').forEach(b => {
    b.onclick = () => window.open('https://www.google.com/search?q=' + encodeURIComponent('site:' + b.dataset.s + ' ' + $('dbQ').value), '_blank', 'noopener');
  });
  $('dbFile').onchange = async e => {
    try {
      const n = JSON.parse(await e.target.files[0].text()).filter(r => ['باب', 'سؤال', 'جواب', 'دليل'].every(k => typeof r[k] === 'string'));
      const seen = new Set(DB.map(r => r['سؤال'])), add = n.filter(r => !seen.has(r['سؤال']));
      DB = DB.concat(add);
      let old = [];
      try { old = JSON.parse(localStorage.getItem('manaraDB')) || []; } catch (x) {}
      localStorage.setItem('manaraDB', JSON.stringify(old.concat(add)));
      drawDb();
      alert(`✅ تمت إضافة ${add.length} مسألة جديدة بنجاح.`);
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

  // ---- 1. HOME PRAYER COUNTDOWN & HIJRI DATE ----
  let homeTimings = null;
  const STRIP_PRAYERS = [
    ['Fajr', 'الفجر'], ['Sunrise', 'الشروق'], ['Dhuhr', 'الظهر'],
    ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']
  ];

  function updateHomeDateLine(hijriStr) {
    const now = new Date();
    const greg = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    let hText = hijriStr || '';
    if (!hText) {
      try {
        hText = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
      } catch (e) { hText = ''; }
    }
    if ($('homeDateLine')) $('homeDateLine').textContent = `📅 ${hText ? hText + ' • ' : ''}${greg}`;

    // Special Day Banner (Friday / White Days)
    const banner = $('homeSpecialBanner');
    if (banner) {
      const notes = [];
      if (now.getDay() === 5) notes.push('🌿 اليوم الجمعة: لا تنسَ قراءة سورة الكهف والإكثار من الصلاة على النبي ﷺ وساعة الاستجابة.');
      if (hText && /(^|\s)(13|14|15|١٣|١٤|١٥)(\s|$)/.test(hText)) notes.push('🌕 اليوم من الأيام البيض — يُستحب صيامه.');
      if (notes.length) {
        banner.style.display = 'block';
        banner.textContent = notes.join('  |  ');
      }
    }
  }
  updateHomeDateLine('');

  window.syncHomePrayerDashboard = function(apiData) {
    if (apiData && apiData.timings) {
      homeTimings = apiData.timings;
      if (apiData.date && apiData.date.hijri) {
        const h = apiData.date.hijri;
        updateHomeDateLine(`${h.day} ${h.month.ar} ${h.year} هـ`);
      }
    } else if (window.prayerTimes) {
      homeTimings = window.prayerTimes;
    }
    const loc = JSON.parse(localStorage.getItem('manarah_prayer_loc') || '{"city":"Cairo","country":"Egypt"}');
    if ($('homeLocPill')) {
      $('homeLocPill').textContent = loc.mode === 'gps' ? '📍 موقعك (GPS)' : `📍 ${loc.city || 'Cairo'}, ${loc.country || 'Egypt'}`;
    }
    tickNextPrayerCountdown();
  };

  function tickNextPrayerCountdown() {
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
      // Next is tomorrow's Fajr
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
        const tm = String(homeTimings[k] || '--:--').split(' ')[0];
        const isNext = (k === nextKey);
        return `<div class="prayer-pill ${isNext ? 'next' : ''}">${ar}<b>${tm}</b></div>`;
      }).join('');
    }
  }
  setInterval(tickNextPrayerCountdown, 1000);

  // Auto-load prayer times silently on startup for live home countdown
  (async function autoBootPrayerTimes() {
    if (window.prayerTimes) window.syncHomePrayerDashboard(null);
    const loc = JSON.parse(localStorage.getItem('manarah_prayer_loc') || '{"mode":"city","city":"Cairo","country":"Egypt"}');
    try {
      const url = (loc.mode === 'gps' && loc.lat && loc.lon)
        ? `https://api.aladhan.com/v1/timings?latitude=${loc.lat}&longitude=${loc.lon}`
        : `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(loc.city || 'Cairo')}&country=${encodeURIComponent(loc.country || 'Egypt')}`;
      const res = await fetch(url).then(r => r.json());
      if (res && res.data) {
        window.prayerTimes = res.data.timings;
        localStorage.setItem('manarah_last_timings', JSON.stringify(res.data.timings));
        window.syncHomePrayerDashboard(res.data);
      }
    } catch (e) {}
  })();

  // ---- 2. DAILY HADITH & DUA ----
  const dayIdx = Math.floor(Date.now() / 864e5);
  if (typeof DAILY_HADITHS_DB !== 'undefined' && DAILY_HADITHS_DB.length) {
    const h = DAILY_HADITHS_DB[dayIdx % DAILY_HADITHS_DB.length];
    if ($('homeHadithText')) $('homeHadithText').textContent = h.text;
    if ($('homeHadithRef')) $('homeHadithRef').textContent = h.ref;
  }
  if (typeof DAILY_DUAS_DB !== 'undefined' && DAILY_DUAS_DB.length) {
    const d = DAILY_DUAS_DB[dayIdx % DAILY_DUAS_DB.length];
    if ($('homeDuaText')) $('homeDuaText').textContent = d;
  }

  // ---- 3. DAILY IBADAH TRACKER + STREAK ----
  const IBADAH_ITEMS = [
    { id: 'fajr', label: '🌅 صلاة الفجر' },
    { id: 'dhuhr', label: '☀️ صلاة الظهر' },
    { id: 'asr', label: '🌤️ صلاة العصر' },
    { id: 'maghrib', label: '🌇 صلاة المغرب' },
    { id: 'isha', label: '🌙 صلاة العشاء' },
    { id: 'sunnah', label: '🕌 السنن الرواتب' },
    { id: 'witr', label: '✨ الضحى / الوتر' },
    { id: 'quran', label: '📖 ورد القرآن' },
    { id: 'sabah', label: '☀️ أذكار الصباح' },
    { id: 'masaa', label: '🌙 أذكار المساء' }
  ];
  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function getIbadahStore() {
    try { return JSON.parse(localStorage.getItem('manarah_ibadah_log') || '{}'); } catch (e) { return {}; }
  }
  function computeStreak(store) {
    let streak = 0;
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const arr = store[k] || [];
      if (arr.length >= 5) { streak++; }
      else if (i > 0) { break; }
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }
  function renderIbadahTracker() {
    const store = getIbadahStore();
    const today = getTodayKey();
    const done = new Set(store[today] || []);
    const pct = Math.round((done.size / IBADAH_ITEMS.length) * 100);
    if ($('ibadahPctBadge')) $('ibadahPctBadge').textContent = `${pct}% (${done.size}/${IBADAH_ITEMS.length})`;
    if ($('ibadahProgressFill')) $('ibadahProgressFill').style.width = pct + '%';
    if ($('ibadahStreakBadge')) $('ibadahStreakBadge').textContent = `🔥 سلسلة: ${computeStreak(store)} يوم`;

    const grid = $('ibadahGrid');
    if (!grid) return;
    grid.innerHTML = IBADAH_ITEMS.map(item => {
      const isDone = done.has(item.id);
      return `<div class="ibadah-item ${isDone ? 'checked' : ''}" onclick="toggleIbadah('${item.id}')">${isDone ? '✅' : '⬜'} ${item.label}</div>`;
    }).join('');
  }
  window.toggleIbadah = function(id) {
    const store = getIbadahStore();
    const today = getTodayKey();
    const set = new Set(store[today] || []);
    if (set.has(id)) set.delete(id); else set.add(id);
    store[today] = Array.from(set);
    localStorage.setItem('manarah_ibadah_log', JSON.stringify(store));
    renderIbadahTracker();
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

  // ---- 5. LIVE ISLAMIC RADIO PLAYER ----
  let activeRadioId = null;
  function renderRadios() {
    const list = (typeof ISLAMIC_RADIOS_DB !== 'undefined') ? ISLAMIC_RADIOS_DB : [];
    const grid = $('radioListGrid');
    if (!grid) return;
    grid.innerHTML = list.map(r => `
      <div class="radio-card ${activeRadioId === r.id ? 'playing' : ''}" onclick="playIslamicRadio('${r.id}')">
        <div>
          <div style="font-weight:800;font-size:0.86rem;">${r.name}</div>
          <div class="meta" style="font-size:0.75rem;">${r.cat}</div>
        </div>
        <span style="font-size:1.25rem;">${activeRadioId === r.id ? '🔊' : '▶️'}</span>
      </div>
    `).join('');
  }
  window.playIslamicRadio = function(id) {
    const r = (ISLAMIC_RADIOS_DB || []).find(x => x.id === id);
    if (!r) return;
    activeRadioId = id;
    const player = $('radioAudioPlayer');
    player.src = r.url;
    player.play().catch(() => {});
    $('radioNowPlaying').textContent = `🔴 يبث الآن: ${r.name}`;
    renderRadios();
  };
  window.stopIslamicRadio = function() {
    activeRadioId = null;
    const player = $('radioAudioPlayer');
    if (player) { player.pause(); player.removeAttribute('src'); player.load(); }
    $('radioNowPlaying').textContent = '⏹️ تم إيقاف البث المباشر.';
    renderRadios();
  };
  renderRadios();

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
