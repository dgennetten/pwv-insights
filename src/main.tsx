import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { registerSW } from "virtual:pwa-register";
import { router } from "./router";
import { AuthProvider } from "./contexts/AuthContext";
import { getStoredTheme, applyTheme } from "./lib/theme";
import { captureInstallPrompt } from "./lib/installPrompt";
import { InstallAppBanner } from "./components/shell/InstallAppBanner";
import "@fontsource-variable/inter/index.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./index.css";

// Capture beforeinstallprompt before React mounts so a late listener cannot miss it.
captureInstallPrompt();

// Precache the app shell so all routes (esp. /data-logger) open offline.
// Enhanced update detection: check for updates on page visibility changes
// and periodically, but never force-reload while a logger session is tracking.
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    // A new service worker is waiting. Show a non-intrusive update prompt
    // that lets the user reload when convenient (never force it).
    const isTracking = window.location.pathname === '/data-logger' &&
      sessionStorage.getItem('pwv_logger_tracking') === 'true';
    if (isTracking) {
      // Defer the prompt until they stop tracking
      console.info('[PWA] Update available but deferred while tracking');
      return;
    }
    showUpdatePrompt();
  },
  onOfflineReady() {
    console.info('[PWA] App ready to work offline');
  },
});

function showUpdatePrompt() {
  const banner = document.createElement('div');
  banner.id = 'pwa-update-banner';
  banner.style.cssText = `
    position: fixed; bottom: 1rem; left: 50%; transform: translateX(-50%);
    z-index: 9999; background: #059669; color: white; padding: 0.75rem 1.25rem;
    border-radius: 0.5rem; box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    font-size: 0.875rem; display: flex; align-items: center; gap: 1rem;
  `;
  banner.innerHTML = `
    <span>Update available</span>
    <button id="pwa-update-btn" style="
      background: white; color: #059669; border: none; padding: 0.375rem 0.75rem;
      border-radius: 0.375rem; cursor: pointer; font-weight: 500; font-size: 0.875rem;
    ">Reload</button>
    <button id="pwa-dismiss-btn" style="
      background: transparent; color: white; border: none; padding: 0.375rem;
      cursor: pointer; font-size: 1rem; line-height: 1;
    ">&times;</button>
  `;
  document.body.appendChild(banner);
  document.getElementById('pwa-update-btn')!.onclick = () => {
    updateSW(true);
  };
  document.getElementById('pwa-dismiss-btn')!.onclick = () => {
    banner.remove();
  };
}

// Check for updates on visibility change (iOS PWAs resuming from background)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && updateSW) {
    updateSW(false).catch(() => {});
  }
});

// Check for updates every 30 minutes
setInterval(() => {
  if (updateSW) updateSW(false).catch(() => {});
}, 30 * 60 * 1000);

// Ask the browser not to evict IndexedDB (offline patrol logs) under storage
// pressure. Granted silently for installed PWAs; harmless if denied.
if (navigator.storage?.persist) void navigator.storage.persist();

// Apply theme before first render to avoid flash
applyTheme(getStoredTheme());

// Re-apply when OS preference changes while in system mode
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (getStoredTheme() === "system") applyTheme("system");
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
      <InstallAppBanner />
    </AuthProvider>
  </StrictMode>,
);
