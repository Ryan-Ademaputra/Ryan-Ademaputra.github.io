/**
 * tabs.js
 * True overlapping cross-fade tab transitions with smooth height interpolation
 * and GPU-accelerated sliding underline — zero blank gap, zero flash, zero reset.
 */

(function () {
  "use strict";

  const TAB_ORDER = ["projects", "updates", "about"];
  const TRANSITION_MS = 250;

  let activeTab = "projects";
  let transitionToken = 0;
  let cleanupTimer = null;

  const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function getTabElements() {
    return {
      container: document.querySelector(".feed-panels"),
      tabButtons: Array.from(document.querySelectorAll(".tab-btn[data-tab]")),
      panels: Array.from(document.querySelectorAll(".tab-panel[data-panel]")),
      indicator: document.querySelector(".tabs-indicator")
    };
  }

  function updateIndicator(tabName) {
    const { indicator } = getTabElements();
    if (!indicator) return;
    const index = Math.max(0, TAB_ORDER.indexOf(tabName));
    indicator.style.transform = `translateX(${index * 100}%)`;
  }

  function activateTab(nextTab, options) {
    const opts = options || {};
    if (!TAB_ORDER.includes(nextTab)) return;

    const { container, tabButtons, panels } = getTabElements();
    const currentPanel = panels.find((p) => p.dataset.panel === activeTab);
    const targetPanel = panels.find((p) => p.dataset.panel === nextTab);
    if (!targetPanel) return;

    if (nextTab === activeTab && !opts.force) {
      return;
    }

    transitionToken += 1;
    const myToken = transitionToken;

    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }

    // Update tab button states and sliding underline immediately
    tabButtons.forEach((btn) => {
      const isSelected = btn.dataset.tab === nextTab;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
    });

    updateIndicator(nextTab);

    const reduced = prefersReducedMotion();

    if (!currentPanel || currentPanel === targetPanel || reduced || !container) {
      panels.forEach((panel) => {
        panel.classList.remove("is-leaving", "is-entering-from");
        const isTarget = panel === targetPanel;
        panel.hidden = !isTarget;
        panel.classList.toggle("is-active", isTarget);
      });
      if (container) container.style.height = "";
      activeTab = nextTab;

      if (window.NayrScrollReveal) {
        window.NayrScrollReveal.observe(targetPanel, { belowFoldOnly: true });
      }
      document.dispatchEvent(new CustomEvent("nayr:tabchange", { detail: { tab: nextTab } }));
      return;
    }

    // Lock container height at current height before overlapping panels
    const startHeight = container.getBoundingClientRect().height;
    container.style.height = `${startHeight}px`;

    // Clean any other unrelated panels
    panels.forEach((panel) => {
      if (panel !== currentPanel && panel !== targetPanel) {
        panel.classList.remove("is-leaving", "is-entering-from", "is-active");
        panel.hidden = true;
      }
    });

    // Prepare incoming panel BEFORE unhiding so there is zero flash or blank void
    targetPanel.classList.remove("is-leaving");
    targetPanel.classList.add("is-entering-from");
    targetPanel.hidden = false;
    targetPanel.classList.add("is-active");

    // Only below-the-fold items use scroll-reveal; visible items cross-fade seamlessly
    if (window.NayrScrollReveal) {
      window.NayrScrollReveal.observe(targetPanel, { belowFoldOnly: true });
    }

    const endHeight = targetPanel.getBoundingClientRect().height;
    activeTab = nextTab;

    // Force layout flush so both start states are committed before the cross-fade frame
    void targetPanel.offsetHeight;

    requestAnimationFrame(() => {
      if (myToken !== transitionToken) return;
      // Simultaneous cross-fade: outgoing fades out while incoming glides in + container height interpolates
      currentPanel.classList.remove("is-active", "is-entering-from");
      currentPanel.classList.add("is-leaving");
      targetPanel.classList.remove("is-entering-from");
      container.style.height = `${endHeight}px`;
    });

    cleanupTimer = setTimeout(() => {
      if (myToken !== transitionToken) return;
      currentPanel.hidden = true;
      currentPanel.classList.remove("is-leaving");
      container.style.height = "";
      cleanupTimer = null;
    }, TRANSITION_MS);

    if (typeof opts.onChange === "function") {
      opts.onChange(nextTab);
    }

    document.dispatchEvent(
      new CustomEvent("nayr:tabchange", { detail: { tab: nextTab } })
    );
  }

  function initTabs() {
    const { tabButtons } = getTabElements();

    tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activateTab(btn.dataset.tab);
      });

      btn.addEventListener("keydown", (event) => {
        const currentIndex = TAB_ORDER.indexOf(btn.dataset.tab);
        let targetIndex = -1;

        if (event.key === "ArrowRight") {
          targetIndex = (currentIndex + 1) % TAB_ORDER.length;
        } else if (event.key === "ArrowLeft") {
          targetIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
        } else if (event.key === "Home") {
          targetIndex = 0;
        } else if (event.key === "End") {
          targetIndex = TAB_ORDER.length - 1;
        }

        if (targetIndex !== -1) {
          event.preventDefault();
          const nextTabName = TAB_ORDER[targetIndex];
          const nextBtn = tabButtons.find((b) => b.dataset.tab === nextTabName);
          if (nextBtn) {
            nextBtn.focus();
            activateTab(nextTabName);
          }
        }
      });
    });

    updateIndicator(activeTab);

    const defaultPanel = document.querySelector('.tab-panel[data-panel="projects"]');
    if (defaultPanel && window.NayrScrollReveal) {
      window.NayrScrollReveal.observe(defaultPanel, { belowFoldOnly: true });
    }
  }

  window.NayrTabs = {
    init: initTabs,
    activate: activateTab,
    getActive: () => activeTab
  };
})();
