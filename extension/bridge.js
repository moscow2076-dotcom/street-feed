// Мост между страницей прототипа и расширением. Работает только на странице прототипа.
(function () {
  if (!document.getElementById('scan')) return; // не страница прототипа
  window.addEventListener('message', function (e) {
    if (e.source !== window || !e.data || e.data.type !== 'feedstreet-scan') return;
    chrome.runtime.sendMessage({ type: 'scan' });
  });
  chrome.runtime.onMessage.addListener(function (msg) {
    if (msg && (msg.type === 'feedstreet-posts' || msg.type === 'feedstreet-note')) window.postMessage(msg, location.origin);
  });
  window.postMessage({ type: 'feedstreet-ext' }, location.origin);
})();
