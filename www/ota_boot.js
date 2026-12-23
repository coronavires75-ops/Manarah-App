/* =================== MANARAH V7 AUTO-OTA LIVE UPDATE ENGINE =================== */
(function () {
  const OTA_BASE_URL = 'https://coronavires75-ops.github.io/Manarah-App/';
  const RELEASES_URL = 'https://github.com/coronavires75-ops/Manarah-App/releases/latest';
  const IDB_NAME = 'manarah_ota_db';
  const IDB_STORE = 'bundles';
  const SCRIPT_ORDER = [
    ['islamic_sites_db', 'islamic_sites_db.js'],
    ['books_db', 'books_db.js'],
    ['stories_db', 'stories_db.js'],
    ['muslimuna_features', 'muslimuna_features.js'],
    ['app_core', 'app_core.js']
  ];

  const BUNDLED = window.__MANARAH_BUNDLED__ || {
    version: 'v7.0.0-bundled',
    hash: 'bundled',
    buildTime: 0,
    apkMajor: 7
  };

  window.MANARAH_OTA_STATE = {
    activeVersion: BUNDLED.version,
    activeHash: BUNDLED.hash,
    activeBuildTime: BUNDLED.buildTime || 0,
    source: 'bundled',
    lastChecked: null,
    statusNote: 'تعمل على النسخة الأساسية المدمجة'
  };

  function openOtaDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    const db = await openOtaDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbSet(key, val) {
    const db = await openOtaDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const req = tx.objectStore(IDB_STORE).put(val, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async function idbDelete(key) {
    const db = await openOtaDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const req = tx.objectStore(IDB_STORE).delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  function loadExternalScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.body.appendChild(s);
    });
  }

  async function loadBundledScripts() {
    for (const [, file] of SCRIPT_ORDER) {
      await loadExternalScript(file);
    }
  }

  function execInlineScript(code, label) {
    const s = document.createElement('script');
    s.type = 'text/javascript';
    s.dataset.otaScript = label;
    s.textContent = code;
    document.body.appendChild(s);
  }

  function isValidPayload(p) {
    if (!p || !p.version || !p.hash || !p.css || !p.markup || !p.scripts) return false;
    return SCRIPT_ORDER.every(([k]) => typeof p.scripts[k] === 'string' && p.scripts[k].length > 50);
  }

  function showOtaBanner(msg, customActionHtml) {
    const bar = document.getElementById('otaUpdateBar');
    const txt = document.getElementById('otaBarMsg');
    if (!bar || !txt) return;
    txt.textContent = msg;
    if (customActionHtml) {
      bar.innerHTML = `<span>${msg}</span><div style="display:flex;gap:6px;align-items:center;">${customActionHtml}<button type="button" class="ota-close" onclick="document.getElementById('otaUpdateBar').style.display='none'">✕</button></div>`;
    }
    bar.style.display = 'flex';
  }

  window.refreshOtaStatusUI = function () {
    const el = document.getElementById('otaStatusText');
    const chk = document.getElementById('otaAutoReloadChk');
    if (chk) chk.checked = localStorage.getItem('manarah_ota_auto_apply') !== '0';
    if (!el) return;
    const st = window.MANARAH_OTA_STATE;
    const srcLabel = st.source === 'ota' ? 'تحديث تلقائي محفوظ محلياً ✅' : 'النسخة المدمجة داخل التطبيق';
    el.innerHTML =
      `📌 <strong>الإصدار النشط:</strong> ${st.activeVersion}<br>` +
      `📦 <strong>المصدر:</strong> ${srcLabel}<br>` +
      `📡 <strong>الحالة:</strong> ${st.statusNote}`;
  };

  window.resetManarahOta = async function () {
    if (!confirm('هل تريد حذف التحديث المحفوظ والعودة للنسخة الأساسية المدمجة؟')) return;
    try { await idbDelete('latest'); } catch (e) {}
    localStorage.removeItem('manarah_ota_broken');
    location.reload();
  };

  window.checkManarahOtaUpdate = async function (manual) {
    if (location.hostname.endsWith('github.io')) {
      window.MANARAH_OTA_STATE.statusNote = 'تعمل مباشرة على أحدث نسخة ويب من GitHub Pages ✅';
      window.refreshOtaStatusUI();
      if (manual) alert('✅ أنت تتصفح أحدث نسخة مباشرة من GitHub Pages.');
      return;
    }
    if (!navigator.onLine) {
      window.MANARAH_OTA_STATE.statusNote = 'وضع عدم الاتصال — التحديث سيعمل تلقائياً عند توفر الإنترنت.';
      window.refreshOtaStatusUI();
      if (manual) alert('ℹ️ لا يوجد اتصال بالإنترنت حالياً.');
      return;
    }

    try {
      window.MANARAH_OTA_STATE.statusNote = '⏳ جاري فحص التحديثات من GitHub...';
      window.refreshOtaStatusUI();

      const mRes = await fetch(`${OTA_BASE_URL}ota-manifest.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!mRes.ok) {
        window.MANARAH_OTA_STATE.statusNote = 'بانتظار تفعيل GitHub Pages لأول مرة على المستودع.';
        window.refreshOtaStatusUI();
        if (manual) alert('ℹ️ لم يتم نشر ملف التحديث على GitHub Pages بعد — تأكد من تفعيل Pages في إعدادات المستودع.');
        return;
      }

      const manifest = await mRes.json();
      window.MANARAH_OTA_STATE.lastChecked = new Date().toLocaleTimeString('ar-EG');

      // Check if a newer Native APK major version is required
      if (manifest.apkMajor && manifest.apkMajor > (BUNDLED.apkMajor || 7)) {
        window.MANARAH_OTA_STATE.statusNote = `يتوفر إصدار تطبيق جديد (APK v${manifest.apkMajor})`;
        window.refreshOtaStatusUI();
        showOtaBanner(
          `🚀 يتوفر إصدار رئيسي جديد من تطبيق منارة (v${manifest.apkMajor})!`,
          `<a href="${RELEASES_URL}" target="_blank" rel="noopener" style="background:#DFB14B;color:#101820;padding:5px 12px;border-radius:8px;font-weight:800;font-size:0.82rem;">⬇️ تحميل التحديث</a>`
        );
        return;
      }

      const brokenVer = localStorage.getItem('manarah_ota_broken');
      const isSameHash = manifest.hash && manifest.hash === window.MANARAH_OTA_STATE.activeHash;
      const isOlder = manifest.buildTime && manifest.buildTime <= (BUNDLED.buildTime || 0);

      if (!manifest.hash || isSameHash || isOlder || manifest.version === brokenVer) {
        window.MANARAH_OTA_STATE.statusNote = `مُحدّث لأحدث إصدار ✅ (${window.MANARAH_OTA_STATE.lastChecked})`;
        window.refreshOtaStatusUI();
        if (manual) alert('✅ تطبيق منارة مُحدّث بالفعل لأحدث إصدار!');
        return;
      }

      // Download full OTA payload silently
      window.MANARAH_OTA_STATE.statusNote = `⏳ جاري تحميل التحديث الجديد (${manifest.version})...`;
      window.refreshOtaStatusUI();

      const pRes = await fetch(`${OTA_BASE_URL}ota-payload.json?v=${encodeURIComponent(manifest.hash)}`, { cache: 'no-store' });
      if (!pRes.ok) throw new Error('تعذر تحميل حزمة التحديث.');
      const payload = await pRes.json();
      if (!isValidPayload(payload) || payload.hash !== manifest.hash) {
        throw new Error('حزمة التحديث غير مكتملة.');
      }

      await idbSet('latest', payload);
      window.MANARAH_OTA_STATE.statusNote = `✅ تم تحميل الإصدار ${payload.version} وجاهز للتطبيق!`;
      window.refreshOtaStatusUI();

      const autoApply = localStorage.getItem('manarah_ota_auto_apply') !== '0';
      if (manual) {
        sessionStorage.setItem('manarah_ota_reloaded_hash', payload.hash);
        location.reload();
      } else if (autoApply && !(sessionStorage.getItem('manarah_ota_reloaded_hash') === payload.hash)) {
        // Apply immediately & automatically without requiring any user click!
        sessionStorage.setItem('manarah_ota_reloaded_hash', payload.hash);
        location.reload();
      }
    } catch (err) {
      window.MANARAH_OTA_STATE.statusNote = 'تعمل النسخة المحلية بنجاح (سيُعاد الفحص عند استقرار الإنترنت).';
      window.refreshOtaStatusUI();
      if (manual) alert('⚠️ تعذر فحص التحديث الآن: ' + (err && err.message ? err.message : err));
    }
  };

  async function bootManarah() {
    // 1. Live Web on GitHub Pages: always load fresh files directly from server
    if (location.hostname.endsWith('github.io')) {
      window.MANARAH_OTA_STATE.statusNote = 'نسخة ويب حية من GitHub Pages ✅';
      await loadBundledScripts();
      return;
    }

    // 2. Installed APK / Local: check IndexedDB for newer cached OTA bundle
    let usedOta = false;
    try {
      const cached = await idbGet('latest');
      const brokenVer = localStorage.getItem('manarah_ota_broken');
      const isNewerThanBundled = cached && isValidPayload(cached)
        && cached.hash !== BUNDLED.hash
        && (cached.buildTime || 0) > (BUNDLED.buildTime || 0)
        && cached.version !== brokenVer;

      if (isNewerThanBundled) {
        // Self-healing guard: if previous boot of this exact OTA crashed, rollback automatically
        const crashedVer = sessionStorage.getItem('manarah_ota_booting');
        if (crashedVer === cached.version) {
          localStorage.setItem('manarah_ota_broken', cached.version);
          sessionStorage.removeItem('manarah_ota_booting');
          await idbDelete('latest');
        } else {
          sessionStorage.setItem('manarah_ota_booting', cached.version);
          const styleEl = document.getElementById('manarahStyles');
          const rootEl = document.getElementById('manarahAppRoot');
          if (styleEl) styleEl.textContent = cached.css;
          if (rootEl) rootEl.innerHTML = cached.markup;
          for (const [key] of SCRIPT_ORDER) {
            execInlineScript(cached.scripts[key], key);
          }
          sessionStorage.removeItem('manarah_ota_booting');
          window.MANARAH_OTA_STATE = {
            activeVersion: cached.version,
            activeHash: cached.hash,
            activeBuildTime: cached.buildTime || 0,
            source: 'ota',
            lastChecked: null,
            statusNote: 'تعمل على أحدث تحديث تلقائي ✅'
          };
          usedOta = true;
        }
      }
    } catch (e) {
      // Any error loading OTA -> clean rollback to bundled files
      sessionStorage.removeItem('manarah_ota_booting');
      try { await idbDelete('latest'); } catch (_) {}
      usedOta = false;
    }

    if (!usedOta) {
      await loadBundledScripts();
    }

    // 3. Automatically check for newer updates in background whenever connected to internet
    setTimeout(() => window.checkManarahOtaUpdate(false), 1800);
    window.addEventListener('online', () => {
      setTimeout(() => window.checkManarahOtaUpdate(false), 1500);
    });
  }

  window.addEventListener('error', function(){ try { sessionStorage.removeItem('manarah_ota_booting'); } catch(_){} });
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible' && navigator.onLine) { setTimeout(() => window.checkManarahOtaUpdate && window.checkManarahOtaUpdate(false), 1500); } });
  bootManarah();
})();
