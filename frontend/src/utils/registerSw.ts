export function registerServiceWorker(onUpdateAvailable?: (applyUpdate: () => void) => void): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        if (registration.waiting && onUpdateAvailable) {
          onUpdateAvailable(() => {
            registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
          });
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (
              installing.state === 'installed' &&
              navigator.serviceWorker.controller &&
              onUpdateAvailable
            ) {
              onUpdateAvailable(() => {
                installing.postMessage({ type: 'SKIP_WAITING' });
              });
            }
          });
        });

        // Reload cleanly once the new service worker takes control
        let refreshing = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (refreshing) return;
          refreshing = true;
          window.location.reload();
        });
      })
      .catch(() => {
        // Non-blocking registration failure does not interrupt app startup
      });
  });
}
