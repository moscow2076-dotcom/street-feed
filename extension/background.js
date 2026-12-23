// Сканер лент. По просьбе страницы прототипа открывает каждую соцсеть в фоновой вкладке,
// читает верхние посты из уже загруженной страницы и закрывает вкладку.
// Наружу уходит только: автор, отрывок текста, путь поста без параметров, тип, три цвета оформления.
const SITES = [
  { site: 'x.com', url: 'https://x.com/home' },
  { site: 'instagram.com', url: 'https://www.instagram.com/' },
  { site: 'facebook.com', url: 'https://www.facebook.com/' },
  { site: 'linkedin.com', url: 'https://www.linkedin.com/feed/' },
  { site: 'pinterest.com', url: 'https://www.pinterest.com/homefeed/' }
];
let busy = false;

chrome.runtime.onMessage.addListener(function (msg, sender) {
  if (!msg || msg.type !== 'scan' || !sender.tab) return;
  if (busy) { chrome.tabs.sendMessage(sender.tab.id, { type: 'feedstreet-note', text: 'Сканирование уже идёт…' }); return; }
  busy = true;
  scanAll(sender.tab.id).finally(function () { busy = false; });
});

async function scanAll(streetTab) {
  const say = function (m) { chrome.tabs.sendMessage(streetTab, m).catch(function () {}); };
  for (const s of SITES) {
    let tab = null;
    try {
      tab = await chrome.tabs.create({ url: s.url, active: false });
      await loaded(tab.id);
      const res = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: scrape, args: [s.site] });
      const out = res && res[0] && res[0].result;
      if (out && out.posts && out.posts.length) say({ type: 'feedstreet-posts', site: s.site, css: out.css, posts: out.posts });
      else say({ type: 'feedstreet-note', text: s.site + ': посты не найдены (не выполнен вход или изменилась вёрстка)' });
    } catch (e) {
      say({ type: 'feedstreet-note', text: s.site + ': не удалось прочитать ленту' });
    }
    if (tab) chrome.tabs.remove(tab.id).catch(function () {});
  }
  say({ type: 'feedstreet-note', text: 'Сканирование лент закончено' });
}

function loaded(tabId) {
  return new Promise(function (resolve) {
    const t = setTimeout(done, 20000);
    function done() { clearTimeout(t); chrome.tabs.onUpdated.removeListener(on); resolve(); }
    function on(id, info) { if (id === tabId && info.status === 'complete') done(); }
    chrome.tabs.onUpdated.addListener(on);
  });
}

