// Retire this site's former offline shell without touching saved projects or preferences.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
}
if ('caches' in window) {
  caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('pcbplanner-')).map(key => caches.delete(key)))).catch(() => {});
}
