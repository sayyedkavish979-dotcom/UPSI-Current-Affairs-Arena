(() => {
  "use strict";

  // ── Constants & Storage Keys ──
  const STORAGE_KEY = "upsiHubProgressV2";
  const THEME_KEY = "upsiArenaTheme";
  const VOICE_KEY = "upsiArenaVoice";
  const EXAM_DATE_KEY = "upsiArenaExamDate";
  const LANG_KEY = "upsiArenaLang";

  // ── Arena Registry (7 Modular Arenas — Hinglish/English names) ──
  const ARENAS = [
    {
      id: "moolvidhi",
      num: "Arena 1",
      icon: "⚖️",
      title: "Moolvidhi Arena",
      hindiTitle: "BNS, BNSS, BSA, IT Act, Traffic, Women/Child & Land Laws",
      desc: "BNS, BNSS, BSA, IT Act, Motor Vehicles, Women/Child & UP Land Laws with Hindi-English MCQs.",
      tags: ["BNS", "BNSS", "BSA", "IT Act", "Traffic", "Women/Child Laws", "Land Laws"],
      subTabs: null,
      filterBy: "section",
      defaultTimerMin: 15
    },
    {
      id: "polity",
      num: "Arena 2",
      icon: "🏛️",
      title: "Samvidhan & Polity Arena",
      hindiTitle: "Preamble, Rights, DPSP, Parliament, Judiciary & Amendments",
      desc: "Preamble, Fundamental Rights, DPSP, Parliament, President, Judiciary, Writs & Amendments.",
      tags: ["Constitutional Framework", "Fundamental Rights & DPSP", "Parliament & President", "Judiciary & Writs", "Panchayati Raj"],
      subTabs: null,
      filterBy: "section",
      defaultTimerMin: 12
    },
    {
      id: "history-up",
      num: "Arena 3",
      icon: "🏰",
      title: "History & UP Special Arena",
      hindiTitle: "Indian History | UP Special GK & Culture",
      desc: "Two internal sub-tabs: Indian History (Ancient to Freedom Struggle) & UP Special GK.",
      tags: ["History", "UP Special", "2 Sub-Tabs"],
      subTabs: ["History", "UP Special"],
      filterBy: "chapter",
      defaultTimerMin: 12
    },
    {
      id: "geography",
      num: "Arena 4",
      icon: "🗺️",
      title: "Geography Arena",
      hindiTitle: "Physical Geography, Rivers, Lakes, Soils, Monsoon & Parks",
      desc: "IST, Atmosphere, Indian Rivers, Lakes, Soils, Monsoon, National Parks & Mountain Passes.",
      tags: ["Physical Geography", "Indian Rivers & Lakes", "Climate & Soils", "National Parks"],
      subTabs: null,
      filterBy: "section",
      defaultTimerMin: 10
    },
    {
      id: "economy",
      num: "Arena 5",
      icon: "📈",
      title: "Economy Arena",
      hindiTitle: "RBI, Inflation, Budget, GST, Five-Year Plans & NABARD",
      desc: "RBI & Monetary Policy, CPI/Inflation, Budget, GST, Five-Year Plans, NITI Aayog & NABARD.",
      tags: ["Inflation & RBI", "Budget & Taxation", "Five-Year Plans & NITI", "Agriculture & Banking"],
      subTabs: null,
      filterBy: "section",
      defaultTimerMin: 10
    },
    {
      id: "science",
      num: "Arena 6",
      icon: "🔬",
      title: "General Science Arena",
      hindiTitle: "Physics | Chemistry | Biology Chapter-Wise Drills",
      desc: "Three internal sub-tabs: Physics, Chemistry & Biology — each with chapter-wise drills.",
      tags: ["Physics", "Chemistry", "Biology", "3 Sub-Tabs"],
      subTabs: ["Physics", "Chemistry", "Biology"],
      filterBy: "chapter",
      defaultTimerMin: 12
    },
    {
      id: "tests-pyq",
      num: "Arena 7",
      icon: "🎯",
      title: "Full Combine Test & PYQ Arena",
      hindiTitle: "Part A: 40Q / 40 Min Mock | Part B: All-Subject PYQ Vault",
      desc: "Part A: Full Combine Test MCQ (40Q / 40 min mock style) • Part B: All-Subject PYQ Only Vault.",
      tags: ["Part A: 40Q / 40 Min Mock", "Part B: All-Subject PYQ Vault"],
      subTabs: ["Combine Test", "PYQ Vault"],
      filterBy: "subject",
      isSpecial: true,
      defaultTimerMin: 40
    }
  ];

  const ARENA_MAP = Object.fromEntries(ARENAS.map((a) => [a.id, a]));
  const DATA_BANK = window.UPSI_DATA_BANK || {};

  // Flatten all items across all 7 modular data files
  function getAllItems() {
    const seen = new Set();
    const all = [];
    ARENAS.forEach((arena) => {
      const list = Array.isArray(DATA_BANK[arena.id]) ? DATA_BANK[arena.id] : [];
      list.forEach((item) => {
        if (item && item.id && !seen.has(item.id)) {
          seen.add(item.id);
          all.push(item);
        }
      });
    });
    return all;
  }

  function getItemById(id) {
    return getAllItems().find((it) => it.id === id) || null;
  }

  function getArenaOwnItems(arenaId) {
    return Array.isArray(DATA_BANK[arenaId]) ? DATA_BANK[arenaId] : [];
  }

  function getAllPYQItems() {
    return getAllItems().filter((item) => item.isPYQ === true);
  }

  // Build 40Q/40min Combined Mock Test: curated mock pool first, topped up evenly from Arenas 1–6
  function buildCombineTestPool() {
    const dedicated = getArenaOwnItems("tests-pyq").filter((it) => it.section === "Combine Test");
    const used = new Set(dedicated.map((it) => it.id));
    const pool = [...dedicated];
    const sourceArenas = ["moolvidhi", "polity", "history-up", "geography", "economy", "science"];
    const queues = sourceArenas.map((id) => getArenaOwnItems(id).filter((it) => !used.has(it.id)));

    let added = true;
    while (pool.length < 40 && added) {
      added = false;
      for (const q of queues) {
        if (pool.length >= 40) break;
        if (q.length > 0) {
          const next = q.shift();
          if (!used.has(next.id)) {
            used.add(next.id);
            pool.push(next);
            added = true;
          }
        }
      }
    }
    return pool;
  }

  // ── Progress Persistence ──
  const defaultProgress = () => ({
    attempted: 0,
    correct: 0,
    streak: 0,
    lastPracticeDate: "",
    wrongVault: [],
    readItems: [],
    answeredIds: {},
    completedArenas: [],
    sessions: {}
  });

  function sanitizeProgress(raw) {
    if (!raw || typeof raw !== "object") return defaultProgress();
    return {
      attempted: Math.max(0, Number(raw.attempted) || 0),
      correct: Math.max(0, Number(raw.correct) || 0),
      streak: Math.max(0, Number(raw.streak) || 0),
      lastPracticeDate: typeof raw.lastPracticeDate === "string" ? raw.lastPracticeDate : "",
      wrongVault: Array.isArray(raw.wrongVault) ? [...new Set(raw.wrongVault.filter((x) => typeof x === "string"))] : [],
      readItems: Array.isArray(raw.readItems) ? [...new Set(raw.readItems.filter((x) => typeof x === "string"))] : [],
      answeredIds: raw.answeredIds && typeof raw.answeredIds === "object" && !Array.isArray(raw.answeredIds) ? raw.answeredIds : {},
      completedArenas: Array.isArray(raw.completedArenas) ? [...new Set(raw.completedArenas.filter((x) => typeof x === "string"))] : [],
      sessions: raw.sessions && typeof raw.sessions === "object" && !Array.isArray(raw.sessions) ? raw.sessions : {}
    };
  }

  function loadProgress() {
    try {
      const v2 = localStorage.getItem(STORAGE_KEY);
      if (v2) return sanitizeProgress(JSON.parse(v2));
      // Migrate legacy v1 stats gently if present
      const v1 = localStorage.getItem("upsiArenaProgressV1");
      if (v1) return sanitizeProgress(JSON.parse(v1));
    } catch (_) {}
    return defaultProgress();
  }

  let progress = loadProgress();

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {}
  }

  // ── Shared Helpers ──
  const $ = (id) => document.getElementById(id);

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;"
    })[ch]);
  }

  function todayKey() {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  function updateStreak() {
    const today = todayKey();
    if (progress.lastPracticeDate === today) return;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const localYesterday = new Date(yesterday.getTime() - yesterday.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    progress.streak = progress.lastPracticeDate === localYesterday ? progress.streak + 1 : 1;
    progress.lastPracticeDate = today;
  }

  function showToast(message) {
    const toast = $("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 2500);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function arenaStats(arenaId) {
    let items = [];
    if (arenaId === "tests-pyq") {
      items = buildCombineTestPool();
    } else {
      items = getArenaOwnItems(arenaId);
    }
    const total = items.length;
    const solved = items.filter((it) => progress.answeredIds[it.id]).length;
    const wrong = items.filter((it) => progress.wrongVault.includes(it.id)).length;
    const autoDone = total > 0 && solved >= total;
    const isCompleted = progress.completedArenas.includes(arenaId) || autoDone;
    const hasResume = Object.keys(progress.sessions || {}).some(
      (k) => k.startsWith(arenaId + "::") && progress.sessions[k] && !progress.sessions[k].finished
    );
    const pct = total ? Math.round((solved / total) * 100) : 0;
    return { total, solved, wrong, pct, isCompleted, hasResume };
  }

  function toggleArenaComplete(arenaId) {
    const idx = progress.completedArenas.indexOf(arenaId);
    if (idx >= 0) {
      progress.completedArenas.splice(idx, 1);
      saveProgress();
      showToast("Arena marked as in-progress.");
      return false;
    } else {
      progress.completedArenas.push(arenaId);
      saveProgress();
      showToast("✓ Arena marked Completed!");
      return true;
    }
  }

  // ── Theme Toggle ──
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const theme = saved || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    document.documentElement.dataset.theme = theme;
    const btn = $("themeBtn");
    if (!btn) return;
    btn.textContent = theme === "light" ? "☀ Theme" : "☾ Theme";
    btn.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      localStorage.setItem(THEME_KEY, next);
      btn.textContent = next === "light" ? "☀ Theme" : "☾ Theme";
    });
  }

  // ── Editable Days-Only Countdown Chip ──
  function initCountdown() {
    const btn = $("countdown");
    if (!btn) return;
    let targetDate = localStorage.getItem(EXAM_DATE_KEY) || "2026-12-31";
    const update = () => {
      const target = new Date(targetDate + "T23:59:59");
      const diff = target.getTime() - Date.now();
      if (diff <= 0) {
        btn.textContent = "UPSI 2026 • Exam Day!";
        return;
      }
      const days = Math.ceil(diff / 86400000);
      btn.textContent = `UPSI 2026 • ${days} Day${days === 1 ? "" : "s"} Left`;
    };
    update();
    btn.addEventListener("click", () => {
      const chosen = prompt("Set your UPSI 2026 exam date (YYYY-MM-DD):", targetDate);
      if (!chosen) return;
      const parsed = new Date(chosen + "T00:00:00");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(chosen) || Number.isNaN(parsed.getTime())) {
        showToast("Enter a valid date: YYYY-MM-DD");
        return;
      }
      targetDate = chosen;
      localStorage.setItem(EXAM_DATE_KEY, chosen);
      update();
      showToast("Exam target date saved.");
    });
  }

  // ── Mouse-Drag + Arrow Category Scroller ──
  function initCategoryScroller(scroller, leftBtn, rightBtn) {
    if (!scroller) return;
    let dragging = false;
    let dragStart = 0;
    let scrollStart = 0;
    let moved = false;

    if (leftBtn) leftBtn.addEventListener("click", () => scroller.scrollBy({ left: -260, behavior: "smooth" }));
    if (rightBtn) rightBtn.addEventListener("click", () => scroller.scrollBy({ left: 260, behavior: "smooth" }));

    scroller.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        scroller.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    scroller.addEventListener("mousedown", (e) => {
      dragging = true;
      moved = false;
      dragStart = e.pageX;
      scrollStart = scroller.scrollLeft;
      scroller.classList.add("dragging");
    });

    scroller.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const dist = e.pageX - dragStart;
      if (Math.abs(dist) > 4) moved = true;
      scroller.scrollLeft = scrollStart - dist;
    });

    const stop = () => {
      dragging = false;
      scroller.classList.remove("dragging");
    };
    scroller.addEventListener("mouseup", stop);
    scroller.addEventListener("mouseleave", stop);

    scroller.addEventListener("click", (e) => {
      if (moved) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
  }

  // ── Female Hinglish Voice Engine (Pitch 1.05, Rate 0.98, Sentence Chunking) ──
  const voiceState = {
    speed: 0.98,
    pitch: 1.05,
    voiceName: localStorage.getItem(VOICE_KEY) || "",
    runId: 0,
    currentCard: null,
    isPlayingAll: false,
    playAllItems: [],
    playAllIndex: 0
  };

  const FEMALE_KEYWORDS = [
    "swara", "neerja", "heera", "kalpana", "google हिन्दी",
    "microsoft neerja", "microsoft swara", "female", "woman",
    "girl", "veena", "lekha", "kavya", "aditi", "natural", "neural"
  ];

  function voiceNameMatches(voice, keywords) {
    const hay = (voice.name + " " + voice.lang).toLowerCase();
    return keywords.some((kw) => hay.includes(kw.toLowerCase()));
  }

  function chooseVoice() {
    if (!("speechSynthesis" in window)) return null;
    const voices = speechSynthesis.getVoices();
    if (!voices.length) return null;
    const saved = voices.find((v) => v.name === voiceState.voiceName);
    if (saved) return saved;
    const indian = voices.filter((v) => /^hi-IN|^en-IN/i.test(v.lang));
    const indianFemale = indian.find((v) => voiceNameMatches(v, FEMALE_KEYWORDS));
    if (indianFemale) return indianFemale;
    if (indian[0]) return indian[0];
    const fallbackFemale = ["zira", "samantha", "google uk english female", "google us english"];
    return voices.find((v) => voiceNameMatches(v, fallbackFemale)) || voices[0];
  }

  function populateVoiceSelector(selectEl) {
    if (!selectEl || !("speechSynthesis" in window)) return;
    const voices = speechSynthesis.getVoices();
    if (!voices.length) {
      selectEl.innerHTML = '<option value="">Voices loading...</option>';
      return;
    }
    const recommended = chooseVoice();
    const extraFemale = [...FEMALE_KEYWORDS, "zira", "samantha"];
    selectEl.innerHTML = voices.map((v) => {
      const isRec = v === recommended;
      const isFem = voiceNameMatches(v, extraFemale);
      const label = (isRec ? "⭐ " : "") + (isFem ? "Female " : "") + v.name + " (" + v.lang + ")" + (isRec ? " — Recommended" : "");
      return `<option value="${escapeHtml(v.name)}">${escapeHtml(label)}</option>`;
    }).join("");
    const saved = voices.find((v) => v.name === voiceState.voiceName);
    selectEl.value = (saved || recommended)?.name || "";
    voiceState.voiceName = selectEl.value;
  }

  function initVoiceEngine() {
    const selectEl = $("voiceSelect");
    if (!("speechSynthesis" in window)) {
      if (selectEl) selectEl.innerHTML = '<option value="">Voice unavailable in this browser</option>';
      return;
    }
    if (selectEl) {
      speechSynthesis.onvoiceschanged = () => populateVoiceSelector(selectEl);
      populateVoiceSelector(selectEl);
      setTimeout(() => populateVoiceSelector(selectEl), 800);
      selectEl.addEventListener("change", () => {
        voiceState.voiceName = selectEl.value;
        localStorage.setItem(VOICE_KEY, voiceState.voiceName);
        showToast("Voice updated.");
      });
    }
    const speedEl = $("speedSelect");
    if (speedEl) {
      speedEl.addEventListener("change", () => {
        voiceState.speed = Number(speedEl.value) || 0.98;
        showToast("Voice speed: " + speedEl.options[speedEl.selectedIndex].text);
      });
    }
  }

  function splitTextIntoChunks(text) {
    const cleanText = String(text || "").trim();
    if (!cleanText) return [];
    const sentences = cleanText.match(/[^.!?।]+(?:[.!?।]+|$)/g) || [cleanText];
    const chunks = [];
    let current = "";
    sentences.forEach((sentence) => {
      const clean = sentence.trim();
      if (!clean) return;
      if (current && (current + " " + clean).length > 180) {
        chunks.push(current);
        current = "";
      }
      if (clean.length <= 180) {
        current = current ? current + " " + clean : clean;
      } else {
        clean.split(/\s+/).forEach((word) => {
          if (current && (current + " " + word).length > 180) {
            chunks.push(current);
            current = "";
          }
          current = current ? current + " " + word : word;
        });
      }
    });
    if (current) chunks.push(current);
    return chunks;
  }

  function stopSpeech() {
    voiceState.isPlayingAll = false;
    voiceState.runId++;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    document.querySelectorAll(".news-card.reading").forEach((c) => c.classList.remove("reading"));
    voiceState.currentCard = null;
  }

  function speak(text, onEnd, cardId) {
    if (!("speechSynthesis" in window)) {
      showToast("Voice engine is not supported in this browser.");
      return;
    }
    speechSynthesis.cancel();
    const runId = ++voiceState.runId;
    const chunks = splitTextIntoChunks(text);
    if (!chunks.length) {
      onEnd?.();
      return;
    }
    let idx = 0;
    document.querySelectorAll(".news-card.reading").forEach((c) => c.classList.remove("reading"));
    if (cardId) {
      const card = $("brief-" + cardId);
      if (card) {
        card.classList.add("reading");
        voiceState.currentCard = card;
        card.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
    const nextChunk = () => {
      if (runId !== voiceState.runId || idx >= chunks.length) {
        if (runId === voiceState.runId) onEnd?.();
        return;
      }
      const utt = new SpeechSynthesisUtterance(chunks[idx++]);
      const voice = chooseVoice();
      if (voice) utt.voice = voice;
      utt.lang = voice?.lang || "en-IN";
      utt.rate = voiceState.speed;
      utt.pitch = voiceState.pitch; // 1.05 female Hinglish pitch
      utt.onend = nextChunk;
      utt.onerror = () => {
        if (runId === voiceState.runId) {
          document.querySelectorAll(".news-card.reading").forEach((c) => c.classList.remove("reading"));
          showToast("Voice playback stopped.");
        }
      };
      speechSynthesis.speak(utt);
    };
    nextChunk();
  }

  // ── Backup Utilities (Export / Import / Reset) ──
  function initBackupUtilities(onRefresh) {
    const expBtn = $("exportBtn");
    const impBtn = $("importBtn");
    const impFile = $("importFile");
    const resetBtn = $("resetBtn");

    if (expBtn) {
      expBtn.addEventListener("click", () => {
        const payload = {
          version: 2,
          exportedAt: new Date().toISOString(),
          examDate: localStorage.getItem(EXAM_DATE_KEY) || "2026-12-31",
          progress
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `upsi-2026-hub-backup-${todayKey()}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast("Backup JSON exported.");
      });
    }

    if (impBtn && impFile) {
      impBtn.addEventListener("click", () => impFile.click());
      impFile.addEventListener("change", () => {
        const file = impFile.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            const imported = parsed && parsed.progress ? parsed.progress : parsed;
            if (!imported || typeof imported !== "object") throw new Error("Invalid");
            progress = sanitizeProgress(imported);
            if (parsed.examDate && /^\d{4}-\d{2}-\d{2}$/.test(parsed.examDate)) {
              localStorage.setItem(EXAM_DATE_KEY, parsed.examDate);
            }
            saveProgress();
            onRefresh?.();
            showToast("Backup imported successfully!");
          } catch (_) {
            showToast("Invalid backup JSON file.");
          }
        };
        reader.readAsText(file);
        impFile.value = "";
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (!confirm("Reset ALL attempts, accuracy, streak, Red Zone, saved sessions, and completion ticks?")) return;
        progress = defaultProgress();
        saveProgress();
        onRefresh?.();
        showToast("All progress reset.");
      });
    }
  }

  // ── PAGE 1: MASTER HUB DASHBOARD (index.html) ──
  function initHubPage() {
    const grid = $("arenasGrid");
    if (!grid) return;

    function renderHub() {
      const allItems = getAllItems();
      const totalUnique = allItems.length;
      const solvedUnique = allItems.filter((it) => progress.answeredIds[it.id]).length;
      const accuracy = progress.attempted ? Math.round((progress.correct / progress.attempted) * 100) : 0;
      const pyqCount = getAllPYQItems().length;
      const completedCount = ARENAS.filter((a) => arenaStats(a.id).isCompleted).length;
      const overallPct = totalUnique ? Math.round((solvedUnique / totalUnique) * 100) : 0;

      $("attemptedStat").textContent = progress.attempted;
      $("accuracyStat").textContent = accuracy + "%";
      $("streakStat").textContent = progress.streak;
      $("vaultStat").textContent = progress.wrongVault.length;
      $("completedCountStat").textContent = `${completedCount} / ${ARENAS.length}`;
      $("overallPctLabel").textContent = `${solvedUnique} / ${totalUnique} Unique Qs (${overallPct}%) • ${pyqCount} PYQs`;

      const fill = $("overallProgressFill");
      if (fill) {
        fill.style.width = overallPct + "%";
        fill.classList.toggle("full-green", completedCount === ARENAS.length);
      }

      grid.innerHTML = ARENAS.map((arena) => {
        const st = arenaStats(arena.id);
        const cardClass = `arena-card${arena.isSpecial ? " is-special" : ""}${st.isCompleted ? " completed" : ""}`;
        const metaRight = arena.id === "tests-pyq"
          ? `40Q Mock • ${pyqCount} PYQs`
          : `${st.solved}/${st.total} Qs (${st.pct}%)`;
        const tagsHtml = arena.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("");

        return `
          <article class="${cardClass}" data-arena-card="${escapeHtml(arena.id)}">
            <div class="arena-card-top">
              <div class="arena-icon-wrap">
                <div class="arena-icon" aria-hidden="true">${arena.icon}</div>
                <div>
                  <div class="arena-num">${escapeHtml(arena.num)}${st.isCompleted ? " • COMPLETED" : ""}</div>
                  <h3>${escapeHtml(arena.title)}</h3>
                  <small class="arena-subtext" style="color:var(--muted);font-weight:700;font-size:.76rem">${escapeHtml(arena.hindiTitle)}</small>
                </div>
              </div>
              <button
                type="button"
                class="complete-tick-btn ${st.isCompleted ? "checked" : ""}"
                data-toggle-arena="${escapeHtml(arena.id)}"
                title="${st.isCompleted ? "Completed! Click to unmark" : "Mark Arena Completed"}"
                aria-label="Toggle completion for ${escapeHtml(arena.title)}"
              >✓</button>
            </div>
            <p class="arena-desc">${escapeHtml(arena.desc)}</p>
            <div class="arena-tags">${tagsHtml}</div>
            <div class="progress-track" style="height:8px">
              <div class="progress-fill ${st.isCompleted ? "full-green" : ""}" style="width:${st.isCompleted ? 100 : st.pct}%"></div>
            </div>
            <div class="arena-meta">
              <span>${st.wrong > 0 ? `🔴 ${st.wrong} in Red Zone` : "✓ Red Zone Clear"}</span>
              <span>${st.hasResume ? '<span class="resume-chip">⏯ Resume Available</span>' : escapeHtml(metaRight)}</span>
            </div>
            <div class="arena-footer">
              <a class="btn ${st.isCompleted ? "success" : "primary"}" href="./arena.html?arena=${encodeURIComponent(arena.id)}">
                ${st.hasResume ? "⏯ Resume Arena" : st.isCompleted ? "✓ Revise Arena" : "Enter Arena →"}
              </a>
              <a class="btn" href="./arena.html?arena=${encodeURIComponent(arena.id)}&mode=listen">
                🎧 Listen
              </a>
            </div>
          </article>
        `;
      }).join("");
    }

    grid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-toggle-arena]");
      if (!btn) return;
      toggleArenaComplete(btn.dataset.toggleArena);
      renderHub();
    });

    initBackupUtilities(renderHub);
    renderHub();
  }

  // ── PAGE 2: UNIVERSAL ARENA ENGINE (arena.html) ──
  function initArenaPage() {
    const root = $("arenaApp");
    if (!root) return;

    const params = new URLSearchParams(location.search);
    const requestedId = params.get("arena") || "moolvidhi";
    const arena = ARENA_MAP[requestedId] || ARENA_MAP.moolvidhi;
    const initialMode = ["listen", "practice", "notes", "redzone"].includes(params.get("mode")) ? params.get("mode") : "listen";

    // Arena-specific state
    const state = {
      subTab: arena.subTabs ? arena.subTabs[0] : null,
      filter: "All",
      mode: initialMode,
      language: localStorage.getItem(LANG_KEY) || "Both",
      redZoneScope: "arena", // "arena" | "all"
      quizActive: false,
      sessionKey: "",
      session: null,
      timerInterval: null,
      timerMinSetting: arena.defaultTimerMin || 10,
      timerEnabled: true,
      shuffleEnabled: false
    };

    // Update Hero Header for active Arena
    document.title = `${arena.title} — UPSI 2026 GS & Law Hub`;
    $("arenaEyebrow").textContent = `${arena.num} • UPSI 2026 Hub`;
    $("arenaTitle").textContent = `${arena.icon} ${arena.title}`;
    $("arenaSubtitle").textContent = arena.hindiTitle;

    // Session key uniquely identifies the current view pool for Resume
    function currentSessionKey() {
      return `${arena.id}::${state.subTab || "main"}::${state.filter}`;
    }

    // Return the active pool of items based on arena, subTab, and filter chip
    function getSubTabBaseItems() {
      if (arena.id === "tests-pyq") {
        if (state.subTab === "Combine Test") {
          return buildCombineTestPool();
        }
        return getAllPYQItems();
      }
      const own = getArenaOwnItems(arena.id);
      if (arena.subTabs && state.subTab) {
        return own.filter((it) => it.section === state.subTab);
      }
      return own;
    }

    function getFilterValues() {
      const base = getSubTabBaseItems();
      if (arena.id === "tests-pyq" && state.subTab === "PYQ Vault") {
        const subjects = [...new Set(base.map((it) => it.arena))];
        return ["All", ...subjects];
      }
      if (arena.id === "tests-pyq" && state.subTab === "Combine Test") {
        return ["All", ...new Set(base.map((it) => it.arena))];
      }
      const field = arena.filterBy === "chapter" ? "chapter" : "section";
      return ["All", ...new Set(base.map((it) => it[field]).filter(Boolean))];
    }

    function prettyFilterLabel(val) {
      if (val === "All") return "All Topics";
      if (ARENA_MAP[val]) return ARENA_MAP[val].title;
      return val;
    }

    function getFilteredItems() {
      const base = getSubTabBaseItems();
      if (state.filter === "All") return base;
      if (arena.id === "tests-pyq") {
        return base.filter((it) => it.arena === state.filter);
      }
      const field = arena.filterBy === "chapter" ? "chapter" : "section";
      return base.filter((it) => it[field] === state.filter);
    }

    function getRedZoneItems() {
      const allWrong = progress.wrongVault.map(getItemById).filter(Boolean);
      if (state.redZoneScope === "all" || arena.id === "tests-pyq") return allWrong;
      return allWrong.filter((it) => it.arena === arena.id);
    }

    // ── Header Stats & Completion Tick ──
    function renderArenaHeaderStats() {
      const st = arenaStats(arena.id);
      const accuracy = progress.attempted ? Math.round((progress.correct / progress.attempted) * 100) : 0;
      $("attemptedStat").textContent = `${st.solved}/${st.total}`;
      $("accuracyStat").textContent = accuracy + "%";
      $("streakStat").textContent = progress.streak;
      $("vaultStat").textContent = progress.wrongVault.length;

      const tickBtn = $("arenaCompleteBtn");
      if (tickBtn) {
        tickBtn.classList.toggle("success", st.isCompleted);
        tickBtn.classList.toggle("primary", !st.isCompleted);
        tickBtn.textContent = st.isCompleted ? "✓ Completed!" : "○ Mark Arena Completed";
      }
      const banner = $("arenaHeroCompleteBadge");
      if (banner) banner.classList.toggle("hidden", !st.isCompleted);

      const rzBadge = $("redZoneTabCount");
      if (rzBadge) rzBadge.textContent = `${getRedZoneItems().length} Wrong`;
    }

    // ── Sub-Tabs (History|UP Special, Physics|Chemistry|Biology, Combine Test|PYQ Vault) ──
    function renderSubTabs() {
      const container = $("subTabsContainer");
      if (!container) return;
      if (!arena.subTabs || !arena.subTabs.length) {
        container.classList.add("hidden");
        return;
      }
      container.classList.remove("hidden");
      container.innerHTML = arena.subTabs.map((tabName) => {
        let count = 0;
        if (arena.id === "tests-pyq") {
          count = tabName === "Combine Test" ? buildCombineTestPool().length : getAllPYQItems().length;
        } else {
          count = getArenaOwnItems(arena.id).filter((it) => it.section === tabName).length;
        }
        const label = tabName === "Combine Test"
          ? "Part A: Full Combine Test"
          : tabName === "PYQ Vault"
            ? "Part B: PYQ Only Vault"
            : tabName;
        return `<button type="button" class="subtab ${state.subTab === tabName ? "active" : ""}" data-subtab="${escapeHtml(tabName)}">
          ${escapeHtml(label)} <span class="sub-count">(${count})</span>
        </button>`;
      }).join("");
    }

    // ── Filter Chips Scroller ──
    function renderFilterChips() {
      const label = $("filterSectionLabel");
      if (label) {
        label.textContent = arena.id === "tests-pyq"
          ? "FILTER BY SUBJECT"
          : arena.filterBy === "chapter"
            ? `${state.subTab.toUpperCase()} • CHAPTERS`
            : "SECTIONS / TOPICS";
      }
      const vals = getFilterValues();
      if (!vals.includes(state.filter)) state.filter = "All";
      const base = getSubTabBaseItems();

      $("categoryChips").innerHTML = vals.map((val) => {
        const subset = val === "All"
          ? base
          : arena.id === "tests-pyq"
            ? base.filter((it) => it.arena === val)
            : base.filter((it) => it[arena.filterBy === "chapter" ? "chapter" : "section"] === val);
        const solvedCount = subset.filter((it) => progress.answeredIds[it.id]).length;
        const done = subset.length > 0 && solvedCount >= subset.length;
        return `<button type="button" class="chip ${state.filter === val ? "active" : ""} ${done ? "completed" : ""}" data-filter="${escapeHtml(val)}">
          ${done ? "✓ " : ""}${escapeHtml(prettyFilterLabel(val))} (${subset.length})
        </button>`;
      }).join("");
    }

    // ── Mode Switcher ──
    function setMode(mode) {
      state.mode = mode;
      if (mode !== "listen") stopSpeech();
      document.querySelectorAll(".tab[data-mode]").forEach((btn) => {
        const active = btn.dataset.mode === mode;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      ["listen", "practice", "notes", "redzone"].forEach((view) => {
        const el = $(view + "View");
        if (el) el.classList.toggle("active", view === mode);
      });
      renderCurrentMode();
    }

  // ── Bilingual Field Accessors (with fallback for single-language items) ──
  function getBi(item, base) {
    const en = item[base + "_en"] || item[base] || "";
    const hi = item[base + "_hi"] || item[base] || en;
    return { en: en || hi, hi: hi || en };
  }

  function getOptionPair(item, idx) {
    const en = (Array.isArray(item.options) && item.options[idx]) ? String(item.options[idx]) : "";
    const hi = (Array.isArray(item.options_hi) && item.options_hi[idx]) ? String(item.options_hi[idx]) : en;
    return { en: en || hi, hi: hi || en };
  }

  function renderBiTextHtml(en, hi, lang) {
    const same = en.trim() === hi.trim();
    if (same) {
      return `<span class="bi-en">${escapeHtml(en)}</span>`;
    }
    return `
      <span class="bi-en ${lang === "HI" ? "hidden" : ""}">${escapeHtml(en)}</span>
      <span class="bi-hi ${lang === "EN" ? "hidden" : ""}">${escapeHtml(hi)}</span>
    `;
  }

  function renderOptionTextHtml(en, hi, lang) {
    const same = en.trim() === hi.trim();
    if (same) {
      return `<span class="opt-same">${escapeHtml(en)}</span>`;
    }
    return `
      <span class="opt-en ${lang === "HI" ? "hidden" : ""}">${escapeHtml(en)}</span>
      <span class="opt-sep ${lang !== "Both" ? "hidden" : ""}">/</span>
      <span class="opt-hi ${lang === "EN" ? "hidden" : ""}">${escapeHtml(hi)}</span>
    `;
  }

  function applyLanguageUI(lang) {
    document.querySelectorAll("[data-lang]").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === lang);
    });
    document.querySelectorAll(".question-en, .bi-en, .opt-en").forEach((el) => {
      el.classList.toggle("hidden", lang === "HI");
    });
    document.querySelectorAll(".question-hi, .bi-hi, .opt-hi").forEach((el) => {
      el.classList.toggle("hidden", lang === "EN");
    });
    document.querySelectorAll(".opt-sep").forEach((el) => {
      el.classList.toggle("hidden", lang !== "Both");
    });
  }

  // ── Mode 1: Listen Briefing ──
    function renderListen() {
      const items = getFilteredItems();
      $("listenCount").textContent = `${items.length} briefing item${items.length === 1 ? "" : "s"}`;
      const list = $("newsList");
      if (!items.length) {
        list.innerHTML = '<div class="empty">No briefing items match this filter.</div>';
        return;
      }
      list.innerHTML = items.map((item) => {
        const isDone = progress.readItems.includes(item.id) || Boolean(progress.answeredIds[item.id]);
        return `
          <article class="news-card ${isDone ? "completed" : ""}" id="brief-${escapeHtml(item.id)}" data-id="${escapeHtml(item.id)}">
            <div class="meta">
              <span class="badge section-tag">${escapeHtml(item.section)}</span>
              <span class="badge">${escapeHtml(item.chapter)}</span>
              ${item.isPYQ ? `<span class="badge pyq">PYQ • ${escapeHtml(item.pyqYear || "UPSI")}</span>` : ""}
              ${isDone ? '<span class="badge done-badge">✓ Done</span>' : ""}
              <span class="speaking-indicator">● Speaking...</span>
            </div>
            <h3>${renderBiTextHtml(item.q_en || item.q_hi || "", item.q_hi || item.q_en || "", state.language)}</h3>
            <p class="briefing">${escapeHtml(item.voiceHinglish)}</p>
            <div class="card-actions">
              <button class="btn small primary" type="button" data-play="${escapeHtml(item.id)}">▶ Play This</button>
              <button class="btn small" type="button" data-mark-read="${escapeHtml(item.id)}">${progress.readItems.includes(item.id) ? "✓ Listened" : "○ Mark Read"}</button>
            </div>
          </article>
        `;
      }).join("");
    }

    // ── Timer Helpers ──
    function stopTimer() {
      if (state.timerInterval) {
        clearInterval(state.timerInterval);
        state.timerInterval = null;
      }
    }

    function startTimer() {
      stopTimer();
      if (!state.session || !state.session.timerEnabled || state.session.finished) return;
      state.timerInterval = setInterval(() => {
        if (!state.session || state.session.finished) {
          stopTimer();
          return;
        }
        state.session.remainingSec = Math.max(0, state.session.remainingSec - 1);
        const timerEl = $("quizTimerDisplay");
        if (timerEl) {
          timerEl.textContent = `⏱ ${formatTime(state.session.remainingSec)}`;
          timerEl.classList.toggle("urgent", state.session.remainingSec <= 60);
        }
        if (state.session.remainingSec % 5 === 0) {
          progress.sessions[state.sessionKey] = state.session;
          saveProgress();
        }
        if (state.session.remainingSec <= 0) {
          stopTimer();
          finishQuizSession(true);
        }
      }, 1000);
    }

    function finishQuizSession(autoSubmitted = false) {
      if (!state.session) return;
      stopTimer();
      state.session.finished = true;
      progress.sessions[state.sessionKey] = state.session;

      // Auto-complete arena if user solved every question in the arena
      const st = arenaStats(arena.id);
      if (st.total > 0 && st.solved >= st.total && !progress.completedArenas.includes(arena.id)) {
        progress.completedArenas.push(arena.id);
      }
      saveProgress();
      renderArenaHeaderStats();
      renderPractice();
      showToast(autoSubmitted ? "Time's up! Quiz submitted." : "Session completed & saved!");
    }

    function startNewQuizSession() {
      let items = [...getFilteredItems()];
      if (!items.length) return showToast("No questions in this selection.");
      if (state.shuffleEnabled) {
        for (let i = items.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [items[i], items[j]] = [items[j], items[i]];
        }
      }
      const isCombine = arena.id === "tests-pyq" && state.subTab === "Combine Test";
      const totalSec = isCombine ? 40 * 60 : state.timerMinSetting * 60;
      const timerEnabled = isCombine ? true : state.timerEnabled && state.timerMinSetting > 0;

      state.sessionKey = currentSessionKey();
      state.session = {
        itemIds: items.map((it) => it.id),
        answers: {},
        currentIndex: 0,
        remainingSec: totalSec,
        totalSec,
        timerEnabled,
        startedAt: Date.now(),
        finished: false
      };
      progress.sessions[state.sessionKey] = state.session;
      saveProgress();
      state.quizActive = true;
      renderPractice();
      startTimer();
      $("practiceView").scrollIntoView({ behavior: "smooth" });
    }

    function resumeSavedSession() {
      const key = currentSessionKey();
      const saved = progress.sessions[key];
      if (!saved || !Array.isArray(saved.itemIds) || !saved.itemIds.length) return startNewQuizSession();
      state.sessionKey = key;
      state.session = saved;
      state.quizActive = true;
      renderPractice();
      if (!saved.finished && saved.timerEnabled) startTimer();
      showToast("Resumed your saved quiz session!");
    }

    function discardSavedSession() {
      const key = currentSessionKey();
      delete progress.sessions[key];
      saveProgress();
      state.session = null;
      state.quizActive = false;
      stopTimer();
      renderPractice();
      showToast("Saved session cleared.");
    }

    // ── Shared Bilingual Quiz Card HTML ──
    function renderQuizCardHtml(item, idx, savedAns, isRedZone = false) {
      const answered = savedAns !== undefined && savedAns !== null;
      const wasCorrect = answered && savedAns === item.answerIndex;
      const cardClasses = ["quiz-card"];
      if (answered) cardClasses.push(wasCorrect ? "is-correct" : "is-wrong");

      const note = getBi(item, "note");
      const exp = getBi(item, "explanation");
      const trick = getBi(item, "trick");

      return `
        <article class="${cardClasses.join(" ")}" data-id="${escapeHtml(item.id)}" ${answered ? 'data-answered="true"' : ""}>
          <div class="quiz-head">
            <div class="meta">
              <span class="quiz-number">${isRedZone ? "🔴 RED ZONE" : "Q"} ${idx + 1}</span>
              <span class="badge section-tag">${escapeHtml(item.section)}</span>
              ${item.isPYQ ? `<span class="badge pyq">${escapeHtml(item.pyqYear || "PYQ")}</span>` : ""}
            </div>
            <div class="lang-toggle" aria-label="Question language">
              <button type="button" class="${state.language === "Both" ? "active" : ""}" data-lang="Both">Both</button>
              <button type="button" class="${state.language === "HI" ? "active" : ""}" data-lang="HI">HI</button>
              <button type="button" class="${state.language === "EN" ? "active" : ""}" data-lang="EN">EN</button>
            </div>
          </div>
          <p class="question-en ${state.language === "HI" ? "hidden" : ""}">${escapeHtml(item.q_en || item.q_hi || "")}</p>
          <p class="question-hi ${state.language === "EN" ? "hidden" : ""}">${escapeHtml(item.q_hi || item.q_en || "")}</p>
          <div class="options">
            ${item.options.map((_, optIdx) => {
              const pair = getOptionPair(item, optIdx);
              let cls = "option";
              if (answered) {
                if (optIdx === item.answerIndex) cls += " correct";
                else if (optIdx === savedAns && !wasCorrect) cls += " wrong";
              }
              return `<button class="${cls}" type="button" ${answered ? "disabled" : ""} data-answer="${optIdx}" data-id="${escapeHtml(item.id)}" data-zone="${isRedZone ? "redzone" : "practice"}">${String.fromCharCode(65 + optIdx)}. ${renderOptionTextHtml(pair.en, pair.hi, state.language)}</button>`;
            }).join("")}
          </div>
          <div class="feedback ${answered ? "show" : ""}">
            ${(note.en || note.hi) ? `<div class="bi-block"><strong>📌 Quick Note:</strong> ${renderBiTextHtml(note.en, note.hi, state.language)}</div>` : ""}
            <div class="bi-block"><strong>Explanation:</strong> ${renderBiTextHtml(exp.en, exp.hi, state.language)}</div>
            <div class="bi-block trick-line"><strong>⚡ Memory Trick:</strong> ${renderBiTextHtml(trick.en, trick.hi, state.language)}</div>
            <button class="btn small" type="button" data-read="${escapeHtml(item.id)}">🔊 Read Explanation</button>
          </div>
        </article>
      `;
    }

    // ── Mode 2: Practice (Start Gate → Timer + Quiz + Resume + Completion Tick) ──
    function renderPractice() {
      const container = $("practiceContainer");
      const items = getFilteredItems();
      const key = currentSessionKey();
      const savedSession = progress.sessions[key];
      const isCombine = arena.id === "tests-pyq" && state.subTab === "Combine Test";
      $("practiceCount").textContent = isCombine
        ? `${items.length} Questions • 40 Min Mock`
        : `${items.length} question${items.length === 1 ? "" : "s"}`;

      if (!items.length) {
        container.innerHTML = '<div class="empty">No MCQs available for this filter.</div>';
        return;
      }

      // If user hasn't clicked Start yet, show the START GATE
      if (!state.quizActive) {
        stopTimer();
        const hasResume = savedSession && !savedSession.finished && Object.keys(savedSession.answers || {}).length > 0;
        const solvedInScope = items.filter((it) => progress.answeredIds[it.id]).length;
        const gateTimerLabel = isCombine ? "40:00 Min" : (state.timerEnabled && state.timerMinSetting > 0 ? `${state.timerMinSetting}:00 Min` : "Untimed");

        let resumeHtml = "";
        if (hasResume) {
          const doneCount = Object.keys(savedSession.answers).length;
          resumeHtml = `
            <div class="resume-banner">
              <div>
                <strong>⏯ Unfinished Session Found</strong>
                <small>${doneCount} / ${savedSession.itemIds.length} answered${savedSession.timerEnabled ? ` • ${formatTime(savedSession.remainingSec)} left` : ""}</small>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn primary small" type="button" id="resumeSessionBtn">Resume Session</button>
                <button class="btn ghost-danger small" type="button" id="discardSessionBtn">Discard</button>
              </div>
            </div>
          `;
        }

        container.innerHTML = `
          ${resumeHtml}
          <div class="start-gate">
            <div class="eyebrow">${escapeHtml(arena.num)} • START GATE</div>
            <h3>${isCombine ? "Full Combine Mock Test (40Q / 40 Min)" : `${escapeHtml(state.subTab || arena.title)} — ${escapeHtml(prettyFilterLabel(state.filter))}`}</h3>
            <p>${isCombine
              ? "UPSI 2026 mock-style combined paper: dedicated mock questions topped up evenly from Moolvidhi, Polity, History-UP, Geography, Economy & General Science."
              : "Listen to the briefing first, then enter the Start Gate. Every wrong answer automatically goes to your Red Zone for targeted revision."}</p>
            <div class="gate-stats">
              <div class="gate-pill"><strong>${items.length}</strong><span>Questions</span></div>
              <div class="gate-pill"><strong>${gateTimerLabel}</strong><span>Timer Mode</span></div>
              <div class="gate-pill"><strong>${solvedInScope}/${items.length}</strong><span>Previously Solved</span></div>
            </div>
            ${!isCombine ? `
              <div class="gate-options">
                <label class="gate-toggle">
                  <input type="checkbox" id="gateTimerToggle" ${state.timerEnabled ? "checked" : ""}>
                  Enable Timer
                </label>
                <select id="gateTimerSelect" style="width:auto;min-height:38px;padding:6px 10px" aria-label="Select timer duration">
                  <option value="5" ${state.timerMinSetting === 5 ? "selected" : ""}>5 Min</option>
                  <option value="10" ${state.timerMinSetting === 10 ? "selected" : ""}>10 Min</option>
                  <option value="15" ${state.timerMinSetting === 15 ? "selected" : ""}>15 Min</option>
                  <option value="20" ${state.timerMinSetting === 20 ? "selected" : ""}>20 Min</option>
                  <option value="40" ${state.timerMinSetting === 40 ? "selected" : ""}>40 Min</option>
                </select>
                <label class="gate-toggle">
                  <input type="checkbox" id="gateShuffleToggle" ${state.shuffleEnabled ? "checked" : ""}>
                  Shuffle Questions
                </label>
              </div>
            ` : `
              <div class="gate-options">
                <label class="gate-toggle">
                  <input type="checkbox" id="gateShuffleToggle" ${state.shuffleEnabled ? "checked" : ""}>
                  Shuffle Question Order
                </label>
              </div>
            `}
            <div class="gate-actions">
              <button class="btn primary" type="button" id="launchQuizBtn">▶ ${hasResume ? "Start Fresh Quiz" : "Start Quiz Now"}</button>
              <button class="btn" type="button" id="backToListenBtn">🎧 Listen Briefing First</button>
            </div>
          </div>
        `;

        $("launchQuizBtn")?.addEventListener("click", startNewQuizSession);
        $("resumeSessionBtn")?.addEventListener("click", resumeSavedSession);
        $("discardSessionBtn")?.addEventListener("click", discardSavedSession);
        $("backToListenBtn")?.addEventListener("click", () => setMode("listen"));
        $("gateTimerToggle")?.addEventListener("change", (e) => { state.timerEnabled = e.target.checked; });
        $("gateTimerSelect")?.addEventListener("change", (e) => { state.timerMinSetting = Number(e.target.value) || 10; });
        $("gateShuffleToggle")?.addEventListener("change", (e) => { state.shuffleEnabled = e.target.checked; });
        return;
      }

      // Active Quiz View (HUD + Timer + Cards + Submit/Exit)
      const session = state.session;
      const sessionItems = session.itemIds.map(getItemById).filter(Boolean);
      const answeredCount = Object.keys(session.answers).length;
      const correctCount = sessionItems.filter((it) => session.answers[it.id] === it.answerIndex).length;
      const acc = answeredCount ? Math.round((correctCount / answeredCount) * 100) : 0;

      let summaryHtml = "";
      if (session.finished) {
        const passed = acc >= 60;
        summaryHtml = `
          <div class="result-summary ${passed ? "" : "needs-work"}">
            <h3>${passed ? "🏆 Excellent Performance!" : "💪 Good Attempt — Revise Red Zone!"}</h3>
            <p>${passed ? "Strong command! Keep up your streak for UPSI 2026." : "Review the explanations, notes, and Red Zone items to boost accuracy."}</p>
            <div class="result-grid">
              <div><strong>${correctCount}/${sessionItems.length}</strong><span>Correct</span></div>
              <div><strong>${acc}%</strong><span>Accuracy</span></div>
              <div><strong>${sessionItems.length - correctCount}</strong><span>Missed / Wrong</span></div>
            </div>
            <div class="gate-actions">
              <button class="btn primary small" type="button" id="retakeQuizBtn">↻ Retake Test</button>
              <button class="btn small" type="button" id="openRedZoneFromResultBtn">🔴 Review Red Zone</button>
              <button class="btn small" type="button" id="exitGateBtn">Back to Gate</button>
            </div>
          </div>
        `;
      }

      container.innerHTML = `
        <div class="quiz-hud">
          <div class="hud-group">
            ${session.timerEnabled && !session.finished
              ? `<span class="timer-chip ${session.remainingSec <= 60 ? "urgent" : ""}" id="quizTimerDisplay">⏱ ${formatTime(session.remainingSec)}</span>`
              : `<span class="timer-chip">${session.finished ? "✓ Submitted" : "∞ Untimed"}</span>`}
            <span class="hud-score">Answered: <strong>${answeredCount}/${sessionItems.length}</strong> • Score: <strong>${correctCount}</strong> (${acc}%)</span>
          </div>
          <div class="hud-group">
            ${!session.finished ? `<button class="btn primary small" type="button" id="submitQuizBtn">✓ Finish Test</button>` : ""}
            <button class="btn small" type="button" id="pauseExitQuizBtn">⏸ Save & Exit</button>
          </div>
        </div>
        ${summaryHtml}
        <div class="card-grid-2" id="quizList">
          ${sessionItems.map((item, idx) => renderQuizCardHtml(item, idx, session.answers[item.id], false)).join("")}
        </div>
      `;

      $("submitQuizBtn")?.addEventListener("click", () => finishQuizSession(false));
      $("pauseExitQuizBtn")?.addEventListener("click", () => {
        stopTimer();
        progress.sessions[state.sessionKey] = state.session;
        saveProgress();
        state.quizActive = false;
        renderPractice();
        showToast("Progress saved! Resume anytime.");
      });
      $("retakeQuizBtn")?.addEventListener("click", startNewQuizSession);
      $("exitGateBtn")?.addEventListener("click", () => {
        state.quizActive = false;
        renderPractice();
      });
      $("openRedZoneFromResultBtn")?.addEventListener("click", () => setMode("redzone"));
    }

    // ── Mode 3: Quick Revision Notes (Strictly Bilingual) ──
    function renderNotes() {
      const items = getFilteredItems();
      $("notesCount").textContent = `${items.length} note${items.length === 1 ? "" : "s"}`;
      const list = $("notesList");
      applyLanguageUI(state.language);
      if (!items.length) {
        list.innerHTML = '<div class="empty">No notes match this filter.</div>';
        return;
      }
      list.innerHTML = items.map((item) => {
        const isDone = progress.readItems.includes(item.id);
        const note = getBi(item, "note");
        const exp = getBi(item, "explanation");
        const trick = getBi(item, "trick");
        const ansPair = getOptionPair(item, item.answerIndex);
        return `
          <article class="note-card ${isDone ? "completed" : ""}">
            <div class="note-head-row">
              <div class="meta">
                <span class="badge section-tag">${escapeHtml(item.section)}</span>
                <span class="badge">${escapeHtml(item.chapter)}</span>
                ${item.isPYQ ? `<span class="badge pyq">${escapeHtml(item.pyqYear || "PYQ")}</span>` : ""}
              </div>
              <div class="lang-toggle" aria-label="Card language">
                <button type="button" class="${state.language === "Both" ? "active" : ""}" data-lang="Both">Both</button>
                <button type="button" class="${state.language === "HI" ? "active" : ""}" data-lang="HI">HI</button>
                <button type="button" class="${state.language === "EN" ? "active" : ""}" data-lang="EN">EN</button>
              </div>
            </div>
            <h3>${renderBiTextHtml(item.q_en || item.q_hi || "", item.q_hi || item.q_en || "", state.language)}</h3>
            <div class="note-body bi-block"><strong>📌 Quick Note:</strong> ${renderBiTextHtml(note.en || exp.en, note.hi || exp.hi, state.language)}</div>
            <div class="note-body bi-block"><strong>✅ Answer:</strong> ${renderOptionTextHtml(ansPair.en, ansPair.hi, state.language)}</div>
            <div class="note-trick"><strong>⚡ Memory Trick:</strong> ${renderBiTextHtml(trick.en, trick.hi, state.language)}</div>
            <div class="card-actions">
              <button class="btn small" type="button" data-read-note="${escapeHtml(item.id)}">🔊 Read Note</button>
              <button class="btn small" type="button" data-mark-read="${escapeHtml(item.id)}">${isDone ? "✓ Completed" : "○ Mark Revised"}</button>
            </div>
          </article>
        `;
      }).join("");
    }

    // ── Mode 4: Red Zone (Wrong Answers Vault) ──
    function renderRedZone() {
      const scopeToggle = $("redZoneScopeWrap");
      if (scopeToggle) {
        scopeToggle.classList.toggle("hidden", arena.id === "tests-pyq");
      }
      document.querySelectorAll("[data-rz-scope]").forEach((b) => {
        b.classList.toggle("active", b.dataset.rzScope === state.redZoneScope);
      });
      const items = getRedZoneItems();
      const list = $("redZoneList");
      $("redZoneSubtitle").textContent = `${items.length} wrong question${items.length === 1 ? "" : "s"} — answer correctly once to clear`;
      if (!items.length) {
        list.innerHTML = '<div class="empty">🟢 Your Red Zone is clear! Strong command — keep practicing.</div>';
        return;
      }
      list.innerHTML = items.map((item, idx) => renderQuizCardHtml(item, idx, undefined, true)).join("");
    }

    function renderCurrentMode() {
      renderArenaHeaderStats();
      if (state.mode === "listen") renderListen();
      else if (state.mode === "practice") renderPractice();
      else if (state.mode === "notes") renderNotes();
      else if (state.mode === "redzone") renderRedZone();
    }

    function renderAllArena() {
      renderSubTabs();
      renderFilterChips();
      renderCurrentMode();
    }

    // ── Event Wiring ──
    $("arenaCompleteBtn")?.addEventListener("click", () => {
      toggleArenaComplete(arena.id);
      renderArenaHeaderStats();
    });

    $("subTabsContainer")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-subtab]");
      if (!btn) return;
      stopSpeech();
      stopTimer();
      state.subTab = btn.dataset.subtab;
      state.filter = "All";
      state.quizActive = false;
      state.session = null;
      renderAllArena();
    });

    $("categoryChips")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      stopSpeech();
      stopTimer();
      state.filter = btn.dataset.filter;
      state.quizActive = false;
      state.session = null;
      renderFilterChips();
      renderCurrentMode();
    });

    document.querySelectorAll(".tab[data-mode]").forEach((tab) => {
      tab.addEventListener("click", () => setMode(tab.dataset.mode));
    });

    $("startQuizFromListen")?.addEventListener("click", () => {
      setMode("practice");
      $("practiceView").scrollIntoView({ behavior: "smooth" });
    });

    // Voice Controls
    $("playAll")?.addEventListener("click", () => {
      const items = getFilteredItems();
      if (!items.length) return showToast("No items to play.");
      voiceState.isPlayingAll = true;
      voiceState.playAllItems = items;
      voiceState.playAllIndex = 0;
      const playNext = () => {
        if (!voiceState.isPlayingAll || voiceState.playAllIndex >= voiceState.playAllItems.length) {
          stopSpeech();
          return;
        }
        const item = voiceState.playAllItems[voiceState.playAllIndex++];
        if (!progress.readItems.includes(item.id)) {
          progress.readItems.push(item.id);
          saveProgress();
        }
        speak(item.voiceHinglish, () => {
          if (voiceState.isPlayingAll) playNext();
        }, item.id);
      };
      playNext();
    });

    $("pauseResume")?.addEventListener("click", () => {
      if (!("speechSynthesis" in window)) return;
      if (speechSynthesis.paused) speechSynthesis.resume();
      else speechSynthesis.pause();
    });

    $("stopSpeech")?.addEventListener("click", stopSpeech);

    // Red Zone Scope Switch
    document.querySelectorAll("[data-rz-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.redZoneScope = btn.dataset.rzScope;
        renderRedZone();
        renderArenaHeaderStats();
      });
    });

    // Delegated Clicks for Cards, Answers, Lang Toggles, Read Aloud
    document.addEventListener("click", (e) => {
      const playBtn = e.target.closest("[data-play]");
      if (playBtn) {
        const item = getItemById(playBtn.dataset.play);
        if (item) {
          voiceState.isPlayingAll = false;
          speak(item.voiceHinglish, () => {
            document.querySelectorAll(".news-card.reading").forEach((c) => c.classList.remove("reading"));
          }, item.id);
        }
        return;
      }

      const markReadBtn = e.target.closest("[data-mark-read]");
      if (markReadBtn) {
        const id = markReadBtn.dataset.markRead;
        const idx = progress.readItems.indexOf(id);
        if (idx >= 0) progress.readItems.splice(idx, 1);
        else progress.readItems.push(id);
        saveProgress();
        renderCurrentMode();
        return;
      }

      const readBtn = e.target.closest("[data-read]");
      if (readBtn) {
        const item = getItemById(readBtn.dataset.read);
        if (item) {
          const exp = getBi(item, "explanation");
          const ansPair = getOptionPair(item, item.answerIndex);
          const text = state.language === "HI"
            ? `${item.q_hi || item.q_en}. सही उत्तर: ${ansPair.hi}. व्याख्या: ${exp.hi}`
            : `${item.q_en || item.q_hi}. Correct answer: ${ansPair.en}. Explanation: ${exp.en}`;
          speak(text, null, null);
        }
        return;
      }

      const readNoteBtn = e.target.closest("[data-read-note]");
      if (readNoteBtn) {
        const item = getItemById(readNoteBtn.dataset.readNote);
        if (item) {
          const note = getBi(item, "note");
          const trick = getBi(item, "trick");
          const text = state.language === "HI"
            ? `${note.hi}. ट्रिक: ${trick.hi}`
            : `${note.en}. Memory trick: ${trick.en}`;
          speak(text, null, null);
        }
        return;
      }

      const langBtn = e.target.closest("[data-lang]");
      if (langBtn) {
        state.language = langBtn.dataset.lang;
        localStorage.setItem(LANG_KEY, state.language);
        applyLanguageUI(state.language);
        showToast(`Language: ${state.language}`);
        return;
      }

      const optBtn = e.target.closest("[data-answer]");
      if (optBtn) {
        const card = optBtn.closest(".quiz-card");
        if (!card || card.dataset.answered) return;
        const item = getItemById(optBtn.dataset.id);
        if (!item) return;

        const chosen = Number(optBtn.dataset.answer);
        const isCorrect = chosen === item.answerIndex;
        const isRZ = optBtn.dataset.zone === "redzone";

        card.dataset.answered = "true";
        card.classList.add(isCorrect ? "is-correct" : "is-wrong");

        progress.attempted++;
        if (isCorrect) progress.correct++;
        progress.answeredIds[item.id] = true;
        updateStreak();

        if (!isCorrect && !progress.wrongVault.includes(item.id)) {
          progress.wrongVault.push(item.id);
        }
        if (isCorrect && isRZ) {
          progress.wrongVault = progress.wrongVault.filter((id) => id !== item.id);
        }

        // Save answer into active session for Resume
        if (!isRZ && state.session) {
          state.session.answers[item.id] = chosen;
          progress.sessions[state.sessionKey] = state.session;
          const totalInSession = state.session.itemIds.length;
          if (Object.keys(state.session.answers).length >= totalInSession && !state.session.finished) {
            state.session.finished = true;
            stopTimer();
            const st = arenaStats(arena.id);
            if (st.total > 0 && st.solved >= st.total && !progress.completedArenas.includes(arena.id)) {
              progress.completedArenas.push(arena.id);
            }
            saveProgress();
            renderFilterChips();
            renderArenaHeaderStats();
            renderPractice();
            showToast(isCorrect ? "Correct! Session Complete!" : "Session Complete — review missed Qs.");
            return;
          }
        }

        saveProgress();
        renderArenaHeaderStats();
        renderFilterChips();

        card.querySelectorAll(".option").forEach((btn, idx) => {
          btn.disabled = true;
          if (idx === item.answerIndex) btn.classList.add("correct");
          if (idx === chosen && !isCorrect) btn.classList.add("wrong");
        });
        card.querySelector(".feedback")?.classList.add("show");

        // Live update HUD score without re-rendering all cards
        if (!isRZ && state.session) {
          const scoreEl = document.querySelector(".hud-score");
          if (scoreEl) {
            const sItems = state.session.itemIds.map(getItemById).filter(Boolean);
            const ansCnt = Object.keys(state.session.answers).length;
            const corCnt = sItems.filter((it) => state.session.answers[it.id] === it.answerIndex).length;
            const ac = ansCnt ? Math.round((corCnt / ansCnt) * 100) : 0;
            scoreEl.innerHTML = `Answered: <strong>${ansCnt}/${sItems.length}</strong> • Score: <strong>${corCnt}</strong> (${ac}%)`;
          }
        }

        if (isCorrect && isRZ) {
          showToast("✓ Correct! Removed from Red Zone.");
          setTimeout(() => {
            renderRedZone();
            renderArenaHeaderStats();
          }, 900);
        } else {
          showToast(isCorrect ? "✓ Correct answer!" : "Added to Red Zone for revision.");
        }
      }
    });

    initCategoryScroller($("categoryChips"), $("categoryLeft"), $("categoryRight"));
    initVoiceEngine();
    initBackupUtilities(renderAllArena);
    renderSubTabs();
    renderFilterChips();
    setMode(initialMode);
  }

  // ── Boot ──
  initTheme();
  initCountdown();
  initHubPage();
  initArenaPage();
})();
