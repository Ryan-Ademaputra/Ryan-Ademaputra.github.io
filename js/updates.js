/**
 * updates.js
 * Automatically fetches public GitHub activity for @Ryan-Ademaputra
 * with sessionStorage caching, repo-activity fallback, and offline fallback.
 */

(function () {
  "use strict";

  const GITHUB_USERNAME = "Ryan-Ademaputra";
  const EVENTS_API_URL = `https://api.github.com/users/${GITHUB_USERNAME}/events/public?per_page=20`;
  const REPOS_API_URL = `https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=pushed&direction=desc&per_page=8`;
  const CACHE_KEY = "nayr_github_updates_v1";
  const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
  const MAX_ITEMS = 6;

  const ARROW_SVG =
    '<svg class="arrow-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true">' +
    '<path d="M4.5 11.5L11.5 4.5"/>' +
    '<path d="M6 4.5h5.5V10"/>' +
    "</svg>";

  const FALLBACK_UPDATES = [
    {
      dateIso: "2026-12",
      dateLabel: "Dec 2026",
      categoryKey: "ai",
      categoryLabel: "AI",
      title: "Iterating on agent-tugas-kampus automation scripts",
      body: "Refining the Playwright scraping flow, SQLite state tracking, ClickUp synchronization, and Telegram alert pipeline for UNDIP Kulon2 assignments.",
      url: "https://github.com/Ryan-Ademaputra/agent-tugas-kampus"
    },
    {
      dateIso: "2026-12",
      dateLabel: "Dec 2026",
      categoryKey: null,
      categoryLabel: null,
      title: "Drafting Nayr-dev monochrome portfolio",
      body: "Building the HTML5, CSS3, and Vanilla JavaScript implementation for the three-column developer portfolio layout before deploying to GitHub Pages.",
      url: "https://github.com/Ryan-Ademaputra"
    }
  ];

  function classifyUpdate(repoName, text) {
    const haystack = `${repoName || ""} ${text || ""}`.toLowerCase();
    if (/(^|[^a-z])(mini|mini[- ]?project|proyek[- ]?kecil|calculator|kalkulator|tracker|cleaner|converter|todo|cli[- ]?tool)([^a-z]|$)/.test(haystack)) {
      return { categoryKey: "mini", categoryLabel: "Mini" };
    }
    if (/(^|[^a-z])(learning|belajar|study|roadmap|curriculum|course|fundamentals)([^a-z]|$)/.test(haystack)) {
      return { categoryKey: "learning", categoryLabel: "Learning" };
    }
    if (/(^|[^a-z])(ml|machine[- ]?learning|deep[- ]?learning|pytorch|tensorflow|sklearn|scikit|kaggle|dataset|regression|classification|neural|cnn|transformer|model|training)([^a-z]|$)/.test(haystack)) {
      return { categoryKey: "ml", categoryLabel: "ML" };
    }
    if (/(^|[^a-z])(ai|llm|gemini|agent|bot|prompt|rag|nlp|vision|antigravity|hermes)([^a-z]|$)/.test(haystack)) {
      return { categoryKey: "ai", categoryLabel: "AI" };
    }
    return { categoryKey: null, categoryLabel: null };
  }

  function formatDate(isoString) {
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) {
      return { dateIso: "", dateLabel: "Recent" };
    }
    const label = parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
    return {
      dateIso: parsed.toISOString(),
      dateLabel: label
    };
  }

  function shortRepoName(fullName) {
    if (!fullName) return "repository";
    const parts = fullName.split("/");
    return parts.length === 2 ? parts[1] : fullName;
  }

  function trimSentence(text, maxLen) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return "";
    if (clean.length <= maxLen) return clean;
    return clean.slice(0, maxLen - 1).trimEnd() + "…";
  }

  function parseGitHubEvents(events) {
    if (!Array.isArray(events)) return [];

    const items = [];
    const seenKeys = new Set();

    for (const ev of events) {
      if (items.length >= MAX_ITEMS) break;
      if (!ev || !ev.type || !ev.repo) continue;

      const repoFull = ev.repo.name;
      const repoName = shortRepoName(repoFull);
      const repoUrl = `https://github.com/${repoFull}`;
      const { dateIso, dateLabel } = formatDate(ev.created_at);
      let entry = null;

      if (ev.type === "PushEvent") {
        const commits = (ev.payload && Array.isArray(ev.payload.commits)) ? ev.payload.commits : [];
        const commitCount = (ev.payload && typeof ev.payload.size === "number")
          ? ev.payload.size
          : commits.length;
        const latestMsg = commits.length > 0
          ? trimSentence(commits[commits.length - 1].message.split("\n")[0], 140)
          : "";
        const branch = ev.payload && ev.payload.ref
          ? ev.payload.ref.replace("refs/heads/", "")
          : "main";

        const dedupeKey = `push:${repoFull}:${dateLabel}:${latestMsg}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        entry = {
          dateIso,
          dateLabel,
          title: `Updated ${repoName}`,
          body: latestMsg
            ? `Pushed ${commitCount || 1} commit${commitCount === 1 ? "" : "s"} to ${branch}: "${latestMsg}".`
            : `Pushed ${commitCount || 1} commit${commitCount === 1 ? "" : "s"} to branch ${branch} in ${repoName}.`,
          url: commits.length > 0 && commits[commits.length - 1].sha
            ? `${repoUrl}/commit/${commits[commits.length - 1].sha}`
            : repoUrl
        };
      } else if (ev.type === "CreateEvent") {
        const refType = ev.payload && ev.payload.ref_type ? ev.payload.ref_type : "repository";
        const refName = ev.payload && ev.payload.ref ? ev.payload.ref : "";
        if (refType !== "repository" && refType !== "branch" && refType !== "tag") continue;

        entry = {
          dateIso,
          dateLabel,
          title: refType === "repository"
            ? `Created repository ${repoName}`
            : `Created ${refType} ${refName} in ${repoName}`,
          body: refType === "repository"
            ? (trimSentence(ev.payload && ev.payload.description, 160) || `Initialized public repository ${repoName} on GitHub.`)
            : `Added new ${refType} "${refName}" in ${repoName}.`,
          url: repoUrl
        };
      } else if (ev.type === "PullRequestEvent" && ev.payload && ev.payload.pull_request) {
        const action = ev.payload.action || "updated";
        if (!["opened", "closed", "reopened"].includes(action)) continue;
        const pr = ev.payload.pull_request;
        const verb = action === "closed" && pr.merged ? "Merged" : action.charAt(0).toUpperCase() + action.slice(1);

        entry = {
          dateIso,
          dateLabel,
          title: `${verb} pull request in ${repoName}`,
          body: trimSentence(pr.title, 160) || `Pull request #${pr.number} in ${repoName}.`,
          url: pr.html_url || repoUrl
        };
      } else if (ev.type === "ReleaseEvent" && ev.payload && ev.payload.release) {
        const rel = ev.payload.release;
        entry = {
          dateIso,
          dateLabel,
          title: `Published ${rel.tag_name || "release"} for ${repoName}`,
          body: trimSentence(rel.name || rel.body, 160) || `Published a new release for ${repoName}.`,
          url: rel.html_url || repoUrl
        };
      } else if (ev.type === "IssuesEvent" && ev.payload && ev.payload.issue) {
        const action = ev.payload.action;
        if (!["opened", "closed"].includes(action)) continue;
        const issue = ev.payload.issue;
        const verb = action === "closed" ? "Closed" : "Opened";

        entry = {
          dateIso,
          dateLabel,
          title: `${verb} issue in ${repoName}`,
          body: trimSentence(issue.title, 160) || `Issue #${issue.number} in ${repoName}.`,
          url: issue.html_url || repoUrl
        };
      }

      if (entry) {
        const cat = classifyUpdate(repoName, `${entry.title} ${entry.body}`);
        entry.categoryKey = cat.categoryKey;
        entry.categoryLabel = cat.categoryLabel;
        items.push(entry);
      }
    }

    return items;
  }

  function parseGitHubRepos(repos) {
    if (!Array.isArray(repos)) return [];

    return repos
      .filter((repo) => repo && !repo.fork)
      .slice(0, MAX_ITEMS)
      .map((repo) => {
        const { dateIso, dateLabel } = formatDate(repo.pushed_at || repo.updated_at);
        const lang = repo.language ? ` Primary language: ${repo.language}.` : "";
        const cat = classifyUpdate(repo.name, repo.description || "");
        return {
          dateIso,
          dateLabel,
          categoryKey: cat.categoryKey,
          categoryLabel: cat.categoryLabel,
          title: `Updated ${repo.name}`,
          body: (trimSentence(repo.description, 150) || `Recent repository activity in ${repo.name}.`) + lang,
          url: repo.html_url || `https://github.com/${GITHUB_USERNAME}/${repo.name}`
        };
      });
  }

  function readCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items)) return null;
      if (Date.now() - parsed.timestamp > CACHE_TTL_MS) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeCache(items, sourceLabel) {
    try {
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          timestamp: Date.now(),
          sourceLabel,
          items
        })
      );
    } catch (_) {
      // Ignore storage quota or privacy-mode errors
    }
  }

  function renderUpdates(items, statusText) {
    const feed = document.getElementById("updates-feed");
    const statusEl = document.getElementById("updates-status");
    if (!feed) return;

    if (statusEl && statusText) {
      statusEl.textContent = statusText;
    }

    const fragment = document.createDocumentFragment();

    items.forEach((item) => {
      const article = document.createElement("article");
      article.className = "update-post anim-item";

      const meta = document.createElement("header");
      meta.className = "post-meta";

      const author = document.createElement("span");
      author.className = "post-author";
      author.textContent = "Ryan Ademaputra";

      const handle = document.createElement("span");
      handle.className = "post-handle";
      handle.textContent = "@nayr";

      const sep = document.createElement("span");
      sep.className = "post-sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "·";

      const time = document.createElement("time");
      time.className = "post-date";
      if (item.dateIso) {
        time.setAttribute("datetime", item.dateIso);
      }
      time.textContent = item.dateLabel;

      meta.append(author, handle, sep, time);
      article.appendChild(meta);

      const title = document.createElement("h3");
      title.className = "post-title";
      title.textContent = item.title;
      article.appendChild(title);

      const body = document.createElement("p");
      body.className = "post-body";
      body.textContent = item.body;
      article.appendChild(body);

      if (item.categoryLabel || item.url) {
        const footer = document.createElement("footer");
        footer.className = "post-footer";

        if (item.categoryLabel) {
          const category = document.createElement("span");
          category.className = "post-category";
          category.innerHTML = `<span class="post-category-slash" aria-hidden="true">//</span><span>${item.categoryLabel}</span>`;
          footer.appendChild(category);
        }

        if (item.url) {
          const link = document.createElement("a");
          link.className = "post-github-link";
          link.href = item.url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.innerHTML = `<span>GitHub</span>${ARROW_SVG}`;
          footer.appendChild(link);
        }

        article.appendChild(footer);
      }

      fragment.appendChild(article);
    });

    const panel = document.getElementById("panel-updates");
    const visible = panel && !panel.hidden;
    if (visible && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      feed.classList.add("is-filtering-from");
    }
    feed.replaceChildren(fragment);

    if (visible && window.NayrScrollReveal) {
      window.NayrScrollReveal.observe(feed, { belowFoldOnly: true });
    }
    if (visible && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      void feed.offsetHeight;
      requestAnimationFrame(() => feed.classList.remove("is-filtering-from"));
    }
  }

  async function fetchJson(url) {
    const response = await fetch(url, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  }

  async function loadUpdates(forceRefresh) {
    const refreshBtn = document.getElementById("updates-refresh");
    if (refreshBtn) {
      refreshBtn.disabled = true;
    }

    if (!forceRefresh) {
      const cached = readCache();
      if (cached && cached.items.length > 0) {
        renderUpdates(cached.items, cached.sourceLabel);
        if (refreshBtn) refreshBtn.disabled = false;
        return;
      }
    }

    const statusEl = document.getElementById("updates-status");
    if (statusEl) {
      statusEl.textContent = `Syncing public GitHub activity (@${GITHUB_USERNAME})…`;
    }

    try {
      const events = await fetchJson(EVENTS_API_URL);
      let items = parseGitHubEvents(events);
      let sourceLabel = `Auto-synced from GitHub (@${GITHUB_USERNAME})`;

      if (items.length === 0) {
        const repos = await fetchJson(REPOS_API_URL);
        items = parseGitHubRepos(repos);
        sourceLabel = `Auto-synced from GitHub repositories (@${GITHUB_USERNAME})`;
      }

      if (items.length > 0) {
        writeCache(items, sourceLabel);
        renderUpdates(items, sourceLabel);
      } else {
        renderUpdates(
          FALLBACK_UPDATES,
          "No recent public GitHub events found · showing local baseline updates"
        );
      }
    } catch (_) {
      renderUpdates(
        FALLBACK_UPDATES,
        "GitHub feed unavailable offline or rate-limited · showing local fallback"
      );
    } finally {
      if (refreshBtn) {
        refreshBtn.disabled = false;
      }
    }
  }

  function initUpdates() {
    const refreshBtn = document.getElementById("updates-refresh");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => {
        loadUpdates(true);
      });
    }

    // Render baseline immediately to avoid empty flash, then hydrate live feed
    renderUpdates(FALLBACK_UPDATES, `Syncing public GitHub activity (@${GITHUB_USERNAME})…`);
    loadUpdates(false);
  }

  window.NayrUpdates = {
    init: initUpdates,
    refresh: () => loadUpdates(true)
  };
})();