// Выполняется внутри вкладки соцсети. Должна быть самодостаточной.
async function scrape(site) {
  const wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  const clean = function (s) { return (s || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim(); };
  await wait(3500); window.scrollBy(0, 2500); await wait(2500); window.scrollBy(0, 2500); await wait(2000);
  const posts = [], seen = {}, MAX = 6;
  const push = function (p) { const k = p.path || p.id || p.text; if (!k || seen[k] || posts.length >= MAX) return; seen[k] = 1; p.text = (p.text || '').slice(0, 280); posts.push(p); };
  const isAd = function (el, n) { return /(^|\n)\s*(Ad|Promoted|Sponsored|Реклама|Продвигается)\s*(\n|$)/.test((el.innerText || '').slice(0, n || 300)); };

  if (site === 'x.com') {
    document.querySelectorAll('article').forEach(function (a) {
      if (isAd(a)) return;
      const lines = a.innerText.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      const tEl = Array.from(a.querySelectorAll('div[lang],span[lang]')).sort(function (x, y) { return y.innerText.length - x.innerText.length; })[0];
      const path = Array.from(a.querySelectorAll('a[href*="/status/"]')).map(function (x) { return x.pathname; }).find(function (h) { return /status\/\d+$/.test(h); });
      if (!path) return;
      const hasImg = Array.from(a.querySelectorAll('img')).some(function (i) { return /pbs\.twimg\.com\/media/.test(i.src); });
      push({ author: clean(lines[0]), handle: path.split('/')[1], id: path.split('/').pop(), path: path, text: clean(tEl ? tEl.innerText : ''), kind: a.querySelector('video') ? 'video' : hasImg ? 'image' : 'text' });
    });
  }
  if (site === 'instagram.com') {
    document.querySelectorAll('article').forEach(function (a) {
      if (isAd(a, 200)) return;
      const path = Array.from(a.querySelectorAll('a[href*="/p/"],a[href*="/reel/"]')).map(function (x) { return x.pathname; }).find(function (p) { return /\/(p|reel)\/[\w-]+\/?$/.test(p); });
      if (!path) return;
      const lines = a.innerText.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      const cap = Array.from(a.querySelectorAll('span,h1')).map(function (e) { return e.innerText || ''; }).filter(function (t) { return t.length > 40; }).sort(function (x, y) { return y.length - x.length; })[0] || '';
      const m = path.match(/\/(p|reel)\/[\w-]+/);
      push({ author: clean(lines[0]), handle: clean(lines[0]).replace(/[^\w.]/g, ''), path: '/p/' + m[0].split('/')[2] + '/', text: clean(cap) || 'Публикация ' + clean(lines[0]), kind: a.querySelector('video') ? 'video' : 'image' });
    });
  }
  if (site === 'facebook.com') {
    document.querySelectorAll('[aria-posinset],div[role="article"]').forEach(function (a) {
      if (a.parentElement && a.parentElement.closest('[aria-posinset],div[role="article"]')) return;
      if (/Sponsored|Реклама|Suggested for you|Рекомендации|Reels|Люди, которых/.test(a.innerText.slice(0, 250))) return;
      const m = a.querySelector('[data-ad-preview="message"],[data-ad-comet-preview="message"],[data-ad-rendering-role="story_message"]');
      const au = a.querySelector('h2,h3,h4');
      const path = Array.from(a.querySelectorAll('a[href]')).map(function (x) { try { return new URL(x.href); } catch (e) { return null; } }).filter(function (u) { return u && /facebook\.com$/.test(u.hostname); }).map(function (u) { return u.pathname; }).find(function (p) { return /\/posts\/|\/videos\/\d|\/reel\/\d|\/groups\/[^/]+\/(posts|permalink)\//.test(p); }) || '';
      const text = clean(m ? m.innerText : ''); if (!text && !path) return;
      push({ author: clean(au ? au.innerText : '').replace(/Аккаунты со значком.*|· Подписаться|· Follow|Verified account/g, '').trim(), path: path, text: text || 'Публикация', kind: a.querySelector('video') ? 'video' : a.querySelector('img[src*="scontent"]') ? 'image' : 'text' });
    });
  }
  if (site === 'linkedin.com') {
    document.querySelectorAll('[role="listitem"]').forEach(function (a) {
      const t = a.querySelector('[data-testid="expandable-text-box"]'); if (!t) return;
      const lines = a.innerText.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      if (lines.slice(0, 8).some(function (s) { return /^(Promoted|Продвигается|Реклама)/.test(s); })) return;
      const author = lines.find(function (s) { return s.length > 2 && !/^(Feed post|Публикация|Suggested|Рекомендуем)/i.test(s); }) || '';
      push({ author: clean(author), path: '', text: clean(t.innerText), kind: a.querySelector('video') ? 'video' : 'text' });
    });
  }
  if (site === 'pinterest.com') {
    document.querySelectorAll('a[href^="/pin/"]').forEach(function (a) {
      const m = a.pathname.match(/^\/pin\/(\d+)\/?$/); const img = a.querySelector('img'); if (!m || !img) return;
      if (/Sponsored|Promoted|Реклама/i.test((a.closest('[data-test-id="pin"]') || a).innerText)) return;
      push({ author: 'Pinterest', id: m[1], text: clean(img.alt || a.getAttribute('aria-label')).replace(/^This (may contain|contains)( an image of)?:\s*/i, '') || 'Пин', kind: 'image' });
    });
  }
  const cs = getComputedStyle(document.body);
  return { css: { bg: cs.backgroundColor, text: cs.color, accent: '' }, posts: posts };
}
