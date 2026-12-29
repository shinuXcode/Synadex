/* Synadex Showcase — Progressive Enhancement Interactive Demos (Zero deps, zero tracking) */
(() => {
  const root = document.documentElement;
  const saved = localStorage.getItem('synadex.showcase.theme');
  if (saved === 'light' || saved === 'dark') {
    root.setAttribute('data-theme', saved);
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
    root.setAttribute('data-theme', 'light');
  } else {
    root.setAttribute('data-theme', 'dark');
  }

  document.addEventListener('DOMContentLoaded', () => {
    // 1. Dynamic Light/Dark theme toggle (+ theme-color meta sync)
    const themeBtn = document.querySelector('[data-theme-toggle]');
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const syncLabel = () => {
      const cur = root.getAttribute('data-theme') || 'dark';
      if (themeBtn) themeBtn.textContent = cur === 'light' ? 'Dark Mode' : 'Light Mode';
      if (themeMeta) themeMeta.setAttribute('content', cur === 'light' ? '#f6f3ec' : '#0f0f0e');
    };
    syncLabel();
    themeBtn?.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      localStorage.setItem('synadex.showcase.theme', next);
      syncLabel();
    });

    // 2. Interactive 3D Hero Stack (respects reduced motion)
    const stage = document.querySelector('[data-hero-stage]');
    const stack = document.querySelector('[data-hero-stack]');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (stage && stack && !reduced) {
      stage.addEventListener('pointermove', (e) => {
        const rect = stage.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        stack.style.transform = `rotateX(${54 - ny * 18}deg) rotateZ(${-36 + nx * 24}deg)`;
      });
      stage.addEventListener('pointerleave', () => {
        stack.style.transform = 'rotateX(54deg) rotateZ(-36deg)';
      });
    }

    // 3. Interactive Dashboard Demo (exam-adaptive sample bars — clearly labeled demo)
    const dashSelect = document.querySelector('[data-dash-exam]');
    const dashBars = document.querySelector('[data-dash-bars]');
    const DASH_DATA = {
      'jee-main': [
        ['Physics', 72],
        ['Chemistry', 64],
        ['Mathematics', 58]
      ],
      'neet-ug': [
        ['Biology', 84],
        ['Physics', 61],
        ['Chemistry', 70]
      ],
      'cbse-12': [
        ['Physics', 78],
        ['Chemistry', 81],
        ['Mathematics', 74]
      ],
      'gate-cs': [
        ['Algorithms & DS', 69],
        ['OS & DBMS', 76]
      ]
    };
    const renderDash = (key) => {
      if (!dashBars) return;
      const rows = DASH_DATA[key] || DASH_DATA['jee-main'];
      dashBars.innerHTML = rows
        .map(
          ([label, pct]) =>
            `<div class="bar-row"><span>${label}</span><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><span class="mono">${pct}%</span></div>`
        )
        .join('');
    };
    if (dashSelect && dashBars) {
      renderDash(dashSelect.value);
      dashSelect.addEventListener('change', () => renderDash(dashSelect.value));
    }

    // 4. Interactive Focus Timer Demo
    const timerDisplay = document.querySelector('[data-focus-display]');
    const timerToggle = document.querySelector('[data-focus-toggle]');
    const timerReset = document.querySelector('[data-focus-reset]');
    const timerMode = document.querySelector('[data-focus-mode]');
    if (timerDisplay && timerToggle && timerReset) {
      let secs = 1500;
      let handle = null;
      const paint = () => {
        const m = String(Math.floor(secs / 60)).padStart(2, '0');
        const s = String(secs % 60).padStart(2, '0');
        timerDisplay.textContent = `${m}:${s}`;
      };
      const stop = () => {
        if (handle) clearInterval(handle);
        handle = null;
        timerToggle.textContent = 'Start Demo';
      };
      timerToggle.addEventListener('click', () => {
        if (handle) {
          stop();
          return;
        }
        timerToggle.textContent = 'Pause';
        handle = setInterval(() => {
          secs = Math.max(0, secs - 1);
          paint();
          if (secs === 0) stop();
        }, 1000);
      });
      timerReset.addEventListener('click', () => {
        stop();
        secs = Number(timerMode?.value || 1500);
        paint();
      });
      timerMode?.addEventListener('change', () => {
        stop();
        secs = Number(timerMode.value || 1500);
        paint();
      });
      paint();
    }

    // 5. Interactive Exam Filter (exams.html)
    const examFilter = document.querySelector('[data-exam-filter]');
    if (examFilter) {
      examFilter.addEventListener('change', () => {
        const val = examFilter.value;
        document.querySelectorAll('[data-exam-cat]').forEach((el) => {
          el.style.display = val === 'all' || el.getAttribute('data-exam-cat') === val ? '' : 'none';
        });
      });
    }

    // 6. Interactive Study Planner Demo (live count + Preview / Apply / Undo)
    const planChecks = Array.from(document.querySelectorAll('[data-planner-task]'));
    const planCount = document.querySelector('[data-planner-count]');
    const planBtn = document.querySelector('[data-planner-reschedule]');
    const planApply = document.querySelector('[data-planner-apply]');
    const planNote = document.querySelector('[data-planner-note]');
    const updatePlanCount = () => {
      if (!planCount) return;
      const done = planChecks.filter((c) => c.checked).length;
      planCount.textContent = `${done}/${planChecks.length} complete`;
    };
    planChecks.forEach((c) => c.addEventListener('change', updatePlanCount));
    updatePlanCount();
    let applied = false;
    planBtn?.addEventListener('click', () => {
      const remaining = planChecks.filter((c) => !c.checked).length;
      if (planNote) {
        planNote.textContent = remaining === 0
          ? 'All tasks completed — 0 overdue tasks need rescheduling.'
          : `Preview diff: ${remaining} pending task(s) shifted to tomorrow (Cancel leaves 0 DB rows touched inside the real app).`;
      }
      if (planApply) planApply.hidden = remaining === 0;
    });
    planApply?.addEventListener('click', () => {
      applied = !applied;
      planApply.textContent = applied ? 'Undo Preview' : 'Apply Preview';
      if (planNote) {
        planNote.textContent = applied
          ? 'Preview applied in memory only. Click Undo Preview to revert.'
          : 'Reverted preview — original schedule restored.';
      }
    });

    // 7. Interactive Knowledge Graph Node Inspector
    const kgInfo = document.querySelector('[data-kg-info]');
    document.querySelectorAll('[data-kg-node]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (kgInfo) kgInfo.textContent = btn.getAttribute('data-kg-node') || '';
      });
    });

    // 8. Device Compatibility & Download Platform Selectors
    const devSelect = document.querySelector('[data-device-select]');
    const devOut = document.querySelector('[data-device-out]');
    const DEV_INFO = {
      'chromium-desktop': 'Chromium Desktop (Chrome / Edge / Brave): Full SQLite WASM OPFS Worker + Dexie fallback + offline PWA.',
      'chromium-android': 'Chromium Android: Installable PWA with offline precache; native app-blocking requires Phase 11B.',
      'firefox-webkit': 'Firefox / Safari (WebKit): Core web app supported; automated cross-browser QA pass pending.',
      'low-ram': 'Low-Power / Offline Devices: 194.5 KB gzip core shell, lazy chunks, zero background tracking or WebGL requirements.'
    };
    if (devSelect && devOut) {
      devOut.textContent = DEV_INFO[devSelect.value] || DEV_INFO['chromium-desktop'];
      devSelect.addEventListener('change', () => {
        devOut.textContent = DEV_INFO[devSelect.value] || DEV_INFO['chromium-desktop'];
      });
    }

    const platSelect = document.querySelector('[data-platform-select]');
    const platOut = document.querySelector('[data-platform-out]');
    const PLAT_INFO = {
      web: 'Web / PWA (Chromium) — LIVE NOW. Verified on SQLite WASM OPFS + Dexie fallback, offline precache, WCAG 2.2 AA Light/Dark.',
      firefox: 'Firefox / WebKit — Compatible web core; automated cross-browser QA pass pending.',
      desktop: 'Desktop (Tauri v2: Win/Mac/Linux) — Deferred to Phase 11A (Rust toolchain absent on current build host).',
      android: 'Android (Capacitor + Kotlin Focus Shield) — Deferred to Phase 11B (Java/Android SDK absent on current build host).',
      ios: 'iOS (Capacitor + Screen Time API doc) — Deferred to Phase 11B (macOS/Xcode required).'
    };
    if (platSelect && platOut) {
      platOut.textContent = PLAT_INFO[platSelect.value] || PLAT_INFO.web;
      platSelect.addEventListener('change', () => {
        platOut.textContent = PLAT_INFO[platSelect.value] || PLAT_INFO.web;
      });
    }

    // 11. Subtle scroll-based storytelling reveal (respects reduced motion)
    const reveals = document.querySelectorAll('.reveal');
    if (reveals.length && !reduced && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      reveals.forEach((el) => io.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add('is-visible'));
    }

    // 9. Interactive Architecture Layer Explorer
    const archOut = document.querySelector('[data-arch-out]');
    document.querySelectorAll('[data-arch-layer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-arch-layer]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
        btn.setAttribute('aria-pressed', 'true');
        if (archOut) archOut.textContent = btn.getAttribute('data-arch-layer') || '';
      });
    });

    // 10. Integration Explorer filter
    const intFilter = document.querySelector('[data-integration-filter]');
    if (intFilter) {
      intFilter.addEventListener('change', () => {
        const val = intFilter.value;
        document.querySelectorAll('[data-int-status]').forEach((el) => {
          el.style.display = val === 'all' || el.getAttribute('data-int-status') === val ? '' : 'none';
        });
      });
    }
    // 12. Expandable debounced site search (zero backend, 18 static pages)
    const searchInput = document.querySelector('[data-site-search]');
    const searchBox = document.querySelector('[data-search-results]');
    const SITE_INDEX = [
      ['Home', './index.html', 'overview 3d hero dashboard timer'],
      ['Features', './features.html', '22 modules cbt fsrs pdf sync sims coding'],
      ['Supported Exams', './exams.html', 'jee neet cbse gate upsc ssc ibps rrb'],
      ['Focus Shield', './focus-shield.html', 'pomodoro pin lock distraction'],
      ['Download', './download.html', 'pwa chromium tauri capacitor android desktop'],
      ['AI Learning', './ai-learning.html', 'logic trainer 10 step multilingual ollama'],
      ['Snotee Bridge', './snotee.html', 'markdown ink external notes'],
      ['Synadex Connect', './connect.html', 'consent pairing revoke'],
      ['BYOC Storage', './byoc.html', 'webdav cloud conflict circuit breaker'],
      ['Privacy', './privacy.html', 'zero telemetry encryption aes gcm'],
      ['Docs', './docs.html', 'installation development api migration'],
      ['User Manual', './manual.html', 'offline help 20 topics'],
      ['Roadmap', './roadmap.html', 'phases p0 p10 p11'],
      ['Changelog', './changelog.html', 'v0.2.0-rc releases'],
      ['Open Source', './open-source.html', 'mit license sqlite dexie'],
      ['About', './about.html', 'mission honest principles'],
      ['FAQ', './faq.html', 'questions answers offline'],
      ['Contact', './contact.html', 'github issues maintainer']
    ];
    if (searchInput && searchBox) {
      let timer = null;
      searchInput.addEventListener('input', () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          const q = searchInput.value.trim().toLowerCase();
          if (!q) {
            searchBox.hidden = true;
            searchBox.innerHTML = '';
            return;
          }
          const hits = SITE_INDEX.filter(([t, , k]) => t.toLowerCase().includes(q) || k.includes(q)).slice(0, 6);
          searchBox.innerHTML = hits.length
            ? hits.map(([t, href]) => `<a href="${href}">${t}</a>`).join('')
            : '<div class="muted" style="padding:6px 8px;font-size:0.8rem">No matching pages.</div>';
          searchBox.hidden = false;
        }, 160);
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') searchBox.hidden = true;
      });
      document.addEventListener('click', (e) => {
        if (!searchBox.contains(e.target) && e.target !== searchInput) searchBox.hidden = true;
      });
    }
  });
})();
