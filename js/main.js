/**
 * main.js
 * Coordinates initialization, sidebar/mobile navigation, and top-bar actions.
 */

(function () {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Smooth Scroll-Reveal Controller (IntersectionObserver) */
  let revealObserver = null;

  function ensureRevealObserver() {
    if (revealObserver || typeof IntersectionObserver === "undefined") {
      return revealObserver;
    }

    revealObserver = new IntersectionObserver(
      (entries) => {
        let batchIndex = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          el.style.setProperty("--reveal-delay", `${Math.min(batchIndex, 5) * 55}ms`);
          batchIndex += 1;
          el.classList.add("is-revealed");
          revealObserver.unobserve(el);
        });
      },
      {
        threshold: 0.01,
        rootMargin: "0px 0px -8px 0px"
      }
    );

    return revealObserver;
  }

  function observeScrollReveal(container, options) {
    if (!container) return;
    const opts = options || {};
    const items = Array.from(container.querySelectorAll(".anim-item"));
    if (items.length === 0) return;

    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      items.forEach((item) => {
        item.classList.remove("scroll-reveal");
        item.classList.add("is-revealed");
        item.style.removeProperty("--reveal-delay");
      });
      return;
    }

    const observer = ensureRevealObserver();
    const viewBottom = window.innerHeight - 8;
    const toObserve = [];

    items.forEach((item) => {
      observer.unobserve(item);
      item.style.removeProperty("--reveal-delay");

      const rect = item.getBoundingClientRect();
      const inView = rect.top < viewBottom && rect.bottom > 0;

      if (opts.belowFoldOnly && inView) {
        // Already visible inside an animating panel — do not hide/flash it
        item.classList.remove("scroll-reveal");
        item.classList.add("is-revealed");
        return;
      }

      item.classList.remove("is-revealed");
      item.classList.add("scroll-reveal");
      toObserve.push(item);
    });

    if (toObserve.length === 0) return;

    void container.offsetWidth;

    toObserve.forEach((item) => {
      observer.observe(item);
    });
  }

  window.NayrScrollReveal = {
    observe: observeScrollReveal
  };

  /* Minimalist Terminal Browser Tab Title Animation */
  function initTitleAnimation() {
    const STATIC_TITLE = ">_ Ryan Ademaputra";
    const PHRASES = [
      "Ryan Ademaputra",
      "ML & AI Engineer",
      "@nayr"
    ];

    if (prefersReducedMotion()) {
      document.title = STATIC_TITLE;
      return;
    }

    let phraseIdx = 0;
    let charIdx = 0;
    let phase = "typing"; // "typing" | "pause" | "deleting"
    let blinkCount = 0;
    let timerId = null;

    function clearTimer() {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    }

    function tick() {
      if (document.hidden) {
        document.title = STATIC_TITLE;
        return;
      }

      const phrase = PHRASES[phraseIdx];

      if (phase === "typing") {
        charIdx += 1;
        document.title = `> ${phrase.slice(0, charIdx)}_`;
        if (charIdx >= phrase.length) {
          phase = "pause";
          blinkCount = 0;
          timerId = setTimeout(tick, 420);
        } else {
          timerId = setTimeout(tick, 100);
        }
        return;
      }

      if (phase === "pause") {
        blinkCount += 1;
        const cursor = blinkCount % 2 === 1 ? "" : "_";
        document.title = `> ${phrase}${cursor}`;
        if (blinkCount >= 4) {
          phase = "deleting";
          timerId = setTimeout(tick, 280);
        } else {
          timerId = setTimeout(tick, 420);
        }
        return;
      }

      // deleting
      charIdx -= 1;
      document.title = `> ${phrase.slice(0, Math.max(0, charIdx))}_`;
      if (charIdx <= 0) {
        phraseIdx = (phraseIdx + 1) % PHRASES.length;
        phase = "typing";
        timerId = setTimeout(tick, 220);
      } else {
        timerId = setTimeout(tick, 50);
      }
    }

    document.addEventListener("visibilitychange", () => {
      clearTimer();
      if (document.hidden) {
        document.title = STATIC_TITLE;
      } else if (!prefersReducedMotion()) {
        timerId = setTimeout(tick, 250);
      }
    });

    document.title = ">_";
    timerId = setTimeout(tick, 180);
  }

  /* Monochrome GitHub Contributions Mini-Heatmap (Last 14 Weeks) */
  function initGitHubContributions() {
    const gridEl = document.getElementById("contrib-grid");
    const countEl = document.getElementById("contrib-count");
    const periodEl = document.getElementById("contrib-period");
    if (!gridEl) return;

    const GITHUB_USERNAME = "Ryan-Ademaputra";
    const WEEKS = 20;
    const TOTAL_DAYS = WEEKS * 7;
    const CACHE_KEY = "nayr_github_contrib_v2";
    const CACHE_TTL_MS = 15 * 60 * 1000;

    function toIsoDate(d) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }

    function buildDateSlots() {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      // Align end to Saturday of current week so rows map cleanly Sun..Sat
      const end = new Date(today);
      const padEnd = 6 - today.getDay();
      end.setDate(today.getDate() + padEnd);

      const slots = [];
      for (let i = TOTAL_DAYS - 1; i >= 0; i -= 1) {
        const d = new Date(end);
        d.setDate(end.getDate() - i);
        slots.push({
          date: toIsoDate(d),
          future: d > today
        });
      }
      return slots;
    }

    function countToLevel(count) {
      if (count <= 0) return 0;
      if (count === 1) return 1;
      if (count <= 3) return 2;
      if (count <= 6) return 3;
      return 4;
    }

    const headerEl = gridEl.closest(".contrib-widget")?.querySelector(".contrib-header");
    let defaultPeriodText = `GITHUB · ${WEEKS}W`;
    let defaultCountText = "—";
    let waveCleanupTimer = null;

    function formatShortDate(iso) {
      const parts = iso.split("-");
      if (parts.length !== 3) return iso;
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }

    function restoreHeader() {
      if (headerEl) headerEl.classList.remove("is-inspecting");
      if (periodEl) periodEl.textContent = defaultPeriodText;
      if (countEl) countEl.textContent = defaultCountText;
    }

    // Interactive hover readout on grid header (delegated, zero per-cell listeners)
    gridEl.addEventListener("mouseover", (event) => {
      const cell = event.target.closest(".contrib-cell[data-date]");
      if (!cell) return;
      const dateStr = cell.dataset.date;
      const cnt = Number(cell.dataset.count) || 0;
      if (headerEl) headerEl.classList.add("is-inspecting");
      if (periodEl) periodEl.textContent = formatShortDate(dateStr);
      if (countEl) countEl.textContent = `${cnt} contrib${cnt === 1 ? "" : "s"}`;
    });

    gridEl.addEventListener("mouseleave", restoreHeader);

    function renderGrid(dayMap, totalLabel, periodLabel, playWave) {
      const slots = buildDateSlots();
      const fragment = document.createDocumentFragment();
      let sum = 0;

      slots.forEach((slot, idx) => {
        const info = dayMap.get(slot.date);
        const count = info ? info.count : 0;
        const level = slot.future
          ? 0
          : info && typeof info.level === "number"
            ? info.level
            : countToLevel(count);

        if (!slot.future) sum += count;

        const cell = document.createElement("span");
        cell.className = "contrib-cell";
        cell.dataset.level = String(Math.max(0, Math.min(4, level)));
        const col = Math.floor(idx / 7);
        cell.style.setProperty("--cell-delay", `${col * 18}ms`);
        if (!slot.future) {
          cell.dataset.date = slot.date;
          cell.dataset.count = String(count);
          cell.title = `${slot.date}: ${count} contribution${count === 1 ? "" : "s"}`;
        }
        fragment.appendChild(cell);
      });

      if (waveCleanupTimer) {
        clearTimeout(waveCleanupTimer);
        waveCleanupTimer = null;
      }
      gridEl.classList.remove("is-waving");
      gridEl.replaceChildren(fragment);

      if (playWave && !prefersReducedMotion()) {
        void gridEl.offsetWidth;
        gridEl.classList.add("is-waving");
        waveCleanupTimer = setTimeout(() => {
          gridEl.classList.remove("is-waving");
          waveCleanupTimer = null;
        }, WEEKS * 18 + 300);
      }

      defaultCountText = totalLabel !== null ? totalLabel : `${sum} total`;
      if (periodLabel) {
        defaultPeriodText = periodLabel;
      }
      restoreHeader();
    }

    // Render empty monochrome grid immediately to prevent layout shift
    renderGrid(new Map(), "…", `GITHUB · ${WEEKS}W`, false);

    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const cached = JSON.parse(raw);
        if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS && Array.isArray(cached.entries)) {
          const map = new Map(cached.entries);
          renderGrid(map, cached.totalLabel, cached.periodLabel, true);
          return;
        }
      }
    } catch (_) {
      // Ignore storage errors
    }

    const saveCache = (map, totalLabel, periodLabel) => {
      try {
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            timestamp: Date.now(),
            totalLabel,
            periodLabel,
            entries: Array.from(map.entries())
          })
        );
      } catch (_) {
        // Ignore storage errors
      }
    };

    async function fetchContributions() {
      // Primary: public GitHub contributions JSON API
      try {
        const res = await fetch(
          `https://github-contributions-api.jogruber.de/v4/${GITHUB_USERNAME}?y=last`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data && Array.isArray(data.contributions)) {
          const map = new Map();
          data.contributions.forEach((item) => {
            if (item && item.date) {
              map.set(item.date, {
                count: Number(item.count) || 0,
                level: Number(item.level) || 0
              });
            }
          });
          const slots = buildDateSlots();
          const recentSum = slots.reduce(
            (acc, s) => acc + (!s.future && map.has(s.date) ? map.get(s.date).count : 0),
            0
          );
          const totalLabel = `${recentSum} contribs`;
          saveCache(map, totalLabel, `GITHUB · ${WEEKS}W`);
          renderGrid(map, totalLabel, `GITHUB · ${WEEKS}W`, true);
          return;
        }
      } catch (_) {
        // Fall through to official GitHub public events API
      }

      // Fallback: official GitHub Events API
      try {
        const res = await fetch(
          `https://api.github.com/users/${GITHUB_USERNAME}/events/public?per_page=100`,
          { headers: { Accept: "application/vnd.github+json" } }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const events = await res.json();
        if (Array.isArray(events)) {
          const map = new Map();
          events.forEach((ev) => {
            if (!ev || !ev.created_at) return;
            const dateStr = ev.created_at.slice(0, 10);
            const commits =
              ev.type === "PushEvent" && ev.payload && typeof ev.payload.size === "number"
                ? Math.max(1, ev.payload.size)
                : 1;
            const prev = map.get(dateStr) ? map.get(dateStr).count : 0;
            const next = prev + commits;
            map.set(dateStr, { count: next, level: countToLevel(next) });
          });
          const slots = buildDateSlots();
          const recentSum = slots.reduce(
            (acc, s) => acc + (!s.future && map.has(s.date) ? map.get(s.date).count : 0),
            0
          );
          const totalLabel = `${recentSum} events`;
          saveCache(map, totalLabel, `GITHUB · ${WEEKS}W`);
          renderGrid(map, totalLabel, `GITHUB · ${WEEKS}W`, true);
          return;
        }
      } catch (_) {
        renderGrid(new Map(), "—", `GITHUB · ${WEEKS}W`, true);
      }
    }

    fetchContributions();
  }

  function setActiveNav(navKey) {
    const navItems = document.querySelectorAll("[data-nav]");
    navItems.forEach((item) => {
      if (item.classList.contains("nav-link") || item.classList.contains("mobile-nav-link")) {
        item.classList.toggle("is-active", item.dataset.nav === navKey);
      }
    });
  }

  function scrollToElement(el) {
    if (!el) return;
    el.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start"
    });
  }

  function highlightContactSection() {
    const contactSection = document.getElementById("contact");
    if (!contactSection) return;

    scrollToElement(contactSection);
    contactSection.focus({ preventScroll: true });
    contactSection.classList.add("is-highlighted");
    setTimeout(() => {
      contactSection.classList.remove("is-highlighted");
    }, 1200);
  }

  function scrollIfNeeded(el) {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const alreadyVisible = rect.top >= 40 && rect.top <= window.innerHeight * 0.8;
    if (alreadyVisible) return;
    scrollToElement(el);
  }

  function handleNavAction(navKey) {
    const tabsBar = document.getElementById("profile-tabs");

    if (navKey === "home") {
      setActiveNav("home");
      window.NayrTabs.activate("projects");
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion() ? "auto" : "smooth"
      });
      return;
    }

    if (navKey === "projects") {
      setActiveNav("projects");
      window.NayrTabs.activate("projects");
      scrollIfNeeded(tabsBar);
      return;
    }

    if (navKey === "about") {
      setActiveNav("about");
      window.NayrTabs.activate("about");
      scrollIfNeeded(tabsBar);
      return;
    }

    if (navKey === "contact") {
      setActiveNav("contact");
      highlightContactSection();
    }
  }

  function initNavigation() {
    const navTriggers = document.querySelectorAll("[data-nav]");
    navTriggers.forEach((trigger) => {
      trigger.addEventListener("click", (event) => {
        event.preventDefault();
        handleNavAction(trigger.dataset.nav);
      });
    });

    const themeToggleBtn = document.getElementById("theme-toggle");
    if (themeToggleBtn) {
      const themeMeta = document.querySelector('meta[name="theme-color"]');

      const applyTheme = (mode) => {
        const isLight = mode === "light";
        if (isLight) {
          document.documentElement.setAttribute("data-theme", "light");
        } else {
          document.documentElement.removeAttribute("data-theme");
        }
        themeToggleBtn.setAttribute("aria-pressed", String(isLight));
        themeToggleBtn.setAttribute(
          "aria-label",
          isLight ? "Switch to dark mode" : "Switch to light mode"
        );
        if (themeMeta) {
          themeMeta.setAttribute("content", isLight ? "#FFFFFF" : "#09090B");
        }
      };

      const initialLight = document.documentElement.getAttribute("data-theme") === "light";
      applyTheme(initialLight ? "light" : "dark");

      let themeTransitionTimer = null;
      themeToggleBtn.addEventListener("click", () => {
        const nextMode =
          document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
        if (!prefersReducedMotion()) {
          if (themeTransitionTimer) clearTimeout(themeTransitionTimer);
          document.documentElement.classList.add("theme-transitioning");
          themeTransitionTimer = setTimeout(() => {
            document.documentElement.classList.remove("theme-transitioning");
            themeTransitionTimer = null;
          }, 260);
        }
        applyTheme(nextMode);
        try {
          localStorage.setItem("nayr_theme", nextMode);
        } catch (_) {
          // Ignore storage errors
        }
      });
    }

    document.addEventListener("nayr:tabchange", (event) => {
      const tab = event.detail && event.detail.tab;
      if (tab === "projects") {
        setActiveNav("projects");
      } else if (tab === "about") {
        setActiveNav("about");
      } else if (tab === "updates") {
        setActiveNav("home");
      }
    });
  }

  function init() {
    if (window.NayrProjects) {
      window.NayrProjects.init();
    }
    if (window.NayrUpdates) {
      window.NayrUpdates.init();
    }
    if (window.NayrTabs) {
      window.NayrTabs.init();
    }
    initNavigation();
    initTitleAnimation();
    initGitHubContributions();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
