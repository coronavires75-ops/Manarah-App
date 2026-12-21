import hashlib
import json
import os
import re
import time

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WWW_DIR = os.path.join(ROOT_DIR, "www")
PKG_PATH = os.path.join(ROOT_DIR, "package.json")

SCRIPT_MAP = [
    ("islamic_sites_db", "islamic_sites_db.js"),
    ("books_db", "books_db.js"),
    ("stories_db", "stories_db.js"),
    ("muslimuna_features", "muslimuna_features.js"),
    ("app_core", "app_core.js"),
]


def extract_index_parts(index_html: str):
    style_m = re.search(r'<style\s+id="manarahStyles">(.*?)</style>', index_html, re.S)
    if not style_m:
        raise RuntimeError('Could not find <style id="manarahStyles"> in www/index.html')
    css = style_m.group(1)

    start_tag = '<div id="manarahAppRoot">'
    s_idx = index_html.find(start_tag)
    if s_idx == -1:
        raise RuntimeError('Could not find <div id="manarahAppRoot"> in www/index.html')
    s_idx += len(start_tag)

    marker = '<script src="bundled_meta.js"></script>'
    m_idx = index_html.find(marker, s_idx)
    if m_idx == -1:
        raise RuntimeError('Could not find bundled_meta.js marker in www/index.html')

    # Strip the closing </div> of #manarahAppRoot right before bundled_meta.js
    chunk = index_html[s_idx:m_idx]
    close_div = chunk.rfind("</div>")
    if close_div == -1:
        raise RuntimeError('Could not find closing </div> for #manarahAppRoot')
    markup = chunk[:close_div].strip()
    return css, markup


def main():
    with open(PKG_PATH, "r", encoding="utf-8") as f:
        pkg = json.load(f)
    pkg_ver = pkg.get("version", "7.0.0")
    apk_major = int(pkg_ver.split(".")[0]) if pkg_ver[0].isdigit() else 7

    with open(os.path.join(WWW_DIR, "index.html"), "r", encoding="utf-8") as f:
        index_html = f.read()

    css, markup = extract_index_parts(index_html)

    scripts = {}
    hasher = hashlib.sha256()
    hasher.update(css.encode("utf-8"))
    hasher.update(markup.encode("utf-8"))

    for key, fname in SCRIPT_MAP:
        fpath = os.path.join(WWW_DIR, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            code = f.read()
        scripts[key] = code
        hasher.update(code.encode("utf-8"))

    content_hash = hasher.hexdigest()[:10]
    build_time = int(time.time())
    version = f"v{pkg_ver}-{content_hash}"

    meta = {
        "version": version,
        "hash": content_hash,
        "buildTime": build_time,
        "apkMajor": apk_major,
    }

    # 1. Write www/bundled_meta.js (so APK knows its exact content hash & avoids redundant OTA prompts)
    with open(os.path.join(WWW_DIR, "bundled_meta.js"), "w", encoding="utf-8") as f:
        f.write("window.__MANARAH_BUNDLED__ = " + json.dumps(meta, ensure_ascii=False) + ";\n")

    # 2. Write www/ota-manifest.json (lightweight ~150 bytes checked on every app launch)
    with open(os.path.join(WWW_DIR, "ota-manifest.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

    # 3. Write www/ota-payload.json (complete live bundle downloaded only when hash changes)
    payload = {
        **meta,
        "css": css,
        "markup": markup,
        "scripts": scripts,
    }
    payload_path = os.path.join(WWW_DIR, "ota-payload.json")
    with open(payload_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False)

    print(f"Built OTA bundle: {version} (payload size: {os.path.getsize(payload_path):,} bytes)")


if __name__ == "__main__":
    main()
