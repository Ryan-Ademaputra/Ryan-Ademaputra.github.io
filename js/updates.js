/**
 * updates.js
 * Automatically fetches public GitHub activity for @Ryan-Ademaputra
 * with sessionStorage caching, repo-activity fallback, and offline fallback.
 */

(function () {
  "use strict";

  const GITHUB_USERNAME = "Ryan-Ademaputra";
  const EVENTS_API_URL = `https://api.github.com/users/${GITHUB_USERNAME}/events/public?per_page=20`;
  const REPOS_API_URL = `https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=pushed&direction=desc&per_page=6&type=owner`;
  const CACHE_KEY = "nayr_github_updates_v4";
  const BACKUP_CACHE_KEY = "nayr_github_updates_backup_v4";
  const CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes
  const MAX_ITEMS = 6;
  const MAX_COMMIT_REPOS = 3;
  const COMMITS_PER_REPO = 6;

  const ARROW_SVG =
    '<svg class="arrow-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true">' +
    '<path d="M4.5 11.5L11.5 4.5"/>' +
    '<path d="M6 4.5h5.5V10"/>' +
    "</svg>";

  const FALLBACK_UPDATES = [
    {
      dateIso: "2026-12",
      dateLabel: "Dec 2026",
      categoryKey: "vibe-coding",
      categoryLabel: "Vibe Coding",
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
      return { categoryKey: "mini-project", categoryLabel: "Mini Project" };
    }
    if (/(^|[^a-z])(learning|belajar|study|roadmap|curriculum|course|fundamentals)([^a-z]|$)/.test(haystack)) {
      return { categoryKey: "learning", categoryLabel: "Learning" };
    }
    if (/(^|[^a-z])(ml|machine[- ]?learning|deep[- ]?learning|pytorch|tensorflow|sklearn|scikit|kaggle|dataset|regression|classification|neural|cnn|transformer|model|training)([^a-z]|$)/.test(haystack)) {
      return { categoryKey: "machine-learning", categoryLabel: "Machine Learning" };
    }
    if (/(^|[^a-z])(vibe[- ]?coding|vibecoding|ai|llm|gemini|agent|bot|prompt|rag|nlp|vision|antigravity|hermes)([^a-z]|$)/.test(haystack)) {
      return { categoryKey: "vibe-coding", categoryLabel: "Vibe Coding" };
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

        const headSha = ev.payload && ev.payload.head ? String(ev.payload.head) : "";
        const commitSha =
          commits.length > 0 && commits[commits.length - 1].sha
            ? commits[commits.length - 1].sha
            : headSha;

        const dedupeKey = `push:${repoFull}:${dateLabel}:${latestMsg || commitSha.slice(0, 7)}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        entry = {
          dateIso,
          dateLabel,
          title: `Updated ${repoName}`,
          body: latestMsg
            ? `Pushed ${commitCount || 1} commit${commitCount === 1 ? "" : "s"} to ${branch}: "${latestMsg}".`
            : `Pushed ${commitCount || 1} commit${commitCount === 1 ? "" : "s"} to branch ${branch} in ${repoName}.`,
          url: commitSha ? `${repoUrl}/commit/${commitSha}` : repoUrl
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
    const payload = JSON.stringify({
      timestamp: Date.now(),
      sourceLabel,
      items
    });
    try {
      sessionStorage.setItem(CACHE_KEY, payload);
    } catch (_) {
      // Ignore storage quota or privacy-mode errors
    }
    try {
      localStorage.setItem(BACKUP_CACHE_KEY, payload);
    } catch (_) {
      // Ignore storage quota or privacy-mode errors
    }
  }

  function readBackupCache() {
    try {
      const raw = localStorage.getItem(BACKUP_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) return null;
      return parsed;
    } catch (_) {
      return null;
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

  function isAutomatedCommit(commitItem, subject) {
    if (!commitItem || !commitItem.commit) return true;
    const authorType = commitItem.author && commitItem.author.type;
    const authorName =
      (commitItem.commit.author && commitItem.commit.author.name) ||
      (commitItem.author && commitItem.author.login) ||
      "";
    const fullMsg = String(commitItem.commit.message || "");

    if (authorType === "Bot" || /\[bot\]$/i.test(authorName)) return true;
    if (/\[skip ci\]/i.test(fullMsg)) return true;
    if (/^Merge (branch|pull request|remote-tracking branch)\b/i.test(subject)) return true;
    return false;
  }

  function buildCommitEntry(repo, commitItem) {
    const rawMsg = String((commitItem.commit && commitItem.commit.message) || "");
    const lines = rawMsg.split("\n").map((line) => line.trim()).filter(Boolean);
    const subject = trimSentence(lines[0] || "", 140);
    if (!subject || isAutomatedCommit(commitItem, subject)) {
      return null;
    }

    const isoDate =
      (commitItem.commit.author && commitItem.commit.author.date) ||
      (commitItem.commit.committer && commitItem.commit.committer.date) ||
      repo.pushed_at ||
      repo.updated_at;
    const parsedTime = Date.parse(isoDate);
    const timestampMs = Number.isNaN(parsedTime) ? 0 : parsedTime;
    const { dateIso, dateLabel } = formatDate(isoDate);
    const shortSha = commitItem.sha ? String(commitItem.sha).slice(0, 7) : "";
    const branch = repo.default_branch || "main";
    const isGenericPlaceholder = /^changed files:?$/i.test(subject);

    const title = isGenericPlaceholder
      ? `Updated ${repo.name}`
      : trimSentence(subject, 96);
    const body = isGenericPlaceholder
      ? `Pushed updates to ${repo.name} (${branch}${shortSha ? ` · ${shortSha}` : ""}).`
      : `Pushed to ${repo.name} · branch ${branch}${shortSha ? ` (${shortSha})` : ""}.`;

    const cat = classifyUpdate(repo.name, `${subject} ${repo.description || ""}`);
    const repoUrl = repo.html_url || `https://github.com/${GITHUB_USERNAME}/${repo.name}`;

    return {
      timestampMs,
      dedupeKey: `${repo.name}:${dateLabel}:${subject.toLowerCase()}`,
      dateIso,
      dateLabel,
      categoryKey: cat.categoryKey,
      categoryLabel: cat.categoryLabel,
      title,
      body,
      url: commitItem.html_url || (commitItem.sha ? `${repoUrl}/commit/${commitItem.sha}` : repoUrl)
    };
  }

  async function fetchRecentRepoCommits(repos, forceRefresh) {
    if (!Array.isArray(repos)) return [];

    const activeRepos = repos
      .filter((repo) => repo && !repo.fork && !repo.private && repo.name)
      .slice(0, MAX_COMMIT_REPOS);

    if (activeRepos.length === 0) return [];

    const results = await Promise.allSettled(
      activeRepos.map(async (repo) => {
        const commitsUrl = `https://api.github.com/repos/${GITHUB_USERNAME}/${encodeURIComponent(
          repo.name
        )}/commits?per_page=${COMMITS_PER_REPO}`;
        const commits = await fetchJson(commitsUrl, forceRefresh);
        if (!Array.isArray(commits)) return [];
        return commits.map((c) => buildCommitEntry(repo, c)).filter(Boolean);
      })
    );

    const collected = [];
    results.forEach((res) => {
      if (res.status === "fulfilled" && Array.isArray(res.value)) {
        collected.push(...res.value);
      }
    });

    collected.sort((a, b) => b.timestampMs - a.timestampMs);

    const seen = new Set();
    const items = [];
    for (const entry of collected) {
      if (items.length >= MAX_ITEMS) break;
      if (seen.has(entry.dedupeKey)) continue;
      seen.add(entry.dedupeKey);
      items.push({
        dateIso: entry.dateIso,
        dateLabel: entry.dateLabel,
        categoryKey: entry.categoryKey,
        categoryLabel: entry.categoryLabel,
        title: entry.title,
        body: entry.body,
        url: entry.url
      });
    }

    return items;
  }

  async function fetchJson(url, forceRefresh) {
    const options = {
      headers: { Accept: "application/vnd.github+json" }
    };
    if (forceRefresh) {
      options.cache = "no-store";
    }
    const response = await fetch(url, options);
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
      let items = [];
      let sourceLabel = `Auto-synced from GitHub (@${GITHUB_USERNAME})`;
      let repos = [];

      // Primary: fetch live commits directly from recently pushed public repos
      // (avoids GitHub /events/public delays and missing PushEvent commit payloads)
      try {
        repos = await fetchJson(REPOS_API_URL, forceRefresh);
        items = await fetchRecentRepoCommits(repos, forceRefresh);
      } catch (_) {
        // Fall through to Events API fallback
      }

      // Secondary fallback: public Events API
      if (items.length === 0) {
        try {
          const events = await fetchJson(EVENTS_API_URL, forceRefresh);
          items = parseGitHubEvents(events);
        } catch (_) {
          // Fall through to repository summary fallback
        }
      }

      // Tertiary fallback: repository push metadata
      if (items.length === 0 && repos.length > 0) {
        items = parseGitHubRepos(repos);
        sourceLabel = `Auto-synced from GitHub repositories (@${GITHUB_USERNAME})`;
      }

      if (items.length > 0) {
        writeCache(items, sourceLabel);
        renderUpdates(items, sourceLabel);
      } else {
        const backup = readBackupCache();
        if (backup) {
          renderUpdates(backup.items, "Showing last synced GitHub commits (API rate-limited)");
        } else {
          renderUpdates(
            FALLBACK_UPDATES,
            "No recent public GitHub activity found · showing local baseline updates"
          );
        }
      }
    } catch (_) {
      const backup = readBackupCache();
      if (backup) {
        renderUpdates(backup.items, "Showing last synced GitHub commits (offline or rate-limited)");
      } else {
        renderUpdates(
          FALLBACK_UPDATES,
          "GitHub feed unavailable offline or rate-limited · showing local fallback"
        );
      }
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
