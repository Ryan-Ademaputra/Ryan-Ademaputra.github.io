# Nayr-dev

Minimalist, dark-mode, monochrome personal developer portfolio for **Ryan Ademaputra (`@nayr`)**, inspired by the X (Twitter) desktop three-column layout. Built purely with HTML5, CSS3, and Vanilla JavaScript for fast loading and direct deployment on GitHub Pages.

## Features

- **Strict Monochrome Visual System**: Matte `#09090B` background, crisp `1px` `#222225` borders, `#F4F4F5` primary text, `#71717A` secondary text, `#FFFFFF` accents — no gradients, glow effects, or framework bloat.
- **Responsive Layout**:
  - **Desktop (`>= 1024px`)**: Sticky three-column layout (Left Navigation, Center Profile & Feed, Right Tech Stack & Links).
  - **Tablet (`768px – 1023px`)**: Two-column layout with the Tech Stack & Links repositioned cleanly below the main feed.
  - **Mobile (`< 768px`)**: Single-column layout with compact profile header and fixed bottom navigation bar.
- **Interactive Feed & Tabs**: Evenly distributed `Projects`, `Updates`, and `About` tabs with a GPU-accelerated sliding white underline and staggered enter/exit motion (`opacity` and `transform` only).
- **Accessible Project Detail Modal**: Clickable and keyboard-accessible project posts opening a clean monochrome modal with focus trapping, backdrop click close, `Escape` key support, and scroll lock.
- **Reduced Motion Support**: Honors `@media (prefers-reduced-motion: reduce)` across CSS and JavaScript.

## Project Structure

```text
Nayr-dev/
├── index.html
├── assets/
│   ├── icons/
│   │   └── favicon.svg
│   └── images/
│       ├── banner-grid.svg
│       └── profile-banner.jpg
├── css/
│   └── style.css
├── js/
│   ├── main.js
│   ├── tabs.js
│   ├── projects.js
│   └── updates.js
└── README.md
```

## Local Development & Preview

No build step or package installation is required.

### Option 1: Python Built-in HTTP Server

```bash
cd /home/ryan/Projects/Nayr-dev
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

### Option 2: Direct File Open

You can also open `index.html` directly in a browser (all paths are relative and scripts do not require an ES module server).

## Contact & Theme Controls

- **Direct contact** in `index.html`: GitHub (`@Ryan-Ademaputra`), Email (`ademaputraryan@gmail.com`), Instagram (`@ademaputraryan`), and LinkedIn (`linkedin.com/in/username` — replace with your actual LinkedIn profile URL before deploying), plus site ownership credit below.
- **Dark / Light Mode toggle** in the top header bar switches between `#09090B` dark monochrome and `#FFFFFF` light monochrome, persisted in `localStorage`.

## Automatic GitHub Sync (Projects & Updates)

- **Projects tab (`js/projects.js`)**: Automatically fetches published public repositories from `https://api.github.com/users/Ryan-Ademaputra/repos` (excluding forks, archived repos, `Nayr-dev`, and `Ryan-Ademaputra.github.io`) and automatically classifies each repository into **`AI`**, **`ML`**, **`Learning`**, or **`Mini`**.
  - **Explicit GitHub Topics (100% deterministic):** add topic `ai`, `ml` / `machine-learning`, `learning`, or `mini` / `mini-project` on any GitHub repository to force its exact category.
  - **Smart Fallback Scoring:** automatically scores repository name, description, topics, and primary language (`Jupyter Notebook` → `ML`, LLM/agent/bot → `AI`, calculator/tracker/cleaner/cli → `Mini`, roadmap/study/learning → `Learning`).
  - Includes an interactive GitHub-style **Repository Contents** folder browser & smart contextual **README** viewer inside the project modal.
- **Updates tab (`js/updates.js`)**: Automatically syncs public activity from `https://api.github.com/users/Ryan-Ademaputra/events/public` (falling back to recently pushed public repositories if no recent events exist, and to local baseline updates when offline or rate-limited). Results are cached in `sessionStorage` for 10 minutes and can be refreshed manually via the **Refresh** button.

## GitHub Pages Deployment

Deployed to **`https://ryan-ademaputra.github.io`** from repository **`Ryan-Ademaputra/Ryan-Ademaputra.github.io`** (`main` branch, root `/`).

## Browser & Accessibility Notes

- Uses relative asset paths (`./css/style.css`, `./js/...`, `./assets/...`) so it works identically at root `/` and under the `/Nayr-dev/` GitHub Pages subpath.
- Zero external font or CDN dependencies for fast First Contentful Paint and offline reliability.
