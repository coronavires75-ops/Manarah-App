// Vercel Serverless Function: Exact In-App Video Search for Manarah (Zero API Keys)
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = String((req.query && req.query.q) || '').trim();
  const max = Math.max(1, Math.min(20, parseInt((req.query && req.query.max) || '12', 10) || 12));
  if (!q) return res.status(400).json({ ok: false, error: 'Missing q', items: [] });

  try {
    const url = 'https://www.youtube.com/results?hl=ar&gl=EG&search_query=' + encodeURIComponent(q);
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'ar-EG,ar;q=0.9,en;q=0.7',
        'Cookie': 'CONSENT=YES+cb'
      }
    });
    const html = await resp.text();

    let rawJson = '';
    const m1 = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
    const m2 = html.match(/window\["ytInitialData"\]\s*=\s*(\{[\s\S]*?\});/);
    if (m1) rawJson = m1[1];
    else if (m2) rawJson = m2[1];

    const items = [];
    const seen = new Set();

    function extractVideos(node) {
      if (!node || typeof node !== 'object' || items.length >= max) return;
      if (node.videoRenderer && node.videoRenderer.videoId) {
        const vr = node.videoRenderer;
        const vid = vr.videoId;
        if (!seen.has(vid)) {
          seen.add(vid);
          const title = (vr.title && (vr.title.simpleText || (vr.title.runs && vr.title.runs.map(r => r.text).join('')))) || '';
          const author = (vr.ownerText && vr.ownerText.runs && vr.ownerText.runs[0] && vr.ownerText.runs[0].text) || '';
          const duration = (vr.lengthText && (vr.lengthText.simpleText || (vr.lengthText.runs && vr.lengthText.runs.map(r => r.text).join('')))) || '';
          const views = (vr.shortViewCountText && (vr.shortViewCountText.simpleText || (vr.shortViewCountText.runs && vr.shortViewCountText.runs.map(r => r.text).join('')))) || '';
          const thumb = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
          if (title) items.push({ id: vid, title, author, duration, views, thumb });
        }
        return;
      }
      if (Array.isArray(node)) {
        for (const el of node) {
          extractVideos(el);
          if (items.length >= max) break;
        }
      } else {
        for (const k of Object.keys(node)) {
          extractVideos(node[k]);
          if (items.length >= max) break;
        }
      }
    }

    if (rawJson) {
      try {
        extractVideos(JSON.parse(rawJson));
      } catch (e) {}
    }

    // Regex fallback if ytInitialData structure changes
    if (!items.length) {
      const reVid = /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,600}?"text":"([^"]{4,140})"/g;
      let m;
      while ((m = reVid.exec(html)) !== null && items.length < max) {
        if (!seen.has(m[1])) {
          seen.add(m[1]);
          items.push({
            id: m[1],
            title: m[2].replace(/\\u0026/g, '&').replace(/\\"/g, '"'),
            author: '',
            duration: '',
            views: '',
            thumb: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`
          });
        }
      }
    }

    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({ ok: true, count: items.length, items });
  } catch (err) {
    return res.status(200).json({ ok: false, error: String(err && err.message || err), items: [] });
  }
}
