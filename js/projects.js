/**
 * projects.js
 * Automatically syncs published public GitHub repositories for @Ryan-Ademaputra,
 * classifies each repository into AI, ML, or Learning using weighted multi-signal matching,
 * and powers the filterable feed + accessible GitHub-style project detail & folder explorer modal.
 */

(function () {
  "use strict";

  const GITHUB_USERNAME = "Ryan-Ademaputra";
  const REPOS_API_URL = `https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=pushed&direction=desc&per_page=30&type=owner`;
  const CACHE_KEY = "nayr_github_projects_v7";
  const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

  // Repositories intentionally excluded from the Projects feed
  const EXCLUDED_REPOS = new Set([
    "nayr-dev",
    "ryan-ademaputra.github.io",
    GITHUB_USERNAME.toLowerCase()
  ]);

  const ARROW_SVG =
    '<svg class="arrow-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true">' +
    '<path d="M4.5 11.5L11.5 4.5"/>' +
    '<path d="M6 4.5h5.5V10"/>' +
    "</svg>";

  const CHEVRON_SVG =
    '<svg class="chevron-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true">' +
    '<path d="M6 3.5L10.5 8 6 12.5"/>' +
    "</svg>";

  const FOLDER_SVG =
    '<svg class="explorer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' +
    '<path d="M3 5h7l2 2h9v12H3V5z"/>' +
    "</svg>";

  const FILE_SVG =
    '<svg class="explorer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' +
    '<path d="M6 3h9l5 5v13H6V3z"/>' +
    '<path d="M15 3v5h5"/>' +
    "</svg>";

  const UP_SVG =
    '<svg class="explorer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' +
    '<path d="M19 12H5"/>' +
    '<path d="M11 6l-6 6 6 6"/>' +
    "</svg>";

  const PIN_SVG =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true">' +
    '<path d="M9.5 2.5L13.5 6.5L10.5 9.5L9.5 12.5L3.5 6.5L6.5 5.5L9.5 2.5Z"/>' +
    '<path d="M6.5 9.5L2.5 13.5"/>' +
    "</svg>";

  /* AUTO-LEARNING-META:START */
  const AUTO_LEARNING_META = {
    "completedCount": 1,
    "totalCount": 15,
    "activeModule": "02-core-data-structures",
    "status": "Learning · 1/15 Modules Completed",
    "description": "Study 2 hours every day with predetermined goals. Progress: 1/15 modules completed (active: Core Data Structures)."
  };
/* AUTO-LEARNING-META:END */

  /* Verified rich detail overrides for known repositories */
  const CURATED_OVERRIDES = {
    learning: {
      categoryKey: "learning",
      categoryLabel: "Learning",
      description: AUTO_LEARNING_META.description,
      modal: {
        status: AUTO_LEARNING_META.status,
        overview:
          "Structured daily study repository covering Python fundamentals through Machine Learning, NLP, Computer Vision, Generative AI, and MLOps.",
        problem:
          "Tracking multi-month self-study across sequential technical modules becomes scattered when split across separate repositories.",
        solution:
          "Consolidated all learning modules into a single browsable repository organized by track and sequential study folders.",
        architecture:
          "Organized under Machine-Learning/ with sequential topic modules. Click any folder above to inspect its contents directly.",
        technologies: ["Python", "Git", "Machine Learning"]
      }
    },
    "agent-tugas-kampus": {
      categoryKey: "vibe-coding",
      categoryLabel: "Vibe Coding",
      description:
        "Python automation system using Playwright, SQLite, ClickUp API, and Telegram alerts to track university assignments at UNDIP Kulon2.",
      modal: {
        status: "Vibe Coding · Automation",
        overview:
          "Python-based university assignment tracker built to collect course tasks from the UNDIP Kulon2 portal, sync changes into ClickUp, and deliver Telegram notifications.",
        problem:
          "Manually checking UNDIP Kulon2 across multiple courses makes it easy to miss newly posted assignments or updated deadlines.",
        solution:
          "Automates portal text retrieval using Playwright with persisted session state, extracts structured task fields, tracks new or changed items locally in SQLite, syncs tasks to ClickUp, and sends alerts via Telegram.",
        architecture:
          "Modular Python pipeline: scraper.py (Playwright portal retrieval), extractor.py (structured task extraction), state.py (SQLite deduplication and ClickUp ID mapping), clickup_sync.py (ClickUp API sync), and notifier.py (Telegram Bot notifications).",
        technologies: [
          "Python",
          "Playwright",
          "SQLite",
          "ClickUp API",
          "Telegram Bot API",
          "Pydantic"
        ]
      }
    }
  };

  /* Featured local/private projects displayed alongside synced public GitHub repos.
     If a repo with the same name is later made public on GitHub, the live public repo
     automatically replaces its private entry and unlocks the README & Files tabs. */
  const FEATURED_PRIVATE_PROJECTS = [
    {
      id: "onefourth",
      repoName: "oneFourth",
      title: "oneFourth",
      pinned: false,
      isPrivate: true,
      categoryKey: "vibe-coding",
      categoryLabel: "Vibe Coding",
      date: "Dec 2026",
      datetime: "2026-12",
      description:
        "Serverless multi-user AI assistant on Telegram & WhatsApp Cloud API for discovering verified scholarships, internships, and jobs using Cloudflare Workers, D1, and Gemini AI.",
      cardLinkLabel: null,
      cardLinkUrl: null,
      modal: {
        status: "Vibe Coding · Serverless Telegram Bot",
        overview:
          "2-way, multi-user career and scholarship discovery bot running 24/7 on Cloudflare Workers and Cloudflare D1 (SQLite), combining scheduled catalog sync, live web search grounding, and Gemini AI.",
        problem:
          "Students spend hours checking scattered portals for scholarships, internships, and jobs, often encountering expired deadlines, closed listings, or irrelevant openings.",
        solution:
          "Guides each user through a 3-step profile onboarding in Telegram, pairs a 6-hour Cloudflare Cron catalog sync (Remotive, Arbeitnow, official Indonesian portals) with live web search fallback, deduplicates seen URLs per user, and analyzes compatibility for any pasted opportunity link.",
        architecture:
          "Cloudflare Worker (Hono + TypeScript) handling Telegram Bot API webhooks and HMAC-SHA256 WhatsApp webhooks, backed by Cloudflare D1 (SQLite) for profiles/opportunities/bookmarks, Gemini AI for NLU/ranking/analysis, and 6-hour Cron Triggers.",
        technologies: [
          "TypeScript",
          "Cloudflare Workers",
          "Hono",
          "Cloudflare D1",
          "Gemini AI",
          "Telegram Bot API",
          "Vitest"
        ],
        liveUrl: null,
        repoUrl: null,
        repoPlaceholder: "Private repository · Source available on request"
      }
    },
    {
      id: "agent-tugas-kampus",
      repoName: "agent-tugas-kampus",
      title: "agent-tugas-kampus",
      pinned: false,
      isPrivate: true,
      categoryKey: "vibe-coding",
      categoryLabel: "Vibe Coding",
      date: "Dec 2026",
      datetime: "2026-12",
      description: CURATED_OVERRIDES["agent-tugas-kampus"].description,
      cardLinkLabel: null,
      cardLinkUrl: null,
      modal: {
        ...CURATED_OVERRIDES["agent-tugas-kampus"].modal,
        status: "Vibe Coding · Telegram Automation Bot",
        liveUrl: null,
        repoUrl: null,
        repoPlaceholder: "Private repository · Source available on request"
      }
    }
  ];

  /* Mini-projects inside Learning/Machine-Learning/01-python-fundamentals/06-proyek-akhir */
  const LEARNING_MINI_PROJECTS = [
    {
      id: "log-cleaner-cli",
      repoName: "Learning",
      defaultExplorerPath: "Machine-Learning/01-python-fundamentals/06-proyek-akhir/log_cleaner",
      title: "Log Cleaner CLI",
      pinned: false,
      isPrivate: false,
      categoryKey: "mini-project",
      categoryLabel: "Mini Project",
      date: "Dec 2026",
      datetime: "2026-12",
      description:
        "Python log preprocessing pipeline that reads raw logs, validates timestamp and severity formats (INFO/WARN/ERROR), removes duplicates, and exports clean logs.",
      cardLinkLabel: "GitHub",
      cardLinkUrl:
        "https://github.com/Ryan-Ademaputra/Learning/tree/main/Machine-Learning/01-python-fundamentals/06-proyek-akhir/log_cleaner",
      modal: {
        status: "Mini Project · Python Data Preprocessing",
        overview:
          "Mini-project from Python Fundamentals implementing a structured file-to-file log cleaning pipeline from raw.log to clean.log.",
        problem:
          "Raw application logs frequently contain blank lines, malformed records, inconsistent casing, and repeated entries that hinder analysis.",
        solution:
          "Chains five focused Python functions: file ingestion with FileNotFoundError handling, whitespace stripping, 3-part pipe-delimited format and level validation, order-preserving set deduplication, and clean file output.",
        architecture:
          "Single-module pipeline (log_cleaner_mini.py) using pathlib.Path and Python standard library sets/lists inside Learning/Machine-Learning/01-python-fundamentals/06-proyek-akhir/log_cleaner.",
        technologies: ["Python", "pathlib", "Data Cleaning", "CLI"],
        liveUrl: null,
        repoUrl:
          "https://github.com/Ryan-Ademaputra/Learning/tree/main/Machine-Learning/01-python-fundamentals/06-proyek-akhir/log_cleaner",
        repoPlaceholder: null
      }
    },
    {
      id: "coffee-expense-tracker",
      repoName: "Learning",
      defaultExplorerPath: "Machine-Learning/01-python-fundamentals/06-proyek-akhir",
      title: "Coffee Expense Tracker",
      pinned: false,
      isPrivate: false,
      categoryKey: "mini-project",
      categoryLabel: "Mini Project",
      date: "Dec 2026",
      datetime: "2026-12",
      description:
        "Interactive Python CLI utility for recording itemized coffee purchases with integer input validation, formatted IDR totals, and average spend calculation.",
      cardLinkLabel: "GitHub",
      cardLinkUrl:
        "https://github.com/Ryan-Ademaputra/Learning/blob/main/Machine-Learning/01-python-fundamentals/06-proyek-akhir/kopi_tracker.py",
      modal: {
        status: "Mini Project · Python CLI Utility",
        overview:
          "Interactive terminal expense tracker built to practice modular functions, typed lists of dictionaries, exception handling, and formatted currency output.",
        problem:
          "Quickly logging small daily purchases from the terminal requires clean loop control and graceful handling of invalid numeric input.",
        solution:
          "Separates item collection (kumpulan_item), aggregation (hitung_total), and averaging (hitung_rata_rata) with try/except ValueError validation and comma-formatted Rupiah output.",
        architecture:
          "Modular typed Python script (kopi_tracker.py) with standard __main__ entry point inside Learning/Machine-Learning/01-python-fundamentals/06-proyek-akhir.",
        technologies: ["Python", "Type Hints", "CLI"],
        liveUrl: null,
        repoUrl:
          "https://github.com/Ryan-Ademaputra/Learning/blob/main/Machine-Learning/01-python-fundamentals/06-proyek-akhir/kopi_tracker.py",
        repoPlaceholder: null
      }
    },
    {
      id: "course-grade-calculator",
      repoName: "Learning",
      defaultExplorerPath: "Machine-Learning/01-python-fundamentals/06-proyek-akhir",
      title: "Course Grade Calculator",
      pinned: false,
      isPrivate: false,
      categoryKey: "mini-project",
      categoryLabel: "Mini Project",
      date: "Dec 2026",
      datetime: "2026-12",
      description:
        "Interactive Python CLI calculator that validates course counts and numeric grades using try/except loops and computes formatted average scores.",
      cardLinkLabel: "GitHub",
      cardLinkUrl:
        "https://github.com/Ryan-Ademaputra/Learning/blob/main/Machine-Learning/01-python-fundamentals/06-proyek-akhir/kalkulator_nilai.py",
      modal: {
        status: "Mini Project · Python Fundamentals",
        overview:
          "Mini-project applying validated user input loops, list accumulation, and helper functions to compute average university course scores.",
        problem:
          "Unvalidated terminal input can crash grade calculation scripts when non-numeric values or zero/negative course counts are entered.",
        solution:
          "Wraps course count and score prompts in guarded try/except ValueError loops, stores scores in a list, and computes safe averages with formatted f-string output.",
        architecture:
          "Standalone Python CLI script (kalkulator_nilai.py) located in Learning/Machine-Learning/01-python-fundamentals/06-proyek-akhir.",
        technologies: ["Python", "Exception Handling", "CLI"],
        liveUrl: null,
        repoUrl:
          "https://github.com/Ryan-Ademaputra/Learning/blob/main/Machine-Learning/01-python-fundamentals/06-proyek-akhir/kalkulator_nilai.py",
        repoPlaceholder: null
      }
    }
  ];

  /* AUTO-MINI-PROJECTS:START */
  const AUTO_DISCOVERED_MINI_PROJECTS = [];
/* AUTO-MINI-PROJECTS:END */

  /* Local baseline used immediately before fetch completes or when offline/rate-limited */
  const FALLBACK_PROJECTS = [
    ...FEATURED_PRIVATE_PROJECTS,
    ...LEARNING_MINI_PROJECTS,
    ...AUTO_DISCOVERED_MINI_PROJECTS,
    {
      id: "learning",
      repoName: "Learning",
      title: "Learning",
      pinned: false,
      isPrivate: false,
      categoryKey: "learning",
      categoryLabel: "Learning",
      date: "Dec 2026",
      datetime: "2026-12",
      description: CURATED_OVERRIDES.learning.description,
      cardLinkLabel: "GitHub",
      cardLinkUrl: "https://github.com/Ryan-Ademaputra/Learning",
      modal: {
        ...CURATED_OVERRIDES.learning.modal,
        liveUrl: null,
        repoUrl: "https://github.com/Ryan-Ademaputra/Learning",
        repoPlaceholder: null
      }
    }
  ];

  function mergeWithFeaturedPrivate(publicProjects) {
    const publicIds = new Set(publicProjects.map((p) => p.id.toLowerCase()));
    const privateOnly = FEATURED_PRIVATE_PROJECTS.filter(
      (p) => !publicIds.has(p.id.toLowerCase())
    );
    const miniOnly = [...LEARNING_MINI_PROJECTS, ...AUTO_DISCOVERED_MINI_PROJECTS].filter(
      (p) => !publicIds.has(p.id.toLowerCase())
    );
    return [...privateOnly, ...publicProjects, ...miniOnly];
  }

  /* Smart weighted Vibe Coding vs. Machine Learning vs. Mini Project vs. Learning classifier */
  const EXPLICIT_TOPICS = {
    mini: new Set(["mini", "mini-project", "mini-projects", "small-project", "utility", "cli-tool"]),
    learning: new Set(["learning", "study", "roadmap", "curriculum", "course", "belajar"]),
    ml: new Set(["ml", "machine-learning", "deep-learning", "data-science"]),
    vibe: new Set(["vibe-coding", "vibecoding", "ai", "artificial-intelligence", "ai-agent", "genai", "llm"])
  };

  const MINI_PATTERNS = [
    { re: /(^|[^a-z])(mini|mini[-_ ]?project|proyek[-_ ]?kecil|proyek[-_ ]?akhir|small[-_ ]?project|tiny|micro)([^a-z]|$)/i, weight: 5 },
    { re: /(^|[^a-z])(calculator|kalkulator|tracker|cleaner|converter|todo|to[-_ ]?do|timer|stopwatch|quiz|counter)([^a-z]|$)/i, weight: 4 },
    { re: /(^|[^a-z])(cli|utility|utilities|helper|snippet|starter|simple|basic|sandbox)([^a-z]|$)/i, weight: 2.5 }
  ];

  const LEARNING_PATTERNS = [
    { re: /(^|[^a-z])(learning|belajar|study|roadmap|curriculum|course|courses|bootcamp|fundamentals|tutorial|notes)([^a-z]|$)/i, weight: 5 },
    { re: /(^|[^a-z])(exercise|exercises|latihan|practice|modul|module|handbook)([^a-z]|$)/i, weight: 3 }
  ];

  const ML_PATTERNS = [
    { re: /(^|[^a-z])(ml|machine[-_ ]?learning|deep[-_ ]?learning|data[-_ ]?science)([^a-z]|$)/i, weight: 4 },
    { re: /(^|[^a-z])(pytorch|tensorflow|keras|scikit[-_ ]?learn|sklearn|xgboost|lightgbm|catboost|kaggle)([^a-z]|$)/i, weight: 4 },
    { re: /(^|[^a-z])(neural[-_ ]?net|cnn|rnn|lstm|gnn|gan|transformer|computer[-_ ]?vision|opencv|yolo)([^a-z]|$)/i, weight: 3 },
    { re: /(^|[^a-z])(regression|classification|classifier|clustering|forecasting|prediction|predictor|dataset|training|eda|pandas|numpy)([^a-z]|$)/i, weight: 3 },
    { re: /(^|[^a-z])(model|models|notebook|ipynb|supervised|unsupervised|reinforcement[-_ ]?learning)([^a-z]|$)/i, weight: 2 }
  ];

  const VIBE_PATTERNS = [
    { re: /(^|[^a-z])(vibe[-_ ]?coding|vibecoding|ai|artificial[-_ ]?intelligence|genai|generative[-_ ]?ai|agentic)([^a-z]|$)/i, weight: 4 },
    { re: /(^|[^a-z])(llm|llms|gemini|openai|chatgpt|claude|ollama|langchain|langgraph|llamaindex|mcp|rag)([^a-z]|$)/i, weight: 4 },
    { re: /(^|[^a-z])(agent|agents|chatbot|assistant|copilot|prompt|embedding|embeddings|vector[-_ ]?db)([^a-z]|$)/i, weight: 3 },
    { re: /(^|[^a-z])(bot|automation|auto[-_ ]?label|workflow|scraper|antigravity|hermes)([^a-z]|$)/i, weight: 2 }
  ];

  function scorePatterns(text, patterns, multiplier) {
    if (!text) return 0;
    let total = 0;
    for (const { re, weight } of patterns) {
      if (re.test(text)) {
        total += weight * multiplier;
      }
    }
    return total;
  }

  function classifyRepo(repo) {
    const rawTopics = Array.isArray(repo.topics)
      ? repo.topics.map((t) => String(t).toLowerCase().trim())
      : [];

    // 1. Explicit GitHub topic wins immediately for 100% deterministic control
    if (rawTopics.some((t) => EXPLICIT_TOPICS.mini.has(t))) {
      return { categoryKey: "mini-project", categoryLabel: "Mini Project" };
    }
    if (rawTopics.some((t) => EXPLICIT_TOPICS.learning.has(t))) {
      return { categoryKey: "learning", categoryLabel: "Learning" };
    }
    if (rawTopics.some((t) => EXPLICIT_TOPICS.ml.has(t))) {
      return { categoryKey: "machine-learning", categoryLabel: "Machine Learning" };
    }
    if (rawTopics.some((t) => EXPLICIT_TOPICS.vibe.has(t))) {
      return { categoryKey: "vibe-coding", categoryLabel: "Vibe Coding" };
    }

    // 2. Weighted multi-signal scoring across topics, name, description, and language
    const topicsText = rawTopics.join(" ");
    const nameText = repo.name || "";
    const descText = repo.description || "";
    const lang = (repo.language || "").toLowerCase();

    const miniScore =
      scorePatterns(topicsText, MINI_PATTERNS, 2.2) +
      scorePatterns(nameText, MINI_PATTERNS, 1.9) +
      scorePatterns(descText, MINI_PATTERNS, 1.0);

    const learningScore =
      scorePatterns(topicsText, LEARNING_PATTERNS, 2.2) +
      scorePatterns(nameText, LEARNING_PATTERNS, 2.0) +
      scorePatterns(descText, LEARNING_PATTERNS, 1.0);

    let mlScore =
      scorePatterns(topicsText, ML_PATTERNS, 2.0) +
      scorePatterns(nameText, ML_PATTERNS, 1.8) +
      scorePatterns(descText, ML_PATTERNS, 1.0);

    const vibeScore =
      scorePatterns(topicsText, VIBE_PATTERNS, 2.0) +
      scorePatterns(nameText, VIBE_PATTERNS, 1.8) +
      scorePatterns(descText, VIBE_PATTERNS, 1.0);

    if (lang === "jupyter notebook") {
      mlScore += 4;
    }

    const ranked = [
      { key: "mini-project", label: "Mini Project", score: miniScore },
      { key: "learning", label: "Learning", score: learningScore },
      { key: "machine-learning", label: "Machine Learning", score: mlScore },
      { key: "vibe-coding", label: "Vibe Coding", score: vibeScore }
    ].sort((a, b) => b.score - a.score);

    if (ranked[0].score <= 0) {
      return { categoryKey: null, categoryLabel: null };
    }

    return { categoryKey: ranked[0].key, categoryLabel: ranked[0].label };
  }

  function formatRepoDate(isoString) {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) {
      return { date: "Recent", datetime: "" };
    }
    return {
      date: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
      datetime: d.toISOString().slice(0, 7)
    };
  }

  function formatBytes(bytes) {
    if (typeof bytes !== "number" || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  function mapRepoToProject(repo) {
    const key = (repo.name || "").toLowerCase();
    const override = CURATED_OVERRIDES[key] || null;
    const classified = override
      ? { categoryKey: override.categoryKey, categoryLabel: override.categoryLabel }
      : classifyRepo(repo);

    const { date, datetime } = formatRepoDate(repo.pushed_at || repo.updated_at || repo.created_at);
    const repoUrl = repo.html_url || `https://github.com/${GITHUB_USERNAME}/${repo.name}`;
    const liveUrl = repo.homepage && /^https?:\/\//i.test(repo.homepage.trim())
      ? repo.homepage.trim()
      : null;

    const description =
      (override && override.description) ||
      (repo.description && repo.description.trim()) ||
      "Public GitHub repository. Open to browse repository folders and documentation.";

    const technologies = [];
    if (override && override.modal && Array.isArray(override.modal.technologies)) {
      technologies.push(...override.modal.technologies);
    } else {
      if (repo.language) technologies.push(repo.language);
      if (Array.isArray(repo.topics)) {
        repo.topics.forEach((topic) => {
          if (topic && !technologies.some((t) => t.toLowerCase() === topic.toLowerCase())) {
            technologies.push(topic);
          }
        });
      }
      if (technologies.length === 0) {
        technologies.push("See GitHub repository");
      }
    }

    const modalStatus =
      (override && override.modal && override.modal.status) ||
      [classified.categoryLabel, repo.language || "Repository"].filter(Boolean).join(" · ");

    const modal = override && override.modal
      ? {
          ...override.modal,
          liveUrl,
          repoUrl,
          repoPlaceholder: null
        }
      : {
          status: modalStatus,
          overview: description,
          problem:
            "Refer to the repository README on GitHub for full problem context and project goals.",
          solution:
            classified.categoryLabel
              ? `Auto-classified as ${classified.categoryLabel} based on repository metadata, topics, and description.`
              : "Published as a public repository under @Ryan-Ademaputra on GitHub.",
          architecture: `Default branch: ${repo.default_branch || "main"} · Primary language: ${repo.language || "Not specified"} · Last updated: ${date}.`,
          technologies,
          liveUrl,
          repoUrl,
          repoPlaceholder: null
        };

    return {
      id: key,
      repoName: repo.name,
      title: repo.name,
      pinned: false,
      categoryKey: classified.categoryKey,
      categoryLabel: classified.categoryLabel,
      date,
      datetime,
      description,
      cardLinkLabel: "GitHub",
      cardLinkUrl: repoUrl,
      modal
    };
  }

  function parseGitHubRepos(repos) {
    if (!Array.isArray(repos)) return [];

    return repos
      .filter((repo) => {
        if (!repo || !repo.name) return false;
        if (repo.fork || repo.archived || repo.private) return false;
        if (EXCLUDED_REPOS.has(repo.name.toLowerCase())) return false;
        return true;
      })
      .map(mapRepoToProject);
  }

  function readCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.projects)) return null;
      if (Date.now() - parsed.timestamp > CACHE_TTL_MS) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeCache(projects, statusLabel) {
    try {
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          timestamp: Date.now(),
          statusLabel,
          projects
        })
      );
    } catch (_) {
      // Ignore storage errors
    }
  }

  let projectsData = FALLBACK_PROJECTS.slice();
  let activeFilter = "all";

  const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setStatus(text) {
    const el = document.getElementById("projects-status");
    if (el && text) {
      el.textContent = text;
    }
  }

  function renderProjectsFeed(animate) {
    const feed = document.getElementById("projects-feed");
    if (!feed) return;

    const visibleProjects = activeFilter === "all"
      ? projectsData
      : projectsData.filter((project) => project.categoryKey === activeFilter);

    if (visibleProjects.length === 0) {
      const empty = document.createElement("p");
      empty.className = "feed-empty anim-item";
      const labelMap = {
        "vibe-coding": "Vibe Coding",
        "machine-learning": "Machine Learning",
        "mini-project": "Mini Project",
        learning: "Learning"
      };
      const label = labelMap[activeFilter] || activeFilter;
      empty.textContent =
        activeFilter === "all"
          ? "No public repositories found."
          : `No ${label} projects published yet.`;
      if (animate && !prefersReducedMotion()) {
        feed.classList.add("is-filtering-from");
      }
      feed.replaceChildren(empty);
      if (animate && !prefersReducedMotion()) {
        void feed.offsetHeight;
        requestAnimationFrame(() => feed.classList.remove("is-filtering-from"));
      }
      return;
    }

    const fragment = document.createDocumentFragment();

    visibleProjects.forEach((project) => {
      const article = document.createElement("article");
      article.className = "project-post anim-item";
      article.tabIndex = 0;
      article.setAttribute("role", "button");
      article.setAttribute("aria-haspopup", "dialog");
      article.setAttribute("aria-label", `Open repository ${project.title}`);
      article.dataset.projectId = project.id;
      if (project.categoryKey) {
        article.dataset.category = project.categoryKey;
      }

      if (project.pinned) {
        const pinned = document.createElement("div");
        pinned.className = "post-pinned";
        pinned.innerHTML = `${PIN_SVG}<span>Pinned</span>`;
        article.appendChild(pinned);
      }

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
      if (project.datetime) {
        time.setAttribute("datetime", project.datetime);
      }
      time.textContent = project.date;

      meta.append(author, handle, sep, time);
      article.appendChild(meta);

      const title = document.createElement("h3");
      title.className = "post-title";
      title.textContent = project.title;
      article.appendChild(title);

      const desc = document.createElement("p");
      desc.className = "post-body";
      desc.textContent = project.description;
      article.appendChild(desc);

      const footer = document.createElement("footer");
      footer.className = "post-footer";

      if (project.categoryLabel) {
        const category = document.createElement("span");
        category.className = "post-category";
        category.innerHTML = `<span class="post-category-slash" aria-hidden="true">//</span><span>${project.categoryLabel}</span>`;
        footer.appendChild(category);
      }

      if (project.cardLinkUrl) {
        const link = document.createElement("a");
        link.className = "post-github-link";
        link.href = project.cardLinkUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.innerHTML = `<span>${project.cardLinkLabel}</span>${ARROW_SVG}`;
        link.addEventListener("click", (event) => {
          event.stopPropagation();
        });
        link.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.stopPropagation();
          }
        });
        footer.appendChild(link);
      } else if (project.isPrivate) {
        const privLabel = document.createElement("span");
        privLabel.className = "post-github-placeholder";
        privLabel.textContent = "Private";
        footer.appendChild(privLabel);
      } else {
        const placeholder = document.createElement("span");
        placeholder.className = "post-github-placeholder";
        placeholder.textContent = "GitHub (placeholder)";
        footer.appendChild(placeholder);
      }

      article.appendChild(footer);

      article.addEventListener("click", () => openProjectModal(project, article));
      article.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openProjectModal(project, article);
        }
      });

      fragment.appendChild(article);
    });

    const panel = document.getElementById("panel-projects");
    const shouldGlide = animate && panel && !panel.hidden && !prefersReducedMotion();

    if (shouldGlide) {
      feed.classList.add("is-filtering-from");
    }

    feed.replaceChildren(fragment);

    if (panel && !panel.hidden && window.NayrScrollReveal) {
      window.NayrScrollReveal.observe(feed, { belowFoldOnly: shouldGlide });
    }

    if (shouldGlide) {
      void feed.offsetHeight;
      requestAnimationFrame(() => feed.classList.remove("is-filtering-from"));
    }
  }

  async function loadGitHubProjects(forceRefresh) {
    const refreshBtn = document.getElementById("projects-refresh");
    if (refreshBtn) {
      refreshBtn.disabled = true;
    }

    if (!forceRefresh) {
      const cached = readCache();
      if (cached && cached.projects.length > 0) {
        projectsData = cached.projects;
        setStatus(cached.statusLabel);
        renderProjectsFeed(true);
        if (refreshBtn) refreshBtn.disabled = false;
        return;
      }
    }

    setStatus("Syncing GitHub…");

    try {
      const response = await fetch(REPOS_API_URL, {
        headers: { Accept: "application/vnd.github+json" }
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const repos = await response.json();
      const parsedPublic = parseGitHubRepos(repos);

      if (parsedPublic.length > 0) {
        projectsData = mergeWithFeaturedPrivate(parsedPublic);
        const total = projectsData.length;
        const label = `${total} project${total === 1 ? "" : "s"}`;
        writeCache(projectsData, label);
        setStatus(label);
        renderProjectsFeed(true);
      } else {
        projectsData = FALLBACK_PROJECTS.slice();
        setStatus(`${projectsData.length} projects`);
        renderProjectsFeed(true);
      }
    } catch (_) {
      projectsData = FALLBACK_PROJECTS.slice();
      setStatus(`${projectsData.length} projects`);
      renderProjectsFeed(true);
    } finally {
      if (refreshBtn) {
        refreshBtn.disabled = false;
      }
    }
  }

  function initCategoryFilters() {
    const buttons = Array.from(document.querySelectorAll(".category-filter[data-filter]"));
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextFilter = btn.dataset.filter || "all";
        if (nextFilter === activeFilter) return;

        activeFilter = nextFilter;
        buttons.forEach((item) => {
          const isActive = item.dataset.filter === activeFilter;
          item.classList.toggle("is-active", isActive);
          item.setAttribute("aria-pressed", String(isActive));
        });

        renderProjectsFeed(true);
      });
    });

    const refreshBtn = document.getElementById("projects-refresh");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => {
        contentsCache.clear();
        readmeCache.clear();
        loadGitHubProjects(true);
      });
    }
  }

  /* ========================================================================
     GitHub-Style Repository Contents Explorer (inside Modal)
     ======================================================================== */
  const contentsCache = new Map();
  let explorerRequestToken = 0;
  let currentExplorerPath = "";

  function renderExplorerBreadcrumbs(repoName, currentPath) {
    const nav = document.getElementById("explorer-breadcrumbs");
    if (!nav) return;

    const segments = currentPath ? currentPath.split("/").filter(Boolean) : [];
    const fragment = document.createDocumentFragment();

    const rootBtn = document.createElement("button");
    rootBtn.type = "button";
    rootBtn.className = "explorer-crumb" + (segments.length === 0 ? " is-current" : "");
    rootBtn.textContent = repoName;
    if (segments.length > 0) {
      rootBtn.addEventListener("click", () => loadRepoContents(repoName, ""));
    } else {
      rootBtn.disabled = true;
    }
    fragment.appendChild(rootBtn);

    segments.forEach((seg, idx) => {
      const sep = document.createElement("span");
      sep.className = "explorer-crumb-sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "/";
      fragment.appendChild(sep);

      const isLast = idx === segments.length - 1;
      const crumbPath = segments.slice(0, idx + 1).join("/");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "explorer-crumb" + (isLast ? " is-current" : "");
      btn.textContent = seg;
      if (!isLast) {
        btn.addEventListener("click", () => loadRepoContents(repoName, crumbPath));
      } else {
        btn.disabled = true;
      }
      fragment.appendChild(btn);
    });

    nav.replaceChildren(fragment);
  }

  function shouldHideExplorerEntry(repoName, entry) {
    const name = (entry && entry.name ? entry.name : "").toLowerCase();
    if (!name) return true;
    // Always hide internal dotfiles / build caches from the portfolio file viewer
    if (name.startsWith(".") || name === "__pycache__" || name === "node_modules") {
      return true;
    }
    // Hide internal automation helper folder in Learning repo
    if ((repoName || "").toLowerCase() === "learning" && name === "scripts") {
      return true;
    }
    return false;
  }

  function renderExplorerEntries(repoName, currentPath, entries) {
    const listEl = document.getElementById("explorer-list");
    if (!listEl) return;

    const visibleEntries = entries.filter((entry) => !shouldHideExplorerEntry(repoName, entry));

    const sorted = visibleEntries.slice().sort((a, b) => {
      if (a.type === "dir" && b.type !== "dir") return -1;
      if (a.type !== "dir" && b.type === "dir") return 1;
      return (a.name || "").localeCompare(b.name || "", undefined, { numeric: true });
    });

    const fragment = document.createDocumentFragment();

    if (currentPath) {
      const parentPath = currentPath.split("/").slice(0, -1).join("/");
      const upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "explorer-row explorer-row--up";
      upBtn.innerHTML =
        `<span class="explorer-row-main">${UP_SVG}<span class="explorer-row-name">..</span></span>` +
        `<span class="explorer-row-meta">Back</span>`;
      upBtn.addEventListener("click", () => loadRepoContents(repoName, parentPath));
      fragment.appendChild(upBtn);
    }

    if (sorted.length === 0) {
      const empty = document.createElement("div");
      empty.className = "explorer-state";
      empty.textContent = "This directory is empty.";
      fragment.appendChild(empty);
      listEl.replaceChildren(fragment);
      return;
    }

    sorted.forEach((entry) => {
      if (entry.type === "dir") {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "explorer-row explorer-row--dir";
        btn.dataset.entryPath = entry.path;
        btn.innerHTML =
          `<span class="explorer-row-main">${FOLDER_SVG}<span class="explorer-row-name"></span></span>` +
          `<span class="explorer-row-meta">${CHEVRON_SVG}</span>`;
        btn.querySelector(".explorer-row-name").textContent = `${entry.name}/`;
        btn.addEventListener("click", () => loadRepoContents(repoName, entry.path));
        fragment.appendChild(btn);
      } else if (/^readme\.md$/i.test(entry.name || "")) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "explorer-row explorer-row--file explorer-row--readme";
        const sizeLabel = formatBytes(entry.size);
        btn.innerHTML =
          `<span class="explorer-row-main">${FILE_SVG}<span class="explorer-row-name"></span></span>` +
          `<span class="explorer-row-meta">${sizeLabel ? `<span>${sizeLabel}</span>` : ""}<span>Read</span>${CHEVRON_SVG}</span>`;
        btn.querySelector(".explorer-row-name").textContent = entry.name;
        btn.addEventListener("click", () => {
          setModalTab("readme", { readmePath: currentPath });
        });
        fragment.appendChild(btn);
      } else {
        const link = document.createElement("a");
        link.className = "explorer-row explorer-row--file";
        link.href = entry.html_url || `https://github.com/${GITHUB_USERNAME}/${repoName}/blob/main/${entry.path}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        const sizeLabel = formatBytes(entry.size);
        link.innerHTML =
          `<span class="explorer-row-main">${FILE_SVG}<span class="explorer-row-name"></span></span>` +
          `<span class="explorer-row-meta">${sizeLabel ? `<span>${sizeLabel}</span>` : ""}${ARROW_SVG}</span>`;
        link.querySelector(".explorer-row-name").textContent = entry.name;
        fragment.appendChild(link);
      }
    });

    listEl.replaceChildren(fragment);
  }

  async function loadRepoContents(repoName, path) {
    const section = document.getElementById("modal-explorer-section");
    const listEl = document.getElementById("explorer-list");
    if (!section || !listEl || !repoName) {
      if (section) section.hidden = true;
      return;
    }

    section.hidden = false;
    const cleanPath = path || "";
    currentExplorerPath = cleanPath;
    renderExplorerBreadcrumbs(repoName, cleanPath);

    const cacheKey = `${repoName}:${cleanPath}`;
    if (contentsCache.has(cacheKey)) {
      renderExplorerEntries(repoName, cleanPath, contentsCache.get(cacheKey));
      return;
    }

    explorerRequestToken += 1;
    const myToken = explorerRequestToken;

    listEl.innerHTML = '<div class="explorer-state">Loading repository contents…</div>';

    const encodedPath = cleanPath
      ? "/" + cleanPath.split("/").map(encodeURIComponent).join("/")
      : "";
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${encodeURIComponent(repoName)}/contents${encodedPath}`;

    try {
      const response = await fetch(url, {
        headers: { Accept: "application/vnd.github+json" }
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (myToken !== explorerRequestToken) return;

      const entries = Array.isArray(data) ? data : [data];
      contentsCache.set(cacheKey, entries);
      renderExplorerEntries(repoName, cleanPath, entries);
    } catch (_) {
      if (myToken !== explorerRequestToken) return;
      listEl.innerHTML =
        '<div class="explorer-state">Unable to load folder contents offline or while rate-limited. Use the GitHub Repository link below to browse files directly.</div>';
    }
  }

  /* ========================================================================
     GitHub README Fetcher + Safe Monochrome Markdown Renderer
     ======================================================================== */
  const readmeCache = new Map();
  let readmeRequestToken = 0;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInlineMarkdown(raw) {
    let text = escapeHtml(raw);
    // Inline code
    text = text.replace(/`([^`]+)`/g, "<code>$1</code>");
    // Links (http/https only)
    text = text.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    // Bold
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Italic
    text = text.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
    return text;
  }

  function parseTableRow(line) {
    const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    return trimmed.split("|").map((cell) => cell.trim());
  }

  function isTableDivider(line) {
    const cells = parseTableRow(line);
    return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
  }

  function renderMarkdownSafe(md) {
    const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    const html = [];
    let inCode = false;
    let codeLines = [];
    let listType = null;

    const closeList = () => {
      if (listType) {
        html.push(`</${listType}>`);
        listType = null;
      }
    };

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];

      if (line.trim().startsWith("```")) {
        closeList();
        if (!inCode) {
          inCode = true;
          codeLines = [];
        } else {
          inCode = false;
          html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        }
        continue;
      }

      if (inCode) {
        codeLines.push(line);
        continue;
      }

      const trimmed = line.trim();
      if (!trimmed || /^<!--.*-->$/.test(trimmed)) {
        closeList();
        continue;
      }

      // Markdown table detection
      if (
        trimmed.includes("|") &&
        i + 1 < lines.length &&
        lines[i + 1].trim().includes("|") &&
        isTableDivider(lines[i + 1])
      ) {
        closeList();
        const headers = parseTableRow(trimmed);
        i += 2;
        const bodyRows = [];
        while (i < lines.length && lines[i].trim().includes("|")) {
          bodyRows.push(parseTableRow(lines[i]));
          i += 1;
        }
        i -= 1;

        const thead =
          "<thead><tr>" +
          headers.map((h) => `<th>${formatInlineMarkdown(h)}</th>`).join("") +
          "</tr></thead>";
        const tbody =
          "<tbody>" +
          bodyRows
            .map(
              (row) =>
                "<tr>" +
                headers
                  .map((_, idx) => `<td>${formatInlineMarkdown(row[idx] || "")}</td>`)
                  .join("") +
                "</tr>"
            )
            .join("") +
          "</tbody>";

        html.push(`<div class="readme-table-wrap"><table>${thead}${tbody}</table></div>`);
        continue;
      }

      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        closeList();
        html.push("<hr>");
        continue;
      }

      const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (hMatch) {
        closeList();
        const level = hMatch[1].length;
        html.push(`<h${level}>${formatInlineMarkdown(hMatch[2])}</h${level}>`);
        continue;
      }

      if (trimmed.startsWith("> ")) {
        closeList();
        html.push(`<blockquote>${formatInlineMarkdown(trimmed.slice(2))}</blockquote>`);
        continue;
      }

      const ulMatch = trimmed.match(/^[-*+]\s+(.+)$/);
      if (ulMatch) {
        if (listType !== "ul") {
          closeList();
          listType = "ul";
          html.push("<ul>");
        }
        html.push(`<li>${formatInlineMarkdown(ulMatch[1])}</li>`);
        continue;
      }

      const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
      if (olMatch) {
        if (listType !== "ol") {
          closeList();
          listType = "ol";
          html.push("<ol>");
        }
        html.push(`<li>${formatInlineMarkdown(olMatch[1])}</li>`);
        continue;
      }

      closeList();
      html.push(`<p>${formatInlineMarkdown(trimmed)}</p>`);
    }

    closeList();
    if (inCode && codeLines.length > 0) {
      html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    }

    return html.join("\n") || '<div class="explorer-state">README.md is empty.</div>';
  }

  function decodeBase64Utf8(b64) {
    const clean = String(b64 || "").replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8").decode(bytes);
  }

  async function fetchReadmeAtPath(repoName, dirPath) {
    const encodedPath = dirPath
      ? "/" + dirPath.split("/").map(encodeURIComponent).join("/")
      : "";
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${encodeURIComponent(repoName)}/readme${encodedPath}`;
    const response = await fetch(url, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    const rawMd = data && data.content ? decodeBase64Utf8(data.content) : "";
    return {
      path: (data && data.path) || (dirPath ? `${dirPath}/README.md` : "README.md"),
      html: renderMarkdownSafe(rawMd)
    };
  }

  function renderReadmeView(container, repoName, result, isSubPath) {
    const pathBar = document.createElement("div");
    pathBar.className = "readme-path-bar";

    const pathLabel = document.createElement("span");
    pathLabel.textContent = `${repoName}/${result.path}`;
    pathBar.appendChild(pathLabel);

    if (isSubPath) {
      const rootBtn = document.createElement("button");
      rootBtn.type = "button";
      rootBtn.className = "readme-path-reset";
      rootBtn.textContent = "Root README";
      rootBtn.addEventListener("click", () => loadRepoReadme(repoName, ""));
      pathBar.appendChild(rootBtn);
    }

    const contentWrap = document.createElement("div");
    contentWrap.className = "readme-body";
    contentWrap.innerHTML = result.html;

    container.replaceChildren(pathBar, contentWrap);
  }

  async function loadRepoReadme(repoName, targetDirPath) {
    const container = document.getElementById("modal-readme-content");
    if (!container || !repoName) return;

    const dirPath = typeof targetDirPath === "string" ? targetDirPath : currentExplorerPath || "";
    const cacheKey = `${repoName}:${dirPath}`;

    if (readmeCache.has(cacheKey)) {
      const cached = readmeCache.get(cacheKey);
      renderReadmeView(container, repoName, cached, cached.path.includes("/"));
      return;
    }

    readmeRequestToken += 1;
    const myToken = readmeRequestToken;
    container.innerHTML = '<div class="explorer-state">Loading README.md from GitHub…</div>';

    try {
      const result = await fetchReadmeAtPath(repoName, dirPath);
      if (myToken !== readmeRequestToken) return;
      readmeCache.set(cacheKey, result);
      renderReadmeView(container, repoName, result, result.path.includes("/"));
      return;
    } catch (_) {
      // Smart fallback: if a subfolder has no README, try root; if root has no README, check first subfolder
      try {
        if (dirPath) {
          const rootRes = await fetchReadmeAtPath(repoName, "");
          if (myToken !== readmeRequestToken) return;
          readmeCache.set(cacheKey, rootRes);
          renderReadmeView(container, repoName, rootRes, false);
          return;
        }

        const contentsUrl = `https://api.github.com/repos/${GITHUB_USERNAME}/${encodeURIComponent(repoName)}/contents`;
        const res = await fetch(contentsUrl, {
          headers: { Accept: "application/vnd.github+json" }
        });
        if (res.ok) {
          const items = await res.json();
          const firstDir = Array.isArray(items) && items.find((item) => item.type === "dir");
          if (firstDir) {
            const subRes = await fetchReadmeAtPath(repoName, firstDir.path);
            if (myToken !== readmeRequestToken) return;
            readmeCache.set(cacheKey, subRes);
            renderReadmeView(container, repoName, subRes, true);
            return;
          }
        }
      } catch (_) {
        // Fall through to clean state message
      }

      if (myToken !== readmeRequestToken) return;
      container.innerHTML =
        '<div class="explorer-state">No README.md found or GitHub API is offline/rate-limited. Open the GitHub Repository link below to view directly.</div>';
    }
  }

  /* ========================================================================
     Modal Sub-Tab Controller (Overview | README | Files)
     ======================================================================== */
  const MODAL_TAB_ORDER = ["overview", "readme", "files"];
  let activeModalTab = "overview";
  let currentModalRepoName = null;

  function setModalTab(tabName, options) {
    if (!MODAL_TAB_ORDER.includes(tabName)) return;
    const opts = options || {};
    activeModalTab = tabName;

    const buttons = Array.from(document.querySelectorAll(".modal-tab-btn[data-modal-tab]"));
    const panels = Array.from(document.querySelectorAll(".modal-panel[data-modal-panel]"));
    const indicator = document.querySelector(".modal-tabs-indicator");

    buttons.forEach((btn) => {
      const isSelected = btn.dataset.modalTab === tabName;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
    });

    panels.forEach((panel) => {
      const isTarget = panel.dataset.modalPanel === tabName;
      panel.classList.remove("is-entering-from");
      if (!isTarget) {
        panel.hidden = true;
      } else {
        if (!prefersReducedMotion()) {
          panel.classList.add("is-entering-from");
        }
        panel.hidden = false;
        if (!prefersReducedMotion()) {
          void panel.offsetHeight;
          requestAnimationFrame(() => panel.classList.remove("is-entering-from"));
        }
      }
    });

    if (indicator) {
      const idx = MODAL_TAB_ORDER.indexOf(tabName);
      indicator.style.transform = `translateX(${idx * 100}%)`;
    }

    if (currentModalRepoName) {
      if (tabName === "readme") {
        const targetPath = typeof opts.readmePath === "string" ? opts.readmePath : currentExplorerPath;
        loadRepoReadme(currentModalRepoName, targetPath);
      } else if (tabName === "files") {
        loadRepoContents(currentModalRepoName, currentExplorerPath);
      }
    }
  }

  function initModalTabs() {
    const buttons = Array.from(document.querySelectorAll(".modal-tab-btn[data-modal-tab]"));
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        setModalTab(btn.dataset.modalTab);
      });

      btn.addEventListener("keydown", (event) => {
        const idx = MODAL_TAB_ORDER.indexOf(btn.dataset.modalTab);
        let nextIdx = -1;
        if (event.key === "ArrowRight") nextIdx = (idx + 1) % MODAL_TAB_ORDER.length;
        else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + MODAL_TAB_ORDER.length) % MODAL_TAB_ORDER.length;

        if (nextIdx !== -1) {
          event.preventDefault();
          const targetTab = MODAL_TAB_ORDER[nextIdx];
          const targetBtn = buttons.find((b) => b.dataset.modalTab === targetTab);
          if (targetBtn) {
            targetBtn.focus();
            setModalTab(targetTab);
          }
        }
      });
    });
  }

  /* Modal Controller */
  let modalBackdrop = null;
  let modalDialog = null;
  let modalCloseBtn = null;
  let lastFocusedElement = null;
  let closeTimer = null;

  function getFocusableElements(container) {
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    );
  }

  function openProjectModal(project, triggerEl) {
    if (!modalBackdrop || !modalDialog) return;

    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }

    lastFocusedElement = triggerEl || document.activeElement;

    document.getElementById("modal-status").textContent = project.modal.status;
    document.getElementById("modal-title").textContent = project.title;
    document.getElementById("modal-overview").textContent = project.modal.overview;
    document.getElementById("modal-problem").textContent = project.modal.problem;
    document.getElementById("modal-solution").textContent = project.modal.solution;
    document.getElementById("modal-architecture").textContent = project.modal.architecture;

    const techList = document.getElementById("modal-tech");
    techList.replaceChildren(
      ...project.modal.technologies.map((tech) => {
        const li = document.createElement("li");
        li.textContent = tech;
        return li;
      })
    );

    const footer = document.getElementById("modal-footer");
    footer.replaceChildren();

    if (project.modal.liveUrl) {
      const liveLink = document.createElement("a");
      liveLink.className = "modal-link";
      liveLink.href = project.modal.liveUrl;
      liveLink.target = "_blank";
      liveLink.rel = "noopener noreferrer";
      liveLink.innerHTML = `<span>Live URL</span>${ARROW_SVG}`;
      footer.appendChild(liveLink);
    }

    if (project.modal.repoUrl) {
      const repoLink = document.createElement("a");
      repoLink.className = "modal-link";
      repoLink.href = project.modal.repoUrl;
      repoLink.target = "_blank";
      repoLink.rel = "noopener noreferrer";
      repoLink.innerHTML = `<span>GitHub Repository</span>${ARROW_SVG}`;
      footer.appendChild(repoLink);
    } else if (project.modal.repoPlaceholder) {
      const note = document.createElement("span");
      note.className = "modal-link-placeholder";
      note.textContent = project.modal.repoPlaceholder;
      footer.appendChild(note);
    }

    const modalTabsEl = modalDialog.querySelector(".modal-tabs");
    if (project.isPrivate) {
      currentModalRepoName = null;
      if (modalTabsEl) modalTabsEl.hidden = true;
      setModalTab("overview");
    } else {
      currentModalRepoName = project.repoName || project.title;
      currentExplorerPath = project.defaultExplorerPath || "";
      if (modalTabsEl) modalTabsEl.hidden = false;
      const defaultModalTab =
        project.categoryKey === "learning" && !project.defaultExplorerPath ? "files" : "overview";
      setModalTab(defaultModalTab);
    }

    modalBackdrop.hidden = false;
    document.body.classList.add("modal-open");

    void modalBackdrop.offsetWidth;
    modalBackdrop.classList.add("is-open");

    modalCloseBtn.focus();
  }

  function closeProjectModal() {
    if (!modalBackdrop || modalBackdrop.hidden) return;

    modalBackdrop.classList.remove("is-open");
    document.body.classList.remove("modal-open");

    const finishClose = () => {
      modalBackdrop.hidden = true;
      closeTimer = null;
      if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
        lastFocusedElement.focus();
      }
    };

    if (prefersReducedMotion()) {
      finishClose();
    } else {
      closeTimer = setTimeout(finishClose, 240);
    }
  }

  function handleModalKeydown(event) {
    if (!modalBackdrop || modalBackdrop.hidden) return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeProjectModal();
      return;
    }

    if (event.key === "Tab") {
      const focusable = getFocusableElements(modalDialog);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function initProjects() {
    modalBackdrop = document.getElementById("project-modal");
    modalDialog = modalBackdrop ? modalBackdrop.querySelector(".modal-dialog") : null;
    modalCloseBtn = document.getElementById("modal-close");

    renderProjectsFeed(false);
    initCategoryFilters();
    initModalTabs();
    loadGitHubProjects(false);

    if (modalCloseBtn) {
      modalCloseBtn.addEventListener("click", closeProjectModal);
    }

    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", (event) => {
        if (event.target === modalBackdrop) {
          closeProjectModal();
        }
      });
    }

    document.addEventListener("keydown", handleModalKeydown);
  }

  window.NayrProjects = {
    init: initProjects,
    refresh: () => {
      contentsCache.clear();
      readmeCache.clear();
      return loadGitHubProjects(true);
    },
    classifyRepo,
    closeModal: closeProjectModal
  };
})();
