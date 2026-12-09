/* ============================================================
   JONATHAN — v3.5 INTERACTIVE DIGITAL DIARY BOOK
   v3.5 Fixes:
   - Reads legacy prayer/notes fields alongside canonical prayerNote/freeWriting/time (#21)
   - Guards window keydown & resize listeners so they only fire when Diary Book is mounted (#51)
   - Updates search match counter live while typing (#52)
   - Preserves unsaved Write form draft when tapping Delete confirmation (#53)
   - Exposes openDate(dateStr) for Smart Brain voice navigation
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const PREFS_KEY = 'jonathan_diary_prefs_v2';
  const BOOKMARKS_KEY = 'jonathan_diary_bookmarks_v2';

  const DAILY_VERSES = [
    '“The steadfast love of the Lord never ceases; His mercies never come to an end.” — Lam. 3:22',
    '“Your word is a lamp to my feet and a light to my path.” — Psalm 119:105',
    '“Be still, and know that I am God.” — Psalm 46:10',
    '“The Lord is my shepherd; I shall not want.” — Psalm 23:1',
    '“Trust in the Lord with all your heart.” — Proverbs 3:5',
    '“Give thanks in all circumstances.” — 1 Thessalonians 5:18',
    '“Cast all your anxiety on Him because He cares for you.” — 1 Peter 5:7',
    '“The joy of the Lord is your strength.” — Nehemiah 8:10',
    '“I can do all things through Him who strengthens me.” — Philippians 4:13',
    '“My grace is sufficient for you, for my power is made perfect in weakness.” — 2 Cor. 12:9',
    '“Draw near to God, and He will draw near to you.” — James 4:8',
    '“For where your treasure is, there your heart will be also.” — Matthew 6:21',
    '“Let all that you do be done in love.” — 1 Corinthians 16:14',
    '“This is the day that the Lord has made; let us rejoice and be glad in it.” — Psalm 118:24'
  ];

  const DIARY_STYLES = `
    .diary-nav-pills {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 4px;
      margin-bottom: 12px;
      box-shadow: var(--shadow);
    }

    .diary-pill-btn {
      padding: 8px 4px;
      border-radius: 9px;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--text-muted);
      text-align: center;
      transition: background 0.15s ease, color 0.15s ease;
    }

    .diary-pill-btn.active {
      background: var(--primary);
      color: #ffffff;
    }

    /* Subtle Book Utility Bar */
    .diary-utility-bar {
      width: 100%;
      max-width: 860px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      margin: 0 auto 10px;
    }

    .diary-utility-group {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .diary-chip-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 11px;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 600;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
      transition: transform 0.12s ease, border-color 0.15s ease;
    }

    .diary-chip-btn:active {
      transform: scale(0.97);
    }

    .diary-chip-btn.is-active {
      border-color: #b45309;
      background: #fef3c7;
      color: #78350f;
    }

    /* Book Stage & Physical Hardcover Shell */
    .book-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
      width: 100%;
    }

    .book-shell {
      position: relative;
      width: 100%;
      max-width: 440px;
      padding: 10px 12px 12px 10px;
      border-radius: 10px 18px 18px 10px;
      background: linear-gradient(145deg, #3f2e24 0%, #2b1e17 55%, #1f1510 100%);
      box-shadow:
        0 20px 40px rgba(15, 23, 42, 0.28),
        0 4px 12px rgba(15, 23, 42, 0.16),
        inset 0 1px 1px rgba(255, 235, 200, 0.18);
      margin-bottom: 14px;
    }

    .book-shell.is-spread {
      max-width: 860px;
      padding: 12px 14px 14px 14px;
      border-radius: 16px;
    }

    .book-shell.is-cover-mode {
      max-width: 420px;
      padding: 0;
      background: transparent;
      box-shadow: none;
    }

    .book-stage {
      position: relative;
      width: 100%;
      height: 550px;
      perspective: 2200px;
      touch-action: pan-y;
      user-select: none;
      border-radius: 4px 12px 12px 4px;
    }

    .book-shell.is-spread .book-stage {
      height: 575px;
      border-radius: 10px;
    }

    /* Stacked Paper Edges */
    .book-base {
      position: absolute;
      inset: 0;
      z-index: 1;
      display: flex;
      border-radius: 4px 12px 12px 4px;
      background: #efe6d5;
      box-shadow:
        3px 0 0 #ece2cf,
        6px 0 0 #e2d5be,
        8px 0 0 #d6c7ad;
    }

    .book-shell.is-spread .book-base {
      border-radius: 10px;
      box-shadow:
        -3px 0 0 #ece2cf,
        -6px 0 0 #dfd2ba,
        3px 0 0 #ece2cf,
        6px 0 0 #dfd2ba,
        0 6px 18px rgba(0, 0, 0, 0.25);
    }

    .spread-slot {
      position: relative;
      width: 50%;
      height: 100%;
      overflow: hidden;
    }

    .spread-slot-left {
      border-radius: 10px 0 0 10px;
    }

    .spread-slot-right {
      border-radius: 0 10px 10px 0;
    }

    /* Central Spine Crease in Two-Page Spread */
    .book-spine-shadow {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 50%;
      width: 44px;
      transform: translateX(-50%);
      z-index: 5;
      pointer-events: none;
      background: linear-gradient(
        90deg,
        transparent 0%,
        rgba(38, 25, 16, 0.08) 32%,
        rgba(28, 18, 10, 0.22) 48%,
        rgba(255, 250, 240, 0.22) 50%,
        rgba(28, 18, 10, 0.2) 52%,
        rgba(38, 25, 16, 0.07) 68%,
        transparent 100%
      );
    }

    /* 3D Turning Page Leaf */
    .book-leaf {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: 100%;
      z-index: 15;
      transform-style: preserve-3d;
      will-change: transform;
      pointer-events: none;
    }

    .book-leaf.animating {
      transition: transform 0.56s cubic-bezier(0.26, 0.84, 0.32, 1);
    }

    .leaf-face {
      position: absolute;
      inset: 0;
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
      overflow: hidden;
      box-shadow: 0 10px 28px rgba(24, 16, 10, 0.24);
    }

    .leaf-back {
      transform: rotateY(180deg);
      background: linear-gradient(90deg, #ede3cf 0%, #faf4e6 50%, #f3ead7 100%);
    }

    .leaf-curl-shadow {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 4;
      background: linear-gradient(
        90deg,
        rgba(30, 20, 12, 0.24) 0%,
        rgba(255, 250, 240, 0.14) 24%,
        rgba(30, 20, 12, 0.04) 65%,
        rgba(30, 20, 12, 0.2) 100%
      );
      opacity: 0;
      transition: opacity 0.18s ease;
    }

    /* Realistic Book Cover */
    .diary-cover {
      height: 100%;
      width: 100%;
      border-radius: 8px 18px 18px 8px;
      background:
        repeating-linear-gradient(
          45deg,
          rgba(255, 255, 255, 0.018) 0px,
          rgba(255, 255, 255, 0.018) 2px,
          transparent 2px,
          transparent 6px
        ),
        linear-gradient(145deg, #2d3a4b 0%, #1d283a 52%, #131c2b 100%);
      color: #f8ecd1;
      padding: 26px 24px 26px 36px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      box-shadow:
        inset 18px 0 24px rgba(0, 0, 0, 0.42),
        inset -2px 0 4px rgba(255, 240, 200, 0.12),
        0 20px 38px rgba(15, 23, 42, 0.34);
    }

    .diary-cover::before {
      content: "";
      position: absolute;
      left: 20px;
      top: 0;
      bottom: 0;
      width: 2px;
      background: linear-gradient(180deg, rgba(217, 179, 108, 0.1), rgba(217, 179, 108, 0.45), rgba(217, 179, 108, 0.1));
    }

    .cover-frame {
      flex: 1;
      border: 1.5px solid rgba(217, 179, 108, 0.48);
      border-radius: 10px;
      padding: 28px 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 12px;
      position: relative;
      box-shadow: inset 0 0 0 4px rgba(217, 179, 108, 0.08);
    }

    .cover-emblem {
      width: 62px;
      height: 62px;
      border-radius: 50%;
      border: 1.5px solid rgba(217, 179, 108, 0.65);
      display: grid;
      place-items: center;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 1.45rem;
      font-weight: 700;
      color: #e8c982;
      background: rgba(217, 179, 108, 0.08);
      letter-spacing: 0.04em;
    }

    .cover-brand {
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: rgba(232, 201, 130, 0.85);
    }

    .cover-title {
      font-family: Georgia, "Palatino Linotype", "Book Antiqua", serif;
      font-size: 1.95rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      line-height: 1.18;
      color: #fbf3de;
    }

    .cover-hand-sub {
      font-family: "Segoe Script", "Bradley Hand", "Brush Script MT", Georgia, cursive;
      font-size: 1rem;
      color: rgba(248, 236, 209, 0.82);
    }

    .cover-stats {
      margin-top: 6px;
      font-size: 0.78rem;
      padding: 5px 14px;
      border-radius: 999px;
      border: 1px solid rgba(217, 179, 108, 0.3);
      background: rgba(255, 255, 255, 0.05);
      color: #e8c982;
    }

    .cover-open-btn {
      margin-top: 14px;
      padding: 11px 24px;
      border-radius: 999px;
      background: linear-gradient(135deg, #e5c273, #c89b44);
      color: #1a1d24;
      font-weight: 700;
      font-size: 0.88rem;
      letter-spacing: 0.02em;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.3);
    }

    .cover-hint {
      font-size: 0.72rem;
      color: rgba(248, 236, 209, 0.58);
      margin-top: 8px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    /* Realistic Warm Journal Paper Page */
    .diary-paper {
      height: 100%;
      width: 100%;
      background-color: #fbf6ec;
      background-image:
        radial-gradient(rgba(138, 114, 82, 0.045) 1px, transparent 0),
        repeating-linear-gradient(
          to bottom,
          transparent 0px,
          transparent 28px,
          rgba(160, 140, 112, 0.14) 28px,
          rgba(160, 140, 112, 0.14) 29px
        );
      background-size: 18px 18px, 100% 29px;
      background-position: 0 0, 0 86px;
      color: #2c241d;
      padding: 22px 22px 18px 26px;
      display: flex;
      flex-direction: column;
      position: relative;
      box-sizing: border-box;
    }

    .diary-paper.side-single {
      border-radius: 4px 12px 12px 4px;
      padding-left: 30px;
      box-shadow: inset 18px 0 24px -12px rgba(45, 30, 18, 0.22);
    }

    .diary-paper.side-left {
      border-radius: 10px 0 0 10px;
      padding: 22px 28px 18px 24px;
      box-shadow: inset -18px 0 26px -14px rgba(45, 30, 18, 0.24);
    }

    .diary-paper.side-right {
      border-radius: 0 10px 10px 0;
      padding: 22px 24px 18px 28px;
      box-shadow: inset 18px 0 26px -14px rgba(45, 30, 18, 0.24);
    }

    /* Page Bookmark Ribbon */
    .page-bookmark-btn {
      position: absolute;
      top: 0;
      right: 18px;
      z-index: 6;
      width: 26px;
      height: 36px;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: 6px;
      font-size: 0.78rem;
      border-radius: 0 0 2px 2px;
      clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%);
      background: rgba(160, 140, 112, 0.22);
      color: #8c785c;
      transition: background 0.18s ease, height 0.18s ease, color 0.18s ease;
    }

    .page-bookmark-btn:hover {
      height: 40px;
      background: rgba(185, 28, 28, 0.25);
      color: #991b1b;
    }

    .page-bookmark-btn.is-bookmarked {
      height: 44px;
      background: linear-gradient(180deg, #b91c1c, #881313);
      color: #fde68a;
      box-shadow: 0 4px 10px rgba(127, 29, 29, 0.3);
    }

    .paper-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      padding-right: 34px;
      padding-bottom: 10px;
      margin-bottom: 10px;
      border-bottom: 1px solid rgba(138, 114, 82, 0.28);
    }

    .paper-journal-label {
      font-size: 0.62rem;
      font-weight: 700;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #8b7355;
      margin-bottom: 4px;
    }

    .paper-weekday {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #9a5b25;
      line-height: 1.2;
    }

    .paper-date {
      font-family: Georgia, "Palatino Linotype", "Book Antiqua", serif;
      font-size: 1.04rem;
      font-weight: 700;
      color: #2c241d;
      letter-spacing: 0.02em;
      margin-top: 1px;
    }

    .paper-today-pill {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 7px;
      border-radius: 999px;
      font-family: system-ui, sans-serif;
      font-size: 0.64rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      background: #fef3c7;
      color: #92400e;
      vertical-align: middle;
    }

    .paper-header-actions {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-shrink: 0;
    }

    .paper-mini-btn {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(139, 115, 85, 0.12);
      color: #5c4631;
      transition: background 0.15s ease;
    }

    .paper-mini-btn:hover {
      background: rgba(139, 115, 85, 0.22);
    }

    /* Handwritten Salutation & Readable Body */
    .paper-body {
      flex: 1;
      overflow-y: auto;
      padding-right: 4px;
      scrollbar-width: thin;
      scrollbar-color: rgba(139, 115, 85, 0.3) transparent;
    }

    .paper-salutation {
      font-family: "Segoe Script", "Bradley Hand", "Brush Script MT", Georgia, cursive;
      font-size: 1.22rem;
      color: #5a422c;
      margin-bottom: 8px;
      line-height: 1.3;
    }

    .paper-entry-block {
      margin-bottom: 14px;
    }

    .paper-entry-block + .paper-entry-block {
      padding-top: 12px;
      border-top: 1px dashed rgba(138, 114, 82, 0.3);
    }

    .paper-entry-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }

    .paper-entry-time {
      font-size: 0.72rem;
      color: #8b7355;
      font-weight: 600;
    }

    .paper-passage-tag {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-family: Georgia, "Times New Roman", serif;
      font-style: italic;
      font-weight: 700;
      font-size: 0.84rem;
      color: #7c4a1d;
      background: rgba(180, 125, 62, 0.12);
      border: 1px solid rgba(180, 125, 62, 0.22);
      padding: 3px 10px;
      border-radius: 6px;
      margin-bottom: 10px;
    }

    .paper-section-label {
      font-family: "Segoe Script", "Bradley Hand", Georgia, cursive;
      font-size: 0.86rem;
      font-weight: 600;
      color: #8a643d;
      margin: 10px 0 3px;
    }

    .paper-text {
      font-family: Georgia, "Palatino Linotype", "Book Antiqua", serif;
      font-size: 0.94rem;
      line-height: 1.72;
      color: #2b231c;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .paper-prayer-box {
      margin-top: 4px;
      padding: 8px 12px;
      border-left: 2.5px solid #c2955b;
      background: rgba(235, 222, 198, 0.42);
      border-radius: 0 8px 8px 0;
      font-family: Georgia, "Palatino Linotype", serif;
      font-style: italic;
      font-size: 0.9rem;
      line-height: 1.65;
      color: #3d3126;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .paper-hand-annotation {
      font-family: "Segoe Script", "Bradley Hand", "Brush Script MT", Georgia, cursive;
      font-size: 0.86rem;
      color: #8b7355;
      margin-top: 12px;
    }

    /* Empty Chronological Day Page */
    .paper-empty-day {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: flex-start;
      padding: 12px 4px;
      gap: 10px;
    }

    .paper-empty-prompt {
      font-family: Georgia, "Palatino Linotype", serif;
      font-size: 0.92rem;
      line-height: 1.65;
      color: #7c6a56;
      max-width: 320px;
    }

    .paper-write-cta {
      margin-top: 4px;
      padding: 9px 16px;
      border-radius: 999px;
      background: #2c241d;
      color: #fbf6ec;
      font-size: 0.82rem;
      font-weight: 600;
      box-shadow: 0 4px 12px rgba(44, 36, 29, 0.18);
      transition: transform 0.12s ease, background 0.15s ease;
    }

    .paper-write-cta:hover {
      background: #44362a;
    }

    /* Page Footer & Verse Decoration */
    .paper-footer {
      margin-top: auto;
      padding-top: 8px;
      border-top: 1px solid rgba(138, 114, 82, 0.2);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .paper-verse-deco {
      font-family: Georgia, "Times New Roman", serif;
      font-style: italic;
      font-size: 0.7rem;
      line-height: 1.35;
      color: #8b7355;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .paper-footer-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.7rem;
      color: #968167;
      letter-spacing: 0.04em;
    }

    .paper-swipe-cue {
      font-size: 0.62rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #a69076;
    }

    /* Subtle Page Curl Corner Accent */
    .corner-curl-right {
      position: absolute;
      right: 0;
      bottom: 0;
      width: 28px;
      height: 28px;
      background: linear-gradient(135deg, transparent 50%, rgba(138, 114, 82, 0.18) 50%, #efe5d2 64%);
      border-radius: 6px 0 10px 0;
      pointer-events: none;
    }

    .corner-curl-left {
      position: absolute;
      left: 0;
      bottom: 0;
      width: 28px;
      height: 28px;
      background: linear-gradient(225deg, transparent 50%, rgba(138, 114, 82, 0.18) 50%, #efe5d2 64%);
      border-radius: 0 6px 0 10px;
      pointer-events: none;
    }

    /* Book Controls Below Stage */
    .book-controls {
      width: 100%;
      max-width: 860px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 6px;
    }

    .book-nav-btn {
      padding: 9px 15px;
      border-radius: 10px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--primary);
      box-shadow: var(--shadow);
    }

    .book-page-counter {
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--text-muted);
      text-align: center;
    }

    .book-gesture-tip {
      font-size: 0.74rem;
      color: var(--text-muted);
      text-align: center;
      margin-bottom: 6px;
    }

    /* Calendar Picker */
    .cal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }

    .cal-month-wrap {
      text-align: center;
    }

    .cal-month-label {
      font-size: 1.02rem;
      font-weight: 700;
      color: var(--primary);
    }

    .cal-month-sub {
      font-size: 0.76rem;
      color: var(--text-muted);
    }

    .cal-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
    }

    .cal-dow {
      text-align: center;
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--text-muted);
      padding-bottom: 4px;
    }

    .cal-cell {
      aspect-ratio: 1;
      border-radius: 10px;
      border: 1px solid transparent;
      background: var(--surface-soft);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      font-size: 0.86rem;
      font-weight: 600;
      color: var(--text);
      position: relative;
    }

    .cal-cell.empty {
      background: transparent;
      pointer-events: none;
    }

    .cal-cell.is-today {
      border-color: var(--accent);
      color: var(--accent);
    }

    .cal-cell.has-entry {
      background: var(--accent-soft);
      color: var(--primary);
      border-color: #bfdbfe;
    }

    .cal-cell.selected {
      background: var(--primary);
      color: #ffffff;
      border-color: var(--primary);
    }

    .cal-indicators {
      display: flex;
      align-items: center;
      gap: 3px;
      margin-top: 2px;
    }

    .cal-dot {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: var(--accent);
    }

    .cal-dot-bookmark {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #b91c1c;
    }

    .cal-cell.selected .cal-dot {
      background: #facc15;
    }

    /* Search & Bookmark Cards */
    .search-result-card {
      width: 100%;
      text-align: left;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px;
      margin-bottom: 10px;
      box-shadow: var(--shadow);
    }

    .search-result-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
      flex-wrap: wrap;
    }

    .search-result-date {
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--primary);
    }

    .search-result-passage {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--accent);
    }

    .search-snippet {
      font-size: 0.86rem;
      color: var(--text-muted);
      line-height: 1.48;
      margin-top: 4px;
    }

    .diary-hl {
      background: #fef08a;
      color: #0f172a;
      padding: 0 2px;
      border-radius: 3px;
      font-weight: 600;
    }

    /* Writing Mode Paper-Inspired Header */
    .write-paper-banner {
      background: #fbf6ec;
      border: 1px solid rgba(138, 114, 82, 0.28);
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 14px;
      color: #2c241d;
    }

    .write-paper-banner-title {
      font-family: "Segoe Script", "Bradley Hand", Georgia, cursive;
      font-size: 1.15rem;
      color: #5a422c;
    }

    .write-bookmark-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 14px;
      font-size: 0.86rem;
      color: var(--text);
      cursor: pointer;
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-diary-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-diary-styles';
    style.textContent = DIARY_STYLES;
    document.head.appendChild(style);
  }

  /* ---------- Entry Normalization (handles legacy prayer/notes fields) ---------- */
  function getEntryPrayer(e) {
    return String(e?.prayerNote || e?.prayer || '').trim();
  }

  function getEntryFreeWriting(e) {
    return String(e?.freeWriting || e?.notes || '').trim();
  }

  function getEntryTime(e) {
    if (e?.time && e.time.includes(':')) return e.time;
    if (e?.createdAt) {
      const dt = new Date(e.createdAt);
      if (!Number.isNaN(dt.getTime())) return toLocalTimeStr(dt);
    }
    return '';
  }

  /* ---------- Preferences & Bookmarks Storage ---------- */
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {
      lastDate: null,
      showCoverOnStart: true,
      soundEnabled: true
    };
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          lastDate: state.currentDate,
          showCoverOnStart: false,
          soundEnabled: state.soundEnabled
        })
      );
    } catch (_) {}
  }

  function loadBookmarks() {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      if (raw) return new Set(JSON.parse(raw));
    } catch (_) {}
    return new Set();
  }

  function saveBookmarks() {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...state.bookmarks]));
    } catch (_) {}
  }

  /* ---------- Subtle Offline Paper-Turn Sound (Web Audio API) ---------- */
  let audioCtx = null;

  function playPageTurnSound() {
    if (!state.soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const duration = 0.19;
      const sampleRate = audioCtx.sampleRate;
      const frameCount = Math.floor(sampleRate * duration);
      const buffer = audioCtx.createBuffer(1, frameCount, sampleRate);
      const data = buffer.getChannelData(0);

      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < frameCount; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        const env = Math.sin((i / frameCount) * Math.PI);
        data[i] = (b0 + b1 + b2 + white * 0.08) * env * 0.25;
      }

      const source = audioCtx.createBufferSource();
      source.buffer = buffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, audioCtx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(2400, audioCtx.currentTime + duration);
      filter.Q.value = 0.9;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.11, audioCtx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      source.start();
    } catch (_) {}
  }

  /* ---------- Timezone-Safe Date & Formatting Utilities ---------- */
  function toLocalDateStr(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function toLocalTimeStr(d = new Date()) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function parseLocalDate(dateStr) {
    const [y, m, d] = (dateStr || toLocalDateStr()).split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  }

  function addDays(dateStr, delta) {
    const dt = parseLocalDate(dateStr);
    dt.setDate(dt.getDate() + delta);
    return toLocalDateStr(dt);
  }

  function getEpochDay(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  }

  function getDayOfYear(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const start = Date.UTC(y, 0, 1);
    const curr = Date.UTC(y, m - 1, d);
    return Math.floor((curr - start) / 86400000) + 1;
  }

  function formatPageNumber(dateStr) {
    return `Page ${String(getDayOfYear(dateStr)).padStart(3, '0')}`;
  }

  function getWeekdayUpper(dateStr) {
    return parseLocalDate(dateStr)
      .toLocaleDateString(undefined, { weekday: 'long' })
      .toUpperCase();
  }

  function formatBookDateUpper(dateStr) {
    return parseLocalDate(dateStr)
      .toLocaleDateString(undefined, { month: 'long', day: '2-digit', year: 'numeric' })
      .toUpperCase();
  }

  function formatLongDate(dateStr) {
    if (!dateStr) return '';
    return parseLocalDate(dateStr).toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  function formatShortTime(time24) {
    if (!time24 || !time24.includes(':')) return '';
    const [hStr, mStr] = time24.split(':');
    let h = Number(hStr);
    const period = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${mStr} ${period}`;
  }

  function getDailyVerse(dateStr) {
    const idx = Math.abs(getEpochDay(dateStr)) % DAILY_VERSES.length;
    return DAILY_VERSES[idx];
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightMatches(text, query, escapeHtml) {
    const safe = escapeHtml(text || '');
    const q = (query || '').trim();
    if (!q) return safe;
    const rx = new RegExp(`(${escapeRegex(q)})`, 'gi');
    return safe.replace(rx, '<mark class="diary-hl">$1</mark>');
  }

  /* ---------- Responsive Two-Page Spread Alignment ---------- */
  function isSpreadMode() {
    return window.innerWidth >= 768;
  }

  function getSpreadDates(anchorDate) {
    const epoch = getEpochDay(anchorDate);
    if (epoch % 2 === 0) {
      return { left: anchorDate, right: addDays(anchorDate, 1) };
    }
    return { left: addDays(anchorDate, -1), right: anchorDate };
  }

  /* ---------- Module State ---------- */
  const prefs = loadPrefs();
  const todayDefault = toLocalDateStr();
  const initialDate = prefs.lastDate || todayDefault;
  const initialParsed = parseLocalDate(initialDate);

  const state = {
    subView: 'book', // 'book' | 'calendar' | 'search' | 'bookmarks' | 'write'
    entries: [],
    entriesByDate: new Map(),
    currentDate: initialDate,
    showingCover: Boolean(prefs.showCoverOnStart && !prefs.lastDate),
    soundEnabled: prefs.soundEnabled !== false,
    bookmarks: loadBookmarks(),
    isFlipping: false,
    calYear: initialParsed.getFullYear(),
    calMonth: initialParsed.getMonth(),
    selectedCalDate: initialDate,
    searchQuery: '',
    editingId: null,
    confirmDelete: false,
    draft: null,
    _lastSpreadMode: null,
    _resizeHandler: null,
    _keydownHandler: null
  };

  function indexEntries() {
    const map = new Map();
    const sorted = [...state.entries].sort((a, b) => {
      const cmp = (a.date || '').localeCompare(b.date || '');
      if (cmp !== 0) return cmp;
      return getEntryTime(a).localeCompare(getEntryTime(b));
    });

    for (const entry of sorted) {
      if (!entry.date) continue;
      if (!map.has(entry.date)) map.set(entry.date, []);
      map.get(entry.date).push(entry);
    }
    state.entriesByDate = map;
  }

  function createDraft(dateStr = state.currentDate || toLocalDateStr()) {
    return {
      date: dateStr,
      time: toLocalTimeStr(),
      passage: '',
      message: '',
      prayerNote: '',
      freeWriting: '',
      bookmarked: state.bookmarks.has(dateStr)
    };
  }

  function syncWriteDraftFromDom(container) {
    if (!state.draft) state.draft = createDraft();
    const g = (sel) => container.querySelector(sel);
    if (g('#diary-date')) state.draft.date = g('#diary-date').value || toLocalDateStr();
    if (g('#diary-time')) state.draft.time = g('#diary-time').value || toLocalTimeStr();
    if (g('#diary-passage')) state.draft.passage = g('#diary-passage').value;
    if (g('#diary-message')) state.draft.message = g('#diary-message').value;
    if (g('#diary-prayer')) state.draft.prayerNote = g('#diary-prayer').value;
    if (g('#diary-free-writing')) state.draft.freeWriting = g('#diary-free-writing').value;
    if (g('#diary-bookmark-check')) state.draft.bookmarked = Boolean(g('#diary-bookmark-check').checked);
  }

  function setCurrentDate(dateStr) {
    state.currentDate = dateStr;
    state.selectedCalDate = dateStr;
    const dt = parseLocalDate(dateStr);
    state.calYear = dt.getFullYear();
    state.calMonth = dt.getMonth();
    savePrefs();
  }

  /* ---------- Render Cover & Single Diary Page ---------- */
  function renderCoverFace() {
    const count = state.entries.length;
    const bookmarkCount = state.bookmarks.size;
    return `
      <div class="diary-cover">
        <div class="cover-frame">
          <div class="cover-emblem">J</div>
          <div class="cover-brand">Jonathan's Journal</div>
          <div class="cover-title">My Journal</div>
          <div class="cover-hand-sub">My thoughts, my prayers, my journey...</div>
          <div class="cover-stats">
            ${count} ${count === 1 ? 'entry' : 'entries'}${bookmarkCount ? ` • ${bookmarkCount} bookmarked` : ''}
          </div>
          <button type="button" class="cover-open-btn" data-diary-open-cover>Open Diary →</button>
          <div class="cover-hint">Swipe left or tap to open</div>
        </div>
      </div>
    `;
  }

  function renderDatePage(dateStr, side, escapeHtml) {
    const dayEntries = state.entriesByDate.get(dateStr) || [];
    const isToday = dateStr === toLocalDateStr();
    const isBookmarked = state.bookmarks.has(dateStr);
    const sideClass = side === 'left' ? 'side-left' : side === 'right' ? 'side-right' : 'side-single';
    const verseText = getDailyVerse(dateStr);

    const headerActions = dayEntries.length
      ? `<button type="button" class="paper-mini-btn" data-diary-write-date="${dateStr}" title="Add another note">+ Note</button>`
      : '';

    let bodyHtml = '';
    if (dayEntries.length === 0) {
      bodyHtml = `
        <div class="paper-empty-day">
          <div class="paper-salutation">Dear Journal...</div>
          <p class="paper-empty-prompt">
            ${
              isToday
                ? 'Today is an open page waiting for your reflections, scripture notes, and prayers.'
                : 'No entry was written on this date yet. You can leave this page quiet or record a memory anytime.'
            }
          </p>
          <button type="button" class="paper-write-cta" data-diary-write-date="${dateStr}">
            ✍️ Write Entry
          </button>
          <div class="paper-hand-annotation">My thoughts, my prayers, my journey...</div>
        </div>
      `;
    } else {
      const blocks = dayEntries
        .map((e, idx) => {
          const prayerText = getEntryPrayer(e);
          const freeText = getEntryFreeWriting(e);
          const timeText = getEntryTime(e);
          return `
            <div class="paper-entry-block">
              <div class="paper-entry-meta">
                <span class="paper-entry-time">${formatShortTime(timeText) || 'Journal Entry'}</span>
                <button type="button" class="paper-mini-btn" data-diary-edit="${e.id}">Edit</button>
              </div>
              ${idx === 0 ? '<div class="paper-salutation">Dear Journal...</div>' : ''}
              ${e.passage ? `<div class="paper-passage-tag">📖 ${escapeHtml(e.passage)}</div>` : ''}
              ${
                e.message
                  ? `<div class="paper-section-label">Thoughts &amp; Reflection</div>
                     <div class="paper-text">${escapeHtml(e.message)}</div>`
                  : ''
              }
              ${
                prayerText
                  ? `<div class="paper-section-label">Prayer</div>
                     <div class="paper-prayer-box">${escapeHtml(prayerText)}</div>`
                  : ''
              }
              ${
                freeText
                  ? `<div class="paper-section-label">Notes</div>
                     <div class="paper-text">${escapeHtml(freeText)}</div>`
                  : ''
              }
            </div>
          `;
        })
        .join('');

      bodyHtml = `
        ${blocks}
        <div class="paper-hand-annotation">My thoughts, my prayers, my journey...</div>
      `;
    }

    const cornerCurl =
      side === 'left'
        ? '<div class="corner-curl-left"></div>'
        : '<div class="corner-curl-right"></div>';

    const swipeCue =
      side === 'left'
        ? '<span class="paper-swipe-cue">← PREV</span>'
        : '<span class="paper-swipe-cue">SWIPE TO TURN →</span>';

    return `
      <div class="diary-paper ${sideClass}" data-page-date="${dateStr}">
        <button
          type="button"
          class="page-bookmark-btn ${isBookmarked ? 'is-bookmarked' : ''}"
          data-toggle-bookmark="${dateStr}"
          title="${isBookmarked ? 'Remove bookmark' : 'Bookmark this date'}"
          aria-label="${isBookmarked ? 'Remove bookmark' : 'Bookmark this date'}"
        >${isBookmarked ? '★' : '☆'}</button>

        <div class="paper-header">
          <div>
            <div class="paper-journal-label">Jonathan's Journal</div>
            <div class="paper-weekday">${getWeekdayUpper(dateStr)}</div>
            <div class="paper-date">
              ${formatBookDateUpper(dateStr)}
              ${isToday ? '<span class="paper-today-pill">Today</span>' : ''}
            </div>
          </div>
          <div class="paper-header-actions">${headerActions}</div>
        </div>

        <div class="paper-body">${bodyHtml}</div>

        <div class="paper-footer">
          <div class="paper-verse-deco">${escapeHtml(verseText)}</div>
          <div class="paper-footer-row">
            <span>${formatPageNumber(dateStr)}</span>
            ${swipeCue}
          </div>
        </div>
        ${cornerCurl}
      </div>
    `;
  }

  /* ---------- Sub-Views ---------- */
  function renderBookView(ctx) {
    const spread = isSpreadMode() && !state.showingCover;
    state._lastSpreadMode = isSpreadMode();

    const utilityBar = `
      <div class="diary-utility-bar">
        <div class="diary-utility-group">
          <button type="button" class="diary-chip-btn ${state.showingCover ? 'is-active' : ''}" id="diary-toggle-cover">
            📕 ${state.showingCover ? 'Open Book' : 'Cover'}
          </button>
          <button type="button" class="diary-chip-btn" id="diary-jump-today">
            📍 Today
          </button>
          <button type="button" class="diary-chip-btn" id="diary-open-bookmarks">
            🔖 Bookmarks${state.bookmarks.size ? ` (${state.bookmarks.size})` : ''}
          </button>
        </div>
        <div class="diary-utility-group">
          <button type="button" class="diary-chip-btn" id="diary-toggle-sound" title="Toggle page-turn sound">
            ${state.soundEnabled ? '🔊 Sound On' : '🔇 Sound Off'}
          </button>
        </div>
      </div>
    `;

    if (state.showingCover) {
      return `
        ${utilityBar}
        <div class="book-wrapper">
          <div class="book-shell is-cover-mode">
            <div class="book-stage" id="diary-book-stage">
              <div class="book-base" id="diary-book-base" style="background:transparent;box-shadow:none;">
                ${renderCoverFace()}
              </div>
              <div class="book-leaf" id="diary-book-leaf" style="display:none;">
                <div class="leaf-face leaf-front" id="diary-leaf-front"></div>
                <div class="leaf-face leaf-back" id="diary-leaf-back"></div>
                <div class="leaf-curl-shadow" id="diary-leaf-shade"></div>
              </div>
            </div>
          </div>
          <div class="book-gesture-tip">Tap "Open Diary" or swipe left to open your journal</div>
        </div>
      `;
    }

    let baseContent = '';
    let counterLabel = '';

    if (spread) {
      const { left, right } = getSpreadDates(state.currentDate);
      baseContent = `
        <div class="spread-slot spread-slot-left" id="diary-slot-left">
          ${renderDatePage(left, 'left', ctx.escapeHtml)}
        </div>
        <div class="spread-slot spread-slot-right" id="diary-slot-right">
          ${renderDatePage(right, 'right', ctx.escapeHtml)}
        </div>
        <div class="book-spine-shadow"></div>
      `;
      counterLabel = `${formatPageNumber(left)} – ${formatPageNumber(right)}`;
    } else {
      baseContent = renderDatePage(state.currentDate, 'single', ctx.escapeHtml);
      counterLabel = `${formatPageNumber(state.currentDate)} • ${formatBookDateUpper(state.currentDate)}`;
    }

    return `
      ${utilityBar}
      <div class="book-wrapper">
        <div class="book-shell ${spread ? 'is-spread' : ''}">
          <div class="book-stage" id="diary-book-stage">
            <div class="book-base" id="diary-book-base">
              ${baseContent}
            </div>
            <div class="book-leaf" id="diary-book-leaf" style="display:none;">
              <div class="leaf-face leaf-front" id="diary-leaf-front"></div>
              <div class="leaf-face leaf-back" id="diary-leaf-back"></div>
              <div class="leaf-curl-shadow" id="diary-leaf-shade"></div>
            </div>
          </div>
        </div>

        <div class="book-controls">
          <button type="button" class="book-nav-btn" id="diary-prev-btn">‹ Previous</button>
          <div class="book-page-counter">${counterLabel}</div>
          <button type="button" class="book-nav-btn" id="diary-next-btn">Next ›</button>
        </div>
        <div class="book-gesture-tip">
          Swipe page or tap outer page edges to turn • Tap ☆ to bookmark a day
        </div>
      </div>
    `;
  }

  function renderCalendarView(ctx) {
    const year = state.calYear;
    const month = state.calMonth;
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthTitle = new Date(year, month, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric'
    });
    const todayStr = toLocalDateStr();
    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;

    let monthEntryCount = 0;
    for (const e of state.entries) {
      if (e.date && e.date.startsWith(monthPrefix)) monthEntryCount += 1;
    }

    let cells = '';
    for (let i = 0; i < firstDay; i++) {
      cells += '<div class="cal-cell empty"></div>';
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const hasEntry = state.entriesByDate.has(ds);
      const isMarked = state.bookmarks.has(ds);
      const cls = [
        'cal-cell',
        ds === todayStr ? 'is-today' : '',
        hasEntry ? 'has-entry' : '',
        ds === state.selectedCalDate ? 'selected' : ''
      ]
        .filter(Boolean)
        .join(' ');
      const dots =
        hasEntry || isMarked
          ? `<span class="cal-indicators">
               ${hasEntry ? '<span class="cal-dot"></span>' : ''}
               ${isMarked ? '<span class="cal-dot-bookmark"></span>' : ''}
             </span>`
          : '';
      cells += `<button type="button" class="${cls}" data-cal-date="${ds}">${d}${dots}</button>`;
    }

    const selEntries = state.entriesByDate.get(state.selectedCalDate) || [];

    return `
      <section class="card">
        <div class="cal-header">
          <button type="button" class="btn btn-soft" id="cal-prev-month">‹</button>
          <div class="cal-month-wrap">
            <div class="cal-month-label">${monthTitle}</div>
            <div class="cal-month-sub">${monthEntryCount} ${monthEntryCount === 1 ? 'entry' : 'entries'} this month</div>
          </div>
          <button type="button" class="btn btn-soft" id="cal-next-month">›</button>
        </div>

        <div class="cal-grid">
          ${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<div class="cal-dow">${d}</div>`).join('')}
          ${cells}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h3 class="card-title">${formatLongDate(state.selectedCalDate)}</h3>
          ${selEntries.length ? `<span class="badge-ok">${selEntries.length} saved</span>` : ''}
        </div>
        <p class="muted" style="margin-bottom:10px;">
          ${
            selEntries.length > 0
              ? 'Open this date directly in your journal book or add another note.'
              : 'This date has a blank journal page waiting for your thoughts.'
          }
        </p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" data-cal-open-book="${state.selectedCalDate}">
            📖 Open Page in Book
          </button>
          <button type="button" class="btn btn-soft" data-diary-write-date="${state.selectedCalDate}">
            ✍️ Write Entry
          </button>
        </div>
      </section>
    `;
  }

  function renderBookmarksView(ctx) {
    const dates = [...state.bookmarks].sort((a, b) => b.localeCompare(a));

    const cards =
      dates.length === 0
        ? `<section class="card empty-state">
             <div class="empty-icon">🔖</div>
             <div class="empty-title">No bookmarked pages yet</div>
             <p class="muted">Tap the ribbon icon at the top corner of any journal page to bookmark meaningful days.</p>
             <div class="btn-row" style="justify-content:center;margin-top:12px;">
               <button type="button" class="btn btn-primary" id="bookmarks-back-btn">Back to Book</button>
             </div>
           </section>`
        : dates
            .map((ds) => {
              const dayEntries = state.entriesByDate.get(ds) || [];
              const first = dayEntries[0];
              const snippetSource = first ? first.message || getEntryPrayer(first) || getEntryFreeWriting(first) || '' : '';
              const snippet = snippetSource.length > 140 ? snippetSource.slice(0, 140) + '…' : snippetSource;
              return `
                <button type="button" class="search-result-card" data-open-date="${ds}">
                  <div class="search-result-meta">
                    <span class="search-result-date">🔖 ${formatLongDate(ds)}</span>
                    <span class="search-result-passage">${formatPageNumber(ds)}</span>
                  </div>
                  ${first?.passage ? `<div class="search-result-passage" style="margin-bottom:4px;">📖 ${ctx.escapeHtml(first.passage)}</div>` : ''}
                  <div class="search-snippet">
                    ${snippet ? ctx.escapeHtml(snippet) : '<em>Bookmarked date (open page to read or write)</em>'}
                  </div>
                </button>
              `;
            })
            .join('');

    return `
      <section class="card" style="padding:14px;">
        <div class="card-header" style="margin-bottom:0;">
          <h3 class="card-title">Bookmarked Pages (${dates.length})</h3>
          <button type="button" class="btn btn-soft" id="bookmarks-back-btn" style="padding:6px 12px;font-size:0.8rem;">← Back to Book</button>
        </div>
      </section>
      ${cards}
    `;
  }

  function renderSearchView(ctx) {
    const q = state.searchQuery.trim().toLowerCase();
    const matches = q
      ? state.entries.filter((e) => {
          const blob = `${e.passage || ''} ${e.message || ''} ${getEntryPrayer(e)} ${getEntryFreeWriting(e)} ${formatLongDate(e.date)}`.toLowerCase();
          return blob.includes(q);
        })
      : [...state.entries].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const summaryText = q
      ? `Found ${matches.length} matching ${matches.length === 1 ? 'entry' : 'entries'}. Tap any card to turn to that day.`
      : `Showing all ${matches.length} entries (newest first).`;

    const resultsHtml =
      matches.length === 0
        ? `<section class="card empty-state">
             <div class="empty-icon">🔍</div>
             <div class="empty-title">${q ? `No entries matching "${ctx.escapeHtml(state.searchQuery)}"` : 'No diary entries yet'}</div>
             <p class="muted">${q ? 'Try searching another word, prayer topic, or Bible book.' : 'Tap Write above to record your first page.'}</p>
           </section>`
        : matches
            .map((e) => {
              const previewSource = e.message || getEntryFreeWriting(e) || getEntryPrayer(e) || '';
              const previewText = previewSource.length > 160 ? previewSource.slice(0, 160) + '…' : previewSource;
              return `
                <button type="button" class="search-result-card" data-open-date="${e.date}">
                  <div class="search-result-meta">
                    <span class="search-result-date">
                      ${state.bookmarks.has(e.date) ? '🔖 ' : ''}${highlightMatches(formatLongDate(e.date), state.searchQuery, ctx.escapeHtml)}
                    </span>
                    ${e.passage ? `<span class="search-result-passage">📖 ${highlightMatches(e.passage, state.searchQuery, ctx.escapeHtml)}</span>` : ''}
                  </div>
                  ${previewText ? `<div class="search-snippet">${highlightMatches(previewText, state.searchQuery, ctx.escapeHtml)}</div>` : ''}
                </button>
              `;
            })
            .join('');

    return `
      <section class="card" style="padding:14px;">
        <label class="form-label" for="diary-search-input">Search journal entries &amp; scripture</label>
        <input
          id="diary-search-input"
          class="form-input"
          type="search"
          placeholder='Try "grace", "Psalms", "grateful"...'
          value="${ctx.escapeHtml(state.searchQuery)}"
        />
        <div id="diary-search-count" class="muted" style="font-size:0.78rem;margin-top:6px;">
          ${summaryText}
        </div>
      </section>
      <div id="diary-search-results">${resultsHtml}</div>
    `;
  }

  function renderWriteView(ctx) {
    const draft = state.draft || createDraft();
    const isEditing = Boolean(state.editingId);

    return `
      <form id="diary-entry-form" class="card">
        <div class="card-header">
          <h3 class="card-title">${isEditing ? 'Edit Journal Entry' : 'Write Journal Entry'}</h3>
          ${
            isEditing
              ? state.confirmDelete
                ? '<button type="button" id="diary-confirm-delete" class="btn btn-danger" style="padding:6px 10px;font-size:0.8rem;">Confirm Delete</button>'
                : '<button type="button" id="diary-delete-btn" class="btn btn-danger" style="padding:6px 10px;font-size:0.8rem;">Delete</button>'
              : ''
          }
        </div>

        <div class="write-paper-banner">
          <div class="write-paper-banner-title">Dear Journal...</div>
          <div style="font-size:0.76rem;color:#7c6a56;">
            Your entry will be placed chronologically on its date page inside your diary book.
          </div>
        </div>

        <div class="time-grid form-group">
          <div>
            <label class="form-label" for="diary-date">Date *</label>
            <input id="diary-date" class="form-input" type="date" required value="${ctx.escapeHtml(draft.date)}" />
          </div>
          <div>
            <label class="form-label" for="diary-time">Time</label>
            <input id="diary-time" class="form-input" type="time" value="${ctx.escapeHtml(draft.time)}" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="diary-passage">Bible Reading (Book &amp; Chapter)</label>
          <input
            id="diary-passage"
            class="form-input"
            type="text"
            placeholder="e.g., Psalms 23, John 15:1-12"
            value="${ctx.escapeHtml(draft.passage)}"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="diary-message">Personal Thoughts &amp; Message Received *</label>
          <textarea
            id="diary-message"
            class="form-textarea"
            style="min-height:125px;"
            required
            placeholder="Today I want to remember..."
          >${ctx.escapeHtml(draft.message)}</textarea>
        </div>

        <div class="form-group">
          <label class="form-label" for="diary-prayer">Prayer (optional)</label>
          <textarea
            id="diary-prayer"
            class="form-textarea"
            placeholder="Write a personal prayer, gratitude, or request..."
          >${ctx.escapeHtml(draft.prayerNote)}</textarea>
        </div>

        <div class="form-group">
          <label class="form-label" for="diary-free-writing">Free Writing (optional)</label>
          <textarea
            id="diary-free-writing"
            class="form-textarea"
            placeholder="Extra reflections, notes, or moments from your day..."
          >${ctx.escapeHtml(draft.freeWriting || '')}</textarea>
        </div>

        <label class="write-bookmark-row">
          <input id="diary-bookmark-check" type="checkbox" ${draft.bookmarked ? 'checked' : ''} />
          <span>🔖 Bookmark this date in my journal</span>
        </label>

        <div class="btn-row">
          <button type="button" id="diary-cancel-btn" class="btn btn-soft">Cancel</button>
          <button type="submit" class="btn btn-primary" style="flex:1;">
            ${isEditing ? 'Update Page' : 'Save to Diary'}
          </button>
        </div>
      </form>
    `;
  }

  /* ---------- 3D Interactive Page Flip Controller (Single + Two-Page Spread) ---------- */
  function attachBookFlipper(container, ctx) {
    const stage = container.querySelector('#diary-book-stage');
    const baseEl = container.querySelector('#diary-book-base');
    const leafEl = container.querySelector('#diary-book-leaf');
    const leafFront = container.querySelector('#diary-leaf-front');
    const leafBack = container.querySelector('#diary-leaf-back');
    const leafShade = container.querySelector('#diary-leaf-shade');
    if (!stage || !baseEl || !leafEl || !leafFront || !leafBack) return;

    const spread = isSpreadMode() && !state.showingCover;

    function finishFlip(targetDate, openedFromCover = false) {
      if (openedFromCover) state.showingCover = false;
      setCurrentDate(targetDate);
      state.isFlipping = false;
      ctx.rerender();
    }

    function setupLeafForFlip(direction) {
      if (state.showingCover) {
        const targetDate = state.currentDate;
        leafEl.style.left = '0';
        leafEl.style.width = '100%';
        leafEl.style.transformOrigin = 'left center';
        leafFront.innerHTML = renderCoverFace();
        leafBack.innerHTML = '';
        baseEl.innerHTML = renderDatePage(targetDate, 'single', ctx.escapeHtml);
        return {
          targetDate,
          startAngle: 0,
          endAngle: -180,
          openedFromCover: true
        };
      }

      if (spread) {
        const { left: curLeft, right: curRight } = getSpreadDates(state.currentDate);
        const slotLeft = baseEl.querySelector('#diary-slot-left');
        const slotRight = baseEl.querySelector('#diary-slot-right');

        if (direction === 'next') {
          const nextLeft = addDays(curLeft, 2);
          const nextRight = addDays(curRight, 2);

          leafEl.style.left = '50%';
          leafEl.style.width = '50%';
          leafEl.style.transformOrigin = 'left center';
          leafFront.innerHTML = renderDatePage(curRight, 'right', ctx.escapeHtml);
          leafBack.innerHTML = renderDatePage(nextLeft, 'left', ctx.escapeHtml);
          if (slotRight) slotRight.innerHTML = renderDatePage(nextRight, 'right', ctx.escapeHtml);

          return {
            targetDate: nextLeft,
            startAngle: 0,
            endAngle: -180,
            openedFromCover: false
          };
        } else {
          const prevLeft = addDays(curLeft, -2);
          const prevRight = addDays(curRight, -2);

          leafEl.style.left = '0';
          leafEl.style.width = '50%';
          leafEl.style.transformOrigin = 'right center';
          leafFront.innerHTML = renderDatePage(curLeft, 'left', ctx.escapeHtml);
          leafBack.innerHTML = renderDatePage(prevRight, 'right', ctx.escapeHtml);
          if (slotLeft) slotLeft.innerHTML = renderDatePage(prevLeft, 'left', ctx.escapeHtml);

          return {
            targetDate: prevRight,
            startAngle: 0,
            endAngle: 180,
            openedFromCover: false
          };
        }
      }

      // Mobile single-page book
      leafEl.style.left = '0';
      leafEl.style.width = '100%';
      leafEl.style.transformOrigin = 'left center';
      leafBack.innerHTML = '';

      if (direction === 'next') {
        const nextDate = addDays(state.currentDate, 1);
        leafFront.innerHTML = renderDatePage(state.currentDate, 'single', ctx.escapeHtml);
        baseEl.innerHTML = renderDatePage(nextDate, 'single', ctx.escapeHtml);
        return {
          targetDate: nextDate,
          startAngle: 0,
          endAngle: -180,
          openedFromCover: false
        };
      } else {
        const prevDate = addDays(state.currentDate, -1);
        leafFront.innerHTML = renderDatePage(prevDate, 'single', ctx.escapeHtml);
        baseEl.innerHTML = renderDatePage(state.currentDate, 'single', ctx.escapeHtml);
        return {
          targetDate: prevDate,
          startAngle: -180,
          endAngle: 0,
          openedFromCover: false
        };
      }
    }

    function animateFlip(direction) {
      if (state.isFlipping) return;
      if (state.showingCover && direction !== 'next') return;

      state.isFlipping = true;
      const plan = setupLeafForFlip(direction);
      playPageTurnSound();

      leafEl.style.display = 'block';
      leafEl.classList.remove('animating');
      leafEl.style.transform = `rotateY(${plan.startAngle}deg)`;
      leafShade.style.opacity = '0.32';
      leafEl.offsetWidth; // trigger reflow

      leafEl.classList.add('animating');
      leafEl.style.transform = `rotateY(${plan.endAngle}deg)`;

      let done = false;
      const complete = () => {
        if (done) return;
        done = true;
        finishFlip(plan.targetDate, plan.openedFromCover);
      };
      leafEl.addEventListener('transitionend', complete, { once: true });
      setTimeout(complete, 620);
    }

    // Buttons
    const prevBtn = container.querySelector('#diary-prev-btn');
    const nextBtn = container.querySelector('#diary-next-btn');
    if (prevBtn) prevBtn.addEventListener('click', () => animateFlip('prev'));
    if (nextBtn) nextBtn.addEventListener('click', () => animateFlip('next'));

    const openCoverBtn = container.querySelector('[data-diary-open-cover]');
    if (openCoverBtn) {
      openCoverBtn.addEventListener('click', () => animateFlip('next'));
    }

    // Keyboard navigation on desktop — ONLY when the Diary Book stage is actually mounted!
    if (state._keydownHandler) {
      window.removeEventListener('keydown', state._keydownHandler);
    }
    state._keydownHandler = (e) => {
      if (state.subView !== 'book') return;
      if (!document.getElementById('diary-book-stage')) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') animateFlip('next');
      else if (e.key === 'ArrowLeft') animateFlip('prev');
    };
    window.addEventListener('keydown', state._keydownHandler);

    // Interactive Swipe Drag & Outer Page-Edge Tap
    let dragActive = false;
    let dragDirection = null;
    let dragPlan = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastProgress = 0;
    let pointerId = null;

    stage.addEventListener('pointerdown', (e) => {
      if (state.isFlipping) return;
      if (e.target.closest('button, a, input, textarea')) return;
      startX = e.clientX;
      startY = e.clientY;
      startTime = Date.now();
      dragActive = false;
      dragDirection = null;
      dragPlan = null;
      lastProgress = 0;
      pointerId = e.pointerId;
    });

    stage.addEventListener('pointermove', (e) => {
      if (pointerId !== e.pointerId || state.isFlipping) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!dragActive) {
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
          pointerId = null;
          return;
        }
        if (Math.abs(dx) < 12) return;

        if (dx < 0) {
          dragDirection = 'next';
        } else if (dx > 0 && !state.showingCover) {
          dragDirection = 'prev';
        } else {
          return;
        }

        dragPlan = setupLeafForFlip(dragDirection);
        dragActive = true;
        leafEl.classList.remove('animating');
        leafEl.style.display = 'block';
        try {
          stage.setPointerCapture(e.pointerId);
        } catch (_) {}
      }

      const travelWidth = spread ? stage.clientWidth * 0.55 : stage.clientWidth || 320;
      const rawProgress = dragDirection === 'next' ? -dx / travelWidth : dx / travelWidth;
      lastProgress = Math.min(1, Math.max(0, rawProgress));

      const angle =
        dragPlan.startAngle + (dragPlan.endAngle - dragPlan.startAngle) * lastProgress;
      leafEl.style.transform = `rotateY(${angle}deg)`;
      leafShade.style.opacity = String(Math.sin(lastProgress * Math.PI) * 0.48);
    });

    function endPointer(e) {
      if (pointerId !== e.pointerId) return;
      pointerId = null;

      if (!dragActive) {
        const dx = Math.abs(e.clientX - startX);
        const dy = Math.abs(e.clientY - startY);
        const elapsed = Date.now() - startTime;
        if (dx < 10 && dy < 10 && elapsed < 350 && !state.showingCover) {
          const rect = stage.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / rect.width;
          if (relX > 0.85) animateFlip('next');
          else if (relX < 0.15) animateFlip('prev');
        }
        return;
      }

      dragActive = false;
      state.isFlipping = true;
      leafEl.classList.add('animating');

      const elapsed = Math.max(1, Date.now() - startTime);
      const isQuickFlick = lastProgress > 0.08 && elapsed < 240;
      const shouldTurn = lastProgress > 0.2 || isQuickFlick;

      if (shouldTurn) {
        playPageTurnSound();
        leafEl.style.transform = `rotateY(${dragPlan.endAngle}deg)`;
      } else {
        leafEl.style.transform = `rotateY(${dragPlan.startAngle}deg)`;
      }
      leafShade.style.opacity = '0';

      let done = false;
      const complete = () => {
        if (done) return;
        done = true;
        if (shouldTurn) {
          finishFlip(dragPlan.targetDate, dragPlan.openedFromCover);
        } else {
          state.isFlipping = false;
          ctx.rerender();
        }
      };
      leafEl.addEventListener('transitionend', complete, { once: true });
      setTimeout(complete, 600);
    }

    stage.addEventListener('pointerup', endPointer);
    stage.addEventListener('pointercancel', endPointer);
  }

  /* ---------- Public Module Interface ---------- */
  window.JonathanModules.diary = {
    async load(ctx) {
      injectStyles();
      state.entries = await ctx.db.getAll(ctx.STORES.DIARY_ENTRIES);
      state.bookmarks = loadBookmarks();
      indexEntries();
    },

    openDate(dateStr) {
      if (!dateStr) return;
      state.showingCover = false;
      state.subView = 'book';
      setCurrentDate(String(dateStr).slice(0, 10));
    },

    openWriteForm(dateStr = state.currentDate || toLocalDateStr()) {
      state.editingId = null;
      state.confirmDelete = false;
      state.draft = createDraft(dateStr);
      state.subView = 'write';
    },

    render(ctx) {
      injectStyles();
      indexEntries();

      const nav = `
        <div class="diary-nav-pills">
          <button type="button" class="diary-pill-btn ${state.subView === 'book' || state.subView === 'bookmarks' ? 'active' : ''}" data-diary-sub="book">📖 Diary</button>
          <button type="button" class="diary-pill-btn ${state.subView === 'calendar' ? 'active' : ''}" data-diary-sub="calendar">📅 Calendar</button>
          <button type="button" class="diary-pill-btn ${state.subView === 'search' ? 'active' : ''}" data-diary-sub="search">🔍 Search</button>
          <button type="button" class="diary-pill-btn ${state.subView === 'write' ? 'active' : ''}" data-diary-sub="write">✍️ Write</button>
        </div>
      `;

      let body = '';
      if (state.subView === 'calendar') body = renderCalendarView(ctx);
      else if (state.subView === 'search') body = renderSearchView(ctx);
      else if (state.subView === 'bookmarks') body = renderBookmarksView(ctx);
      else if (state.subView === 'write') body = renderWriteView(ctx);
      else body = renderBookView(ctx);

      return nav + body;
    },

    bindEvents(container, ctx) {
      // Responsive switch between single-page mobile and two-page desktop spread (guarded when Diary is mounted)
      if (state._resizeHandler) {
        window.removeEventListener('resize', state._resizeHandler);
      }
      state._resizeHandler = () => {
        if (
          state.subView === 'book' &&
          !state.showingCover &&
          document.getElementById('diary-book-stage') &&
          isSpreadMode() !== state._lastSpreadMode
        ) {
          ctx.rerender();
        }
      };
      window.addEventListener('resize', state._resizeHandler);

      // Top sub-view switcher
      container.querySelectorAll('[data-diary-sub]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.dataset.diarySub;
          if (next === 'write') {
            state.editingId = null;
            state.confirmDelete = false;
            state.draft = createDraft(state.currentDate || toLocalDateStr());
          }
          if (next === 'book') {
            state.showingCover = false;
          }
          state.subView = next;
          ctx.rerender();
        });
      });

      // Book view events
      if (state.subView === 'book') {
        attachBookFlipper(container, ctx);

        const toggleCoverBtn = container.querySelector('#diary-toggle-cover');
        if (toggleCoverBtn) {
          toggleCoverBtn.addEventListener('click', () => {
            state.showingCover = !state.showingCover;
            if (!state.showingCover) savePrefs();
            ctx.rerender();
          });
        }

        const todayBtn = container.querySelector('#diary-jump-today');
        if (todayBtn) {
          todayBtn.addEventListener('click', () => {
            state.showingCover = false;
            setCurrentDate(toLocalDateStr());
            playPageTurnSound();
            ctx.rerender();
          });
        }

        const bookmarksBtn = container.querySelector('#diary-open-bookmarks');
        if (bookmarksBtn) {
          bookmarksBtn.addEventListener('click', () => {
            state.subView = 'bookmarks';
            ctx.rerender();
          });
        }

        const soundBtn = container.querySelector('#diary-toggle-sound');
        if (soundBtn) {
          soundBtn.addEventListener('click', () => {
            state.soundEnabled = !state.soundEnabled;
            savePrefs();
            if (state.soundEnabled) playPageTurnSound();
            ctx.rerender();
          });
        }

        container.querySelectorAll('[data-toggle-bookmark]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const ds = btn.dataset.toggleBookmark;
            if (state.bookmarks.has(ds)) {
              state.bookmarks.delete(ds);
              ctx.showToast('Bookmark removed.');
            } else {
              state.bookmarks.add(ds);
              ctx.showToast('Page bookmarked!');
            }
            saveBookmarks();
            ctx.rerender();
          });
        });

        container.querySelectorAll('[data-diary-write-date]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.openWriteForm(btn.dataset.diaryWriteDate);
            ctx.rerender();
          });
        });

        container.querySelectorAll('[data-diary-edit]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const entry = state.entries.find((item) => item.id === btn.dataset.diaryEdit);
            if (!entry) return;
            state.editingId = entry.id;
            state.confirmDelete = false;
            state.draft = {
              date: entry.date,
              time: getEntryTime(entry) || toLocalTimeStr(),
              passage: entry.passage || '',
              message: entry.message || '',
              prayerNote: getEntryPrayer(entry),
              freeWriting: getEntryFreeWriting(entry),
              bookmarked: state.bookmarks.has(entry.date)
            };
            state.subView = 'write';
            ctx.rerender();
          });
        });
      }

      // Bookmarks view events
      if (state.subView === 'bookmarks') {
        const backBtn = container.querySelector('#bookmarks-back-btn');
        if (backBtn) {
          backBtn.addEventListener('click', () => {
            state.subView = 'book';
            ctx.rerender();
          });
        }
        container.querySelectorAll('[data-open-date]').forEach((card) => {
          card.addEventListener('click', () => {
            state.showingCover = false;
            setCurrentDate(card.dataset.openDate);
            state.subView = 'book';
            ctx.rerender();
          });
        });
      }

      // Calendar events
      if (state.subView === 'calendar') {
        const prevM = container.querySelector('#cal-prev-month');
        const nextM = container.querySelector('#cal-next-month');
        if (prevM) {
          prevM.addEventListener('click', () => {
            state.calMonth -= 1;
            if (state.calMonth < 0) {
              state.calMonth = 11;
              state.calYear -= 1;
            }
            ctx.rerender();
          });
        }
        if (nextM) {
          nextM.addEventListener('click', () => {
            state.calMonth += 1;
            if (state.calMonth > 11) {
              state.calMonth = 0;
              state.calYear += 1;
            }
            ctx.rerender();
          });
        }
        container.querySelectorAll('[data-cal-date]').forEach((cell) => {
          cell.addEventListener('click', () => {
            state.selectedCalDate = cell.dataset.calDate;
            ctx.rerender();
          });
        });
        container.querySelectorAll('[data-cal-open-book]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.showingCover = false;
            setCurrentDate(btn.dataset.calOpenBook);
            state.subView = 'book';
            playPageTurnSound();
            ctx.rerender();
          });
        });
        container.querySelectorAll('[data-diary-write-date]').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.openWriteForm(btn.dataset.diaryWriteDate);
            ctx.rerender();
          });
        });
      }

      // Search events (updates both match counter & results live)
      if (state.subView === 'search') {
        const bindSearchCards = (root) => {
          root.querySelectorAll('[data-open-date]').forEach((card) => {
            card.addEventListener('click', () => {
              state.showingCover = false;
              setCurrentDate(card.dataset.openDate);
              state.subView = 'book';
              ctx.rerender();
            });
          });
        };

        const input = container.querySelector('#diary-search-input');
        if (input) {
          input.addEventListener('input', () => {
            state.searchQuery = input.value;
            const resultsEl = container.querySelector('#diary-search-results');
            const countEl = container.querySelector('#diary-search-count');
            const temp = document.createElement('div');
            temp.innerHTML = renderSearchView(ctx);
            const freshCount = temp.querySelector('#diary-search-count');
            const freshResults = temp.querySelector('#diary-search-results');
            if (countEl && freshCount) {
              countEl.innerHTML = freshCount.innerHTML;
            }
            if (resultsEl && freshResults) {
              resultsEl.innerHTML = freshResults.innerHTML;
              bindSearchCards(resultsEl);
            }
          });
        }
        bindSearchCards(container);
      }

      // Write / Edit Form events
      if (state.subView === 'write') {
        const cancelBtn = container.querySelector('#diary-cancel-btn');
        if (cancelBtn) {
          cancelBtn.addEventListener('click', () => {
            state.editingId = null;
            state.confirmDelete = false;
            state.subView = 'book';
            ctx.rerender();
          });
        }

        const delBtn = container.querySelector('#diary-delete-btn');
        if (delBtn) {
          delBtn.addEventListener('click', () => {
            syncWriteDraftFromDom(container);
            state.confirmDelete = true;
            ctx.rerender();
          });
        }

        const confirmDel = container.querySelector('#diary-confirm-delete');
        if (confirmDel) {
          confirmDel.addEventListener('click', async () => {
            await ctx.db.delete(ctx.STORES.DIARY_ENTRIES, state.editingId);
            state.editingId = null;
            state.confirmDelete = false;
            await ctx.refreshData();
            state.subView = 'book';
            ctx.rerender();
            ctx.showToast('Diary entry deleted.');
          });
        }

        const form = container.querySelector('#diary-entry-form');
        if (form) {
          form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const date = container.querySelector('#diary-date').value || toLocalDateStr();
            const time = container.querySelector('#diary-time').value || toLocalTimeStr();
            const passage = container.querySelector('#diary-passage').value.trim();
            const message = container.querySelector('#diary-message').value.trim();
            const prayerNote = container.querySelector('#diary-prayer').value.trim();
            const freeWriting = container.querySelector('#diary-free-writing').value.trim();
            const bookmarked = Boolean(container.querySelector('#diary-bookmark-check')?.checked);

            if (!message) {
              ctx.showToast('Please write your thoughts or message.');
              return;
            }

            const existing = state.editingId
              ? state.entries.find((item) => item.id === state.editingId)
              : null;
            const nowIso = new Date().toISOString();

            const record = {
              id: existing ? existing.id : ctx.db.generateId('diary'),
              date,
              time,
              passage,
              message,
              prayerNote,
              freeWriting,
              createdAt: existing?.createdAt || nowIso,
              updatedAt: nowIso
            };

            await ctx.db.put(ctx.STORES.DIARY_ENTRIES, record);

            if (bookmarked) state.bookmarks.add(date);
            else state.bookmarks.delete(date);
            saveBookmarks();

            state.editingId = null;
            state.confirmDelete = false;
            state.showingCover = false;
            await ctx.refreshData();
            setCurrentDate(date);
            state.subView = 'book';
            ctx.rerender();
            ctx.showToast('Saved to your journal!');
          });
        }
      }
    }
  };
})();
