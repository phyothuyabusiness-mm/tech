"use strict";

const CACHE_VERSION = "pty-tech-shell-v1";
const SHELL_FILES = [
  "./",
  "./index.html",
  "./favicon.svg",
  "./manifest.webmanifest"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("pty-tech-shell-") && key !== CACHE_VERSION)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never cache Supabase API/auth/database responses or user data.
  if (url.hostname.endsWith(".supabase.co")) return;

  // Cache the app shell using network-first so deployments update normally.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_VERSION);
          cache.put("./index.html", response.clone());
        }
        return response;
      } catch (_) {
        const cache = await caches.open(CACHE_VERSION);
        return (await cache.match("./index.html")) ||
          (await cache.match("./")) ||
          new Response("PTY-TECH is offline. Reconnect to the internet and try again.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
      }
    })());
    return;
  }

  // Cache same-origin static shell assets.
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      } catch (_) {
        return cached || Response.error();
      }
    })());
    return;
  }

  // Cache third-party JavaScript libraries after a successful online load.
  // Supabase data/auth requests are excluded above.
  if (url.hostname === "cdn.jsdelivr.net" && /\.js(?:$|\?)/i.test(url.pathname + url.search)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      } catch (_) {
        return cached || Response.error();
      }
    })());
  }
});
