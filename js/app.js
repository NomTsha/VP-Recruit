(function () {
  "use strict";

  const BRAND = {
    primary: "#007179", secondary: "#73929b", tealLight: "#4a9aa3",
    slateMid: "#8faeb5", ink: "#0f172a", muted: "#64748b",
    surface: "#f4f5f7", card: "#ffffff", grid: "rgba(15, 23, 42, 0.06)",
  };

  const MILESTONE = {
    recruitment: {
      barFill: "rgba(0, 113, 121, 0.9)",
      barStroke: "#005c63",
      refLine: "#005c63",
      swatch: "#007179",
      gradTop: "rgba(0, 113, 121, 0.92)",
      gradBot: "rgba(0, 113, 121, 0.35)",
    },
    onboarding: {
      barFill: "rgba(91, 33, 182, 0.9)",
      barStroke: "#4c1d95",
      refLine: "#6d28d9",
      swatch: "#7c3aed",
      gradTop: "rgba(109, 40, 217, 0.92)",
      gradBot: "rgba(109, 40, 217, 0.35)",
    },
  };

  const SERIES_HM = {
    fill: "rgba(180, 142, 58, 0.88)",
    stroke: "#8a6d2b",
    fillBars: "rgba(180, 142, 58, 0.52)",
    radarFill: "rgba(180, 142, 58, 0.12)",
    radarPoint: "rgba(180, 142, 58, 0.78)",
    gradTop: "rgba(180, 142, 58, 0.92)",
    gradBot: "rgba(180, 142, 58, 0.28)",
  };

  const chartPalette = [BRAND.primary, MILESTONE.onboarding.swatch, "#b48e3a", "#0f766e", "#ea580c", "#4f46e5"];

  const MONTHLY_BAR_STYLES = [
    { fill: MILESTONE.recruitment.barFill, stroke: MILESTONE.recruitment.barStroke },
    { fill: SERIES_HM.fill, stroke: SERIES_HM.stroke },
    { fill: MILESTONE.onboarding.barFill, stroke: MILESTONE.onboarding.barStroke },
  ];

  const OPS_LEGEND = [
    { fill: MILESTONE.recruitment.barFill, stroke: MILESTONE.recruitment.barStroke },
    { fill: MILESTONE.onboarding.barFill, stroke: MILESTONE.onboarding.barStroke },
  ];

  const STAGE_PAGES = { recruitment: "recruitment.html", onboarding: "onboarding.html" };

  function currentHtmlFile() {
    const p = window.location.pathname || "";
    let f = (p.split("/").pop() || "").toLowerCase();
    if (!f) f = "index.html";
    return f;
  }
  function isOverviewPage() { const f = currentHtmlFile(); return f === "index.html" || f === ""; }
  function isCandidatesPage() { return currentHtmlFile() === "candidates.html"; }
  function readStageFromDocument() {
    return (document.documentElement.getAttribute("data-dashboard-stage") || "").toLowerCase();
  }

  function syncInitialRoute() {
    const docStage = readStageFromDocument();
    if (docStage && getStages().some((s) => s.id === docStage)) {
      const h = (window.location.hash || "").replace(/^#/, "").toLowerCase();
      if (h && h !== docStage && STAGE_PAGES[h]) { window.location.replace(STAGE_PAGES[h] + "#" + h); return "redirect"; }
      if (!h || h === "overview") history.replaceState(null, "", "#" + docStage);
      selectedStageId = docStage;
      return "ok";
    }
    readHash();
    return "ok";
  }

  function highlightNav() {
    const file = currentHtmlFile();
    document.querySelectorAll(".site-nav a[data-nav]").forEach((a) => {
      const nav = a.getAttribute("data-nav");
      let on = false;
      if (nav === "overview" && isOverviewPage()) on = true;
      if (nav === "recruitment" && file === "recruitment.html") on = true;
      if (nav === "onboarding" && file === "onboarding.html") on = true;
      if (nav === "candidates" && file === "candidates.html") on = true;
      a.toggleAttribute("aria-current", on);
      if (on) a.setAttribute("aria-current", "page");
    });
  }

  const TIER_FILL = { green: "rgba(34,197,94,0.88)", yellow: "rgba(234,179,8,0.9)", orange: "rgba(249,115,22,0.9)", red: "rgba(239,68,68,0.9)" };
  const TIER_STROKE = { green: "#15803d", yellow: "#a16207", orange: "#c2410c", red: "#b91c1c" };

  function scoreTierKey(mean) { return mean >= 4 ? "green" : mean >= 3.5 ? "yellow" : mean >= 3 ? "orange" : "red"; }
  function barColorsForMeans(arr) { return arr.map((m) => TIER_FILL[scoreTierKey(m)]); }
  function strokeColorsForMeans(arr) { return arr.map((m) => TIER_STROKE[scoreTierKey(m)]); }
  function escapeHtml(t) { const d = document.createElement("div"); d.textContent = t; return d.innerHTML; }

  const charts = {};
  let selectedStageId = null;
  const OP_KEY = "valterra-dashboard-operation";
  let selectedOperationId = "all";

  function getDataset() { return DASHBOARD_DATA.datasets[selectedOperationId] || DASHBOARD_DATA.datasets.all; }
  function getStages() { return getDataset().stages; }
  function getDiversity() { return getDataset().diversity; }
  function getMonthlyTrend() { return getDataset().monthlyScoreTrend || []; }
  function getSurvey() { return getDataset().surveyCompletion; }
  function getRespondents() { return getDataset().respondents || []; }
  function ensureOp(id) { return id && DASHBOARD_DATA.datasets[id] ? id : "all"; }

  const prefersRM = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const animDur = prefersRM ? 0 : 500;
  function destroyChart(k) { if (charts[k]) { charts[k].destroy(); delete charts[k]; } }

  function gradientFill(ctx, topColor, bottomColor) {
    const h = ctx?.canvas?.clientHeight || ctx?.canvas?.height || 300;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, topColor);
    g.addColorStop(1, bottomColor);
    return g;
  }

  let chartAreaBorderRegistered = false;
  function ensureChartAreaBorder() {
    if (chartAreaBorderRegistered || typeof Chart === "undefined") return;
    chartAreaBorderRegistered = true;
    Chart.register({
      id: "chartAreaBorder",
      afterDraw(chart) {
        const id = chart.canvas?.id || "";
        if (!["chart-ops-compare", "chart-gap", "chart-trend"].includes(id)) return;
        const { ctx, chartArea } = chart;
        if (!chartArea) return;

        const r = 12;
        const x = chartArea.left + 0.5;
        const y = chartArea.top + 0.5;
        const w = chartArea.right - chartArea.left - 1;
        const h = chartArea.bottom - chartArea.top - 1;

        ctx.save();
        ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        const rr = Math.min(r, w / 2, h / 2);
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      },
    });
  }
  function defaultTooltip() {
    return {
      backgroundColor: BRAND.ink,
      titleFont: { family: "'Source Sans 3', sans-serif", size: 12 },
      bodyFont: { family: "'Source Sans 3', sans-serif", size: 11 },
      padding: 10, cornerRadius: 8,
      callbacks: {
        label(ctx) {
          const v = ctx.parsed;
          let val = v;
          if (v && typeof v === "object") { if ("x" in v) val = v.x; else if ("y" in v) val = v.y; else if ("r" in v) val = v.r; }
          return ` ${ctx.dataset.label || ""}: ${Number(val).toFixed(1)}`;
        },
      },
    };
  }

  function stageCandidateMean(st) {
    const qs = st.candidateQuestions;
    return qs.reduce((s, q) => s + q.mean, 0) / Math.max(qs.length, 1);
  }
  function stageHMMean(st) {
    if (!st.hiringManagerQuestions?.length) return null;
    return st.hiringManagerQuestions.reduce((s, q) => s + q.mean, 0) / st.hiringManagerQuestions.length;
  }
  function stageCandidateN(st) { return st.candidateQuestions.reduce((s, q) => s + q.n, 0); }
  function stageHMN(st) { return st.hiringManagerQuestions ? st.hiringManagerQuestions.reduce((s, q) => s + q.n, 0) : 0; }

  function themeAverages(qs) {
    const map = {};
    for (const q of qs) { if (!map[q.theme]) map[q.theme] = []; map[q.theme].push(q.mean); }
    const labels = Object.keys(map).sort();
    return { labels, means: labels.map((d) => map[d].reduce((a, b) => a + b, 0) / map[d].length) };
  }

  function themeMeanMap(qs) {
    const map = {};
    if (!qs) return map;
    for (const q of qs) {
      if (!map[q.theme]) map[q.theme] = [];
      map[q.theme].push(q.mean);
    }
    return map;
  }

  /** Radar axes: same theme order for candidate + HM (uses stage.themes when defined). */
  function radarAxesForStage(stage) {
    const candMap = themeMeanMap(stage.candidateQuestions);
    const hmMap = themeMeanMap(stage.hiringManagerQuestions);
    const hasHm = stage.hiringManagerQuestions?.length > 0;
    const order = stage.themes?.length
      ? stage.themes
      : [...new Set([...Object.keys(candMap), ...Object.keys(hmMap)])].sort();
    const labels = order.filter((t) => candMap[t] && (!hasHm || hmMap[t]));
    const avg = (arr) => (arr?.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const candidateMeans = labels.map((t) => avg(candMap[t]));
    const hmMeans = hasHm ? labels.map((t) => avg(hmMap[t])) : null;
    return { labels, candidateMeans, hmMeans };
  }

  function allQuestionsFlat(perspective) {
    const out = [];
    for (const st of getStages()) {
      const src = perspective === "hm" && st.hiringManagerQuestions ? st.hiringManagerQuestions : st.candidateQuestions;
      for (const q of src) out.push({ ...q, stageId: st.id, stageTitle: st.title });
    }
    return out;
  }

  function insightQuestions(scopeStageId) {
    const flat = scopeStageId ? allQuestionsFlat("candidate").filter((q) => q.stageId === scopeStageId) : allQuestionsFlat("candidate");
    const sorted = [...flat].sort((a, b) => b.mean - a.mean);
    const bottom = [...flat].sort((a, b) => a.mean - b.mean);
    const riskThreshold = 3.2;
    const bottomWithRisk = bottom.slice(0, 5).map((q) => {
      const ops = DASHBOARD_DATA.operations.filter((o) => o.id !== "all");
      const risks = [];
      for (const op of ops) {
        const ds = DASHBOARD_DATA.datasets[op.id];
        if (!ds) continue;
        for (const st of ds.stages) {
          const match = st.candidateQuestions.find((cq) => cq.id === q.id);
          if (match && match.mean < riskThreshold) risks.push({ op: op.label, mean: match.mean });
        }
      }
      return { ...q, risks };
    });
    return { top: sorted.slice(0, 5), bottom: bottomWithRisk };
  }

  function operationsComparisonRows() {
    return DASHBOARD_DATA.operations.filter((op) => op.id !== "all").map((op) => {
      const stages = DASHBOARD_DATA.datasets[op.id]?.stages;
      if (!stages) return { label: op.label, recruitment: 0, onboarding: 0 };
      return {
        label: op.label,
        recruitment: stageCandidateMean(stages.find((s) => s.id === "recruitment") || stages[0]),
        onboarding: stageCandidateMean(stages.find((s) => s.id === "onboarding") || stages[1]),
      };
    });
  }

  function companyAverages() {
    const allStages = DASHBOARD_DATA.datasets.all?.stages;
    if (!allStages) return { recruitment: null, onboarding: null };
    const rec = allStages.find((s) => s.id === "recruitment");
    const onb = allStages.find((s) => s.id === "onboarding");
    return {
      recruitment: rec ? stageCandidateMean(rec) : null,
      onboarding: onb ? stageCandidateMean(onb) : null,
    };
  }

  function gapAnalysisData() {
    const out = [];
    for (const st of getStages()) {
      if (!st.hiringManagerQuestions) continue;
      const themes = [...new Set([...st.candidateQuestions.map((q) => q.theme), ...st.hiringManagerQuestions.map((q) => q.theme)])].sort();
      for (const theme of themes) {
        const cQs = st.candidateQuestions.filter((q) => q.theme === theme);
        const hQs = st.hiringManagerQuestions.filter((q) => q.theme === theme);
        if (!cQs.length || !hQs.length) continue;
        const cMean = cQs.reduce((s, q) => s + q.mean, 0) / cQs.length;
        const hMean = hQs.reduce((s, q) => s + q.mean, 0) / hQs.length;
        out.push({ theme, stage: st.title, candidate: cMean, hiringManager: hMean, gap: Math.abs(cMean - hMean) });
      }
    }
    return out.sort((a, b) => b.gap - a.gap);
  }

  function heatmapData() {
    const ops = DASHBOARD_DATA.operations.filter((o) => o.id !== "all");
    const rows = [];
    for (const op of ops) {
      const ds = DASHBOARD_DATA.datasets[op.id];
      if (!ds) continue;
      const row = { label: op.label, cells: {}, risks: [] };
      for (const st of ds.stages) {
        const themes = [...new Set(st.candidateQuestions.map((q) => q.theme))].sort();
        for (const theme of themes) {
          const qs = st.candidateQuestions.filter((q) => q.theme === theme);
          const mean = qs.reduce((s, q) => s + q.mean, 0) / qs.length;
          const key = `${st.id}|${theme}`;
          row.cells[key] = mean;
          if (mean < 3.2) row.risks.push({ stage: st.title, theme, mean });
        }
      }
      rows.push(row);
    }
    return rows;
  }

  /* ── COMPLETION METRICS ── */
  const ICONS = {
    invited: `<svg class="completion-metrics__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><path d="m22 6-10 7L2 6"/></svg>`,
    started: `<svg class="completion-metrics__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
    completed: `<svg class="completion-metrics__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="9 12 11 14 15 10"/></svg>`,
    dropoff: `<svg class="completion-metrics__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
    time: `<svg class="completion-metrics__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>`,
  };

  function animateCounts(host) {
    const nodes = host.querySelectorAll("[data-count]");
    if (!nodes.length) return;
    const applyFinal = () => nodes.forEach((el) => { const end = Number(el.getAttribute("data-count")); if (!Number.isNaN(end)) el.textContent = end.toLocaleString(); });
    if (prefersRM) { applyFinal(); return; }
    const duration = 900, start = performance.now();
    const entries = Array.from(nodes).map((el) => ({ el, end: Number(el.getAttribute("data-count")) })).filter((x) => !Number.isNaN(x.end));
    function easeOut(t) { return 1 - (1 - t) ** 3; }
    function frame(now) {
      if (!entries.length || !entries[0].el.isConnected) return;
      const t = Math.min(1, (now - start) / duration);
      entries.forEach(({ el, end }) => { el.textContent = Math.round(easeOut(t) * end).toLocaleString(); });
      if (t < 1) requestAnimationFrame(frame); else applyFinal();
    }
    entries.forEach(({ el }) => { el.textContent = "0"; });
    requestAnimationFrame(frame);
  }

  function renderCompletionStrip() {
    const host = document.getElementById("completion-metrics");
    if (!host) return;
    const s = getSurvey();
    const { invited, started, completed } = s;
    const drop = Math.max(0, invited - completed);
    const pct = (n) => invited > 0 ? ((n / invited) * 100).toFixed(1) : "0.0";
    host.innerHTML = `
      <h3 class="completion-metrics__title">Headline insights</h3>
      <dl class="completion-metrics__grid">
        <div class="completion-metrics__item"><dt class="completion-metrics__term"><span class="completion-metrics__icon-wrap">${ICONS.invited}</span><span class="completion-metrics__label">Invited</span></dt><dd class="completion-metrics__body"><span class="completion-metrics__value" data-count="${invited}">0</span></dd></div>
        <div class="completion-metrics__item"><dt class="completion-metrics__term"><span class="completion-metrics__icon-wrap">${ICONS.started}</span><span class="completion-metrics__label">Started</span></dt><dd class="completion-metrics__body"><span class="completion-metrics__value" data-count="${started}">0</span><span class="completion-metrics__sub">${pct(started)}% of invited</span></dd></div>
        <div class="completion-metrics__item"><dt class="completion-metrics__term"><span class="completion-metrics__icon-wrap">${ICONS.completed}</span><span class="completion-metrics__label">Completed</span></dt><dd class="completion-metrics__body"><span class="completion-metrics__value" data-count="${completed}">0</span><span class="completion-metrics__sub">${pct(completed)}% of invited</span></dd></div>
        <div class="completion-metrics__item completion-metrics__item--dropoff"><dt class="completion-metrics__term"><span class="completion-metrics__icon-wrap">${ICONS.dropoff}</span><span class="completion-metrics__label">Drop-off</span></dt><dd class="completion-metrics__body"><span class="completion-metrics__value" data-count="${drop}">0</span><span class="completion-metrics__sub">${pct(drop)}% of invited</span></dd></div>
      </dl>`;

    const trigger = () => animateCounts(host);
    if (prefersRM || typeof IntersectionObserver === "undefined") { requestAnimationFrame(trigger); return; }
    if (host._io) { host._io.disconnect(); host._io = null; }
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((e) => { if (!e.isIntersecting) return; obs.disconnect(); host._io = null; requestAnimationFrame(trigger); });
    }, { threshold: 0.12 });
    host._io = io; io.observe(host);
  }

  /* ── OPERATION SELECT ── */
  function populateOperationSelect() {
    const sel = document.getElementById("operation-filter");
    if (!sel) return;
    sel.innerHTML = "";
    DASHBOARD_DATA.operations.forEach((op) => {
      const o = document.createElement("option");
      o.value = op.id; o.textContent = op.label; sel.appendChild(o);
    });
    sel.value = ensureOp(selectedOperationId);
    selectedOperationId = sel.value;
  }

  function refresh() {
    const dn = document.getElementById("di-note");
    if (dn) dn.textContent = getDiversity().note;
    applySelection();
    renderDiversityCharts();
    renderTrendChart();
    renderCompletionStrip();
    if (isOverviewPage()) { renderOpsCompareChart(); renderHeatmap(); renderGapChart(); renderOverviewTrendsAndActions(); }
    if (isCandidatesPage()) renderCandidatesPage();
  }

  /* ── TIMELINE ── */
  function updateRail() {
    const tl = document.querySelector(".timeline");
    const fill = document.getElementById("timeline-rail-fill");
    if (!tl || !fill) return;
    const n = getStages().length;
    tl.classList.toggle("timeline--overview", !selectedStageId);
    if (!selectedStageId) { fill.style.width = "100%"; fill.classList.add("timeline__rail-fill--muted"); return; }
    fill.classList.remove("timeline__rail-fill--muted");
    const idx = Math.max(0, getStages().findIndex((s) => s.id === selectedStageId));
    fill.style.width = ((idx + 1) / n) * 100 + "%";
  }

  function renderTimeline() {
    const host = document.getElementById("timeline-nodes");
    if (!host) return;
    host.innerHTML = "";
    const idxActive = selectedStageId ? getStages().findIndex((s) => s.id === selectedStageId) : -1;
    getStages().forEach((stage, i) => {
      const cMean = stageCandidateMean(stage);
      const hm = stageHMMean(stage);
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "timeline-node";
      btn.dataset.stageId = stage.id;
      btn.setAttribute("aria-pressed", selectedStageId === stage.id ? "true" : "false");
      if (selectedStageId === stage.id) { btn.classList.add("timeline-node--active"); btn.setAttribute("aria-current", "step"); }
      if (idxActive >= 0) { if (i < idxActive) btn.classList.add("timeline-node--past"); if (i > idxActive) btn.classList.add("timeline-node--future"); }
      const tc = scoreTierKey(cMean);
      let hmHtml = "";
      if (hm !== null) {
        const thm = scoreTierKey(hm);
        hmHtml = `<span class="timeline-node__scores-pair"><span class="timeline-node__label-mini">HM mean</span><span class="score-pill score-pill--${thm}" title="Hiring manager mean">${hm.toFixed(1)}</span></span>`;
      }
      let badgeHtml = "";
      if (stage.surveyNote) badgeHtml = `<span class="timeline-node__badge">${escapeHtml(stage.surveyNote)}</span>`;
      btn.innerHTML = `
        <span class="timeline-node__milestone" aria-hidden="true"><span class="timeline-node__disc">0${i + 1}</span></span>
        <span class="timeline-node__card">
          <span class="timeline-node__title">${escapeHtml(stage.title)}</span>
          <span class="timeline-node__scores-row">
            <span class="timeline-node__scores-pair"><span class="timeline-node__label-mini">Candidate</span><span class="score-pill score-pill--${tc}">${cMean.toFixed(1)}</span></span>
            ${hmHtml}
          </span>
          <span class="timeline-node__hint">${escapeHtml(stage.subtitle)}</span>
          ${badgeHtml}
        </span>`;
      btn.addEventListener("click", () => selectStage(stage.id));
      host.appendChild(btn);
    });
    updateRail();
  }

  /* ── OVERVIEW CHARTS ── */
  function renderOverviewCharts() {
    destroyChart("journey"); destroyChart("radar");
    const ctx = document.getElementById("chart-journey");
    if (!ctx) return;
    const labels = getStages().map((s) => s.title);
    const cand = getStages().map((s) => stageCandidateMean(s));
    const hmMeans = getStages().map((s) => stageHMMean(s));
    const datasets = [{ label: "Candidates", data: cand, backgroundColor: barColorsForMeans(cand), borderColor: strokeColorsForMeans(cand), borderWidth: 1, borderRadius: 6, maxBarThickness: 28 }];
    if (hmMeans.some((v) => v !== null)) {
      datasets.push({ label: "Hiring Managers", data: hmMeans.map((v) => v ?? 0), backgroundColor: SERIES_HM.fillBars, borderColor: SERIES_HM.stroke, borderWidth: 1, borderRadius: 6, maxBarThickness: 28 });
    }
    charts.journey = new Chart(ctx, {
      type: "bar",
      data: { labels, datasets },
      options: {
        indexAxis: "y", responsive: true, maintainAspectRatio: false,
        animation: { duration: animDur },
        plugins: { legend: { display: datasets.length > 1, position: "top", align: "end", labels: { usePointStyle: true, font: { family: "'Source Sans 3', sans-serif", size: 11 }, color: BRAND.muted, padding: 14 } }, tooltip: defaultTooltip() },
        scales: {
          x: { min: 1, max: 5, grid: { color: BRAND.grid }, ticks: { stepSize: 0.5, font: { family: "'Source Sans 3', sans-serif" }, color: BRAND.muted } },
          y: { grid: { display: false }, ticks: { font: { family: "'Source Sans 3', sans-serif", size: 12 }, color: BRAND.ink } },
        },
      },
    });

    const titleEl = document.getElementById("detail-panel-title");
    if (titleEl) titleEl.textContent = "Journey summary";
    const leadEl = document.getElementById("detail-panel-lead");
    if (leadEl) leadEl.textContent = "Compare mean scores across recruitment and onboarding milestones. Select a stage for question-level detail.";
    const interpEl = document.getElementById("detail-interpretation");
    if (interpEl) interpEl.innerHTML = "";
    const resetBtn = document.getElementById("reset-overview");
    if (resetBtn) resetBtn.hidden = true;
    const cj = document.getElementById("chart-journey-title");
    if (cj) cj.textContent = "Mean score by milestone";
  }

  /* ── STAGE (QUESTION-LEVEL) CHARTS ── */
  let activePerspective = "candidate";

  function renderStageCharts(stage) {
    destroyChart("journey"); destroyChart("radar");
    const ctxBar = document.getElementById("chart-journey");
    const ctxRadar = document.getElementById("chart-radar");
    const qs = activePerspective === "hm" && stage.hiringManagerQuestions ? stage.hiringManagerQuestions : stage.candidateQuestions;
    const sorted = [...qs].sort((a, b) => b.mean - a.mean);
    const qLabels = sorted.map((q) => q.text.length > 46 ? q.text.slice(0, 44) + "\u2026" : q.text);
    const qMeans = sorted.map((q) => q.mean);
    const { labels: dimLabels, means: dimMeans } = themeAverages(qs);

    charts.journey = new Chart(ctxBar, {
      type: "bar",
      data: { labels: qLabels, datasets: [{ label: activePerspective === "hm" ? "Hiring Managers" : "Candidates", data: qMeans, backgroundColor: barColorsForMeans(qMeans), borderColor: strokeColorsForMeans(qMeans), borderWidth: 1, borderRadius: 5, maxBarThickness: 22 }] },
      options: {
        indexAxis: "y", responsive: true, maintainAspectRatio: false,
        animation: { duration: animDur },
        plugins: { legend: { display: false }, tooltip: { ...defaultTooltip(), callbacks: { title(items) { const i = items[0].dataIndex; return sorted[i] ? sorted[i].text : ""; }, label(ctx) { return ` Mean: ${Number(ctx.parsed.x).toFixed(1)}`; } } } },
        scales: {
          x: { min: 1, max: 5, grid: { color: BRAND.grid }, ticks: { font: { family: "'Source Sans 3', sans-serif" }, color: BRAND.muted } },
          y: { grid: { display: false }, ticks: { font: { family: "'Source Sans 3', sans-serif", size: 10 }, color: BRAND.ink, autoSkip: false } },
        },
      },
    });

    const { labels: radarLabels, candidateMeans, hmMeans } = radarAxesForStage(stage);
    const radarDatasets = [];
    const radarWrap = document.getElementById("chart-radar-wrap");
    if (ctxRadar && radarLabels.length) {
      if (radarWrap) radarWrap.hidden = false;
      radarDatasets.push({
        label: "Candidates",
        data: candidateMeans,
        borderColor: BRAND.primary,
        backgroundColor: "rgba(0,113,121,0.12)",
        pointBackgroundColor: barColorsForMeans(candidateMeans),
        pointBorderColor: strokeColorsForMeans(candidateMeans),
        pointBorderWidth: 2,
      });
      if (hmMeans && stage.hiringManagerQuestions?.length) {
        radarDatasets.push({
          label: "Hiring Managers",
          data: hmMeans,
          borderColor: SERIES_HM.stroke,
          backgroundColor: SERIES_HM.radarFill,
          pointBackgroundColor: SERIES_HM.radarPoint,
          pointBorderColor: SERIES_HM.stroke,
          pointBorderWidth: 2,
          borderDash: [5, 4],
        });
      }
      charts.radar = new Chart(ctxRadar, {
        type: "radar",
        data: { labels: radarLabels, datasets: radarDatasets },
        options: {
          responsive: true, maintainAspectRatio: false, animation: { duration: animDur },
          plugins: {
            legend: {
              display: radarDatasets.length > 1,
              position: "bottom",
              labels: { usePointStyle: true, font: { family: "'Source Sans 3', sans-serif", size: 11 }, color: BRAND.muted, padding: 12 },
            },
            tooltip: defaultTooltip(),
          },
          scales: {
            r: {
              min: 1,
              max: 5,
              ticks: { stepSize: 1, font: { family: "'Source Sans 3', sans-serif", size: 10 }, color: BRAND.muted, backdropColor: "transparent" },
              grid: { color: BRAND.grid },
              pointLabels: { font: { family: "'Source Sans 3', sans-serif", size: 11 }, color: BRAND.ink },
            },
          },
        },
      });
      requestAnimationFrame(() => { if (charts.radar) charts.radar.resize(); });
    } else if (radarWrap) {
      radarWrap.hidden = true;
    }

    const cMean = stageCandidateMean(stage);
    const hmMean = stageHMMean(stage);
    const tc = scoreTierKey(cMean);
    const titleEl = document.getElementById("detail-panel-title");
    if (titleEl) titleEl.textContent = stage.title;
    const leadEl = document.getElementById("detail-panel-lead");
    if (leadEl) {
      let html = `<span class="panel__desc">${escapeHtml(stage.subtitle)}</span>
        <span class="detail-panel__lead-scores">
          <span class="detail-panel__lead-row"><span class="timeline-node__label-mini">Candidate</span><span class="score-pill score-pill--${tc}">${cMean.toFixed(1)}</span><span class="detail-panel__n">(${stageCandidateN(stage)} responses)</span></span>`;
      if (hmMean !== null) {
        const thm = scoreTierKey(hmMean);
        html += `<span class="detail-panel__lead-row"><span class="timeline-node__label-mini">HM</span><span class="score-pill score-pill--${thm}">${hmMean.toFixed(1)}</span><span class="detail-panel__n">(${stageHMN(stage)})</span></span>`;
      }
      html += `</span>`;
      leadEl.innerHTML = html;
    }

    const gapData = gapAnalysisData();
    const bigGap = gapData.find((g) => g.gap >= 0.4);
    const interpEl = document.getElementById("detail-interpretation");
    if (interpEl && bigGap) {
      interpEl.innerHTML = `<div class="gap-callout"><span class="gap-callout__icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></span><span>Biggest candidate–HM gap: <strong>${escapeHtml(bigGap.theme)}</strong> (${bigGap.gap.toFixed(2)} pts) in ${escapeHtml(bigGap.stage)}</span></div>`;
    } else if (interpEl) { interpEl.innerHTML = ""; }

    const resetBtn = document.getElementById("reset-overview");
    if (resetBtn) resetBtn.hidden = false;
    const cj = document.getElementById("chart-journey-title");
    if (cj) cj.textContent = `Question scores \u2014 ${activePerspective === "hm" ? "Hiring Managers" : "Candidates"}`;

    renderPerspectiveTabs(stage);
  }

  function renderPerspectiveTabs(stage) {
    const host = document.getElementById("perspective-tabs-host");
    if (!host) return;
    if (!stage.hiringManagerQuestions?.length) { host.innerHTML = ""; return; }
    host.innerHTML = `<div class="perspective-tabs">
      <button class="perspective-tabs__btn${activePerspective === "candidate" ? " perspective-tabs__btn--active" : ""}" data-persp="candidate">Candidate view</button>
      <button class="perspective-tabs__btn${activePerspective === "hm" ? " perspective-tabs__btn--active" : ""}" data-persp="hm">Hiring Manager view</button>
    </div>`;
    host.querySelectorAll(".perspective-tabs__btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activePerspective = btn.dataset.persp;
        renderStageCharts(stage);
      });
    });
  }

  /* ── D&I ── */
  function renderDiversityCharts() {
    const g = getDiversity().gender, r = getDiversity().race, ee = getDiversity().employmentEquity || [];
    destroyChart("diGender"); destroyChart("diRace"); destroyChart("diEe");
    const ctxG = document.getElementById("chart-di-gender");
    if (ctxG) {
      charts.diGender = new Chart(ctxG, {
        type: "doughnut",
        data: { labels: g.map((x) => x.label), datasets: [{ data: g.map((x) => x.pct), backgroundColor: chartPalette, borderWidth: 2, borderColor: BRAND.card }] },
        options: {
          responsive: true, maintainAspectRatio: false, cutout: "60%",
          animation: { duration: animDur }, layout: { padding: 4 },
          plugins: { legend: { position: "bottom", labels: { font: { family: "'Source Sans 3', sans-serif", size: 11 }, color: BRAND.ink, boxWidth: 12, padding: 14, generateLabels(c) { return c.data.labels.map((l, i) => ({ text: `${l} (${c.data.datasets[0].data[i]}%)`, fillStyle: c.data.datasets[0].backgroundColor[i], hidden: false, index: i })); } } }, tooltip: { ...defaultTooltip(), callbacks: { label(ctx) { return ` ${ctx.label}: ${ctx.raw}%`; } } } },
        },
      });
    }
    const ctxR = document.getElementById("chart-di-race");
    if (ctxR) {
      charts.diRace = new Chart(ctxR, {
        type: "bar",
        data: { labels: r.map((x) => x.label), datasets: [{ label: "Share of respondents", data: r.map((x) => x.pct), backgroundColor: r.map((_, i) => chartPalette[i % chartPalette.length]), borderRadius: 6, maxBarThickness: 36 }] },
        options: {
          indexAxis: "y", responsive: true, maintainAspectRatio: false,
          animation: { duration: animDur }, layout: { padding: { right: 8 } },
          plugins: { legend: { display: false }, tooltip: { ...defaultTooltip(), callbacks: { label(ctx) { return ` ${ctx.parsed.x}%`; } } } },
          scales: { x: { max: 100, grid: { color: BRAND.grid }, ticks: { stepSize: 25, callback(v) { return v + "%"; }, font: { family: "'Source Sans 3', sans-serif" }, color: BRAND.muted } }, y: { grid: { display: false }, ticks: { font: { family: "'Source Sans 3', sans-serif", size: 11 }, color: BRAND.ink } } },
        },
      });
    }
    const ctxEe = document.getElementById("chart-di-ee");
    if (ctxEe && ee.length) {
      charts.diEe = new Chart(ctxEe, {
        type: "bar",
        data: { labels: ee.map((x) => x.label), datasets: [{ label: "EE plan", data: ee.map((x) => x.plan), backgroundColor: "rgba(148, 163, 184, 0.55)", borderColor: "#64748b", borderWidth: 1, borderRadius: 6, maxBarThickness: 28 }, { label: "Actual (survey)", data: ee.map((x) => x.actual), backgroundColor: "rgba(0,113,121,0.8)", borderColor: BRAND.primary, borderWidth: 1, borderRadius: 6, maxBarThickness: 28 }] },
        options: {
          responsive: true, maintainAspectRatio: false, animation: { duration: animDur },
          interaction: { mode: "index", intersect: false }, layout: { padding: { top: 4 } },
          plugins: { legend: { position: "top", align: "end", labels: { usePointStyle: true, font: { family: "'Source Sans 3', sans-serif", size: 11 }, color: BRAND.muted, padding: 16 } }, tooltip: { ...defaultTooltip(), callbacks: { label(ctx) { return ` ${ctx.dataset.label}: ${ctx.parsed.y}%`; } } } },
          scales: { y: { min: 0, max: 100, grid: { color: BRAND.grid }, ticks: { font: { family: "'Source Sans 3', sans-serif" }, color: BRAND.muted, callback(v) { return v + "%"; } } }, x: { grid: { display: false }, ticks: { font: { family: "'Source Sans 3', sans-serif", size: 10 }, color: BRAND.ink, maxRotation: 40 } } },
        },
      });
    }
  }

  /* ── TREND ── */
  function renderTrendChart() {
    destroyChart("trend");
    const ctx = document.getElementById("chart-trend");
    if (!ctx) return;
    const rows = getMonthlyTrend();
    if (!rows.length) return;
    ensureChartAreaBorder();
    const labels = rows.map((r) => r.month);
    const [sRC, sRH, sO] = MONTHLY_BAR_STYLES;
    const c2d = ctx.getContext("2d");
    const gRecCand = gradientFill(c2d, MILESTONE.recruitment.gradTop, MILESTONE.recruitment.gradBot);
    const gRecHM   = gradientFill(c2d, SERIES_HM.gradTop, SERIES_HM.gradBot);
    const gOnb     = gradientFill(c2d, MILESTONE.onboarding.gradTop, MILESTONE.onboarding.gradBot);
    charts.trend = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Recruitment (Cand)", data: rows.map((r) => r.recruitmentCand), backgroundColor: gRecCand, borderColor: sRC.stroke, borderWidth: 1.5, borderRadius: 6, maxBarThickness: 18, categoryPercentage: 0.7, barPercentage: 0.85 },
          { label: "Recruitment (HM)", data: rows.map((r) => r.recruitmentHM), backgroundColor: gRecHM, borderColor: sRH.stroke, borderWidth: 1.5, borderRadius: 6, maxBarThickness: 18, categoryPercentage: 0.7, barPercentage: 0.85 },
          { label: "Onboarding", data: rows.map((r) => r.onboarding), backgroundColor: gOnb, borderColor: sO.stroke, borderWidth: 1.5, borderRadius: 6, maxBarThickness: 18, categoryPercentage: 0.7, barPercentage: 0.85 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: animDur },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            display: true, position: "top", align: "center",
            labels: {
              usePointStyle: true, pointStyle: "rectRounded", padding: 20,
              color: BRAND.ink,
              font: { family: "'Source Sans 3', sans-serif", size: 12, weight: "600" },
              generateLabels(chart) {
                const swatches = [sRC.fill, sRH.fill, sO.fill];
                const strokes = [sRC.stroke, sRH.stroke, sO.stroke];
                return chart.data.datasets.map((ds, i) => ({
                  text: ds.label, fillStyle: swatches[i], strokeStyle: strokes[i],
                  lineWidth: 1, hidden: !chart.isDatasetVisible(i), index: i, datasetIndex: i,
                }));
              },
            },
          },
          tooltip: { ...defaultTooltip(), callbacks: { label(ctx) { return ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(2)} (1\u20135)`; } } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: "'Source Sans 3', sans-serif", size: 10 }, color: BRAND.ink, maxRotation: 45 } },
          y: { min: 3, max: 5, title: { display: true, text: "Mean score (1\u20135)", color: BRAND.muted, font: { family: "'Source Sans 3', sans-serif", size: 11 } }, grid: { color: BRAND.grid }, ticks: { font: { family: "'Source Sans 3', sans-serif" }, color: BRAND.muted, callback: (v) => v.toFixed(1) } },
        },
      },
    });
  }

  /* ── OPS COMPARE (overview) ── */
  let opsPluginDone = false;
  function ensureOpsPlugin() {
    if (opsPluginDone || typeof Chart === "undefined") return;
    opsPluginDone = true;
    Chart.register({
      id: "opsBarLabels",
      afterDraw(chart) {
        if (chart.canvas?.id !== "chart-ops-compare") return;
        const c = chart.ctx; c.save(); c.textAlign = "center"; c.textBaseline = "bottom"; c.lineJoin = "round";
        const abbrs = [{ t: "Rec", ink: MILESTONE.recruitment.barStroke }, { t: "Onb", ink: MILESTONE.onboarding.barStroke }];
        chart.data.datasets.forEach((ds, di) => {
          if (di > 1) return;
          const meta = chart.getDatasetMeta(di);
          meta.data.forEach((el) => {
            if (!el || el.skip) return;
            const h = Math.abs(el.y - el.base);
            if (h < 16) return;
            c.font = '800 11px "Source Sans 3", system-ui, sans-serif';
            c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 3;
            c.strokeText(abbrs[di].t, el.x, Math.min(el.y, el.base) - 5);
            c.fillStyle = abbrs[di].ink;
            c.fillText(abbrs[di].t, el.x, Math.min(el.y, el.base) - 5);
          });
        });
        c.restore();
      },
    });
    Chart.register({
      id: "opsCompanyAvgLines",
      afterDatasetsDraw(chart) {
        if (chart.canvas?.id !== "chart-ops-compare") return;
        const avgs = chart.options._companyAvg;
        if (!avgs) return;
        const { ctx: c, chartArea, scales: { y: yScale } } = chart;
        if (!chartArea) return;
        const specs = [
          { val: avgs.recruitment, stroke: MILESTONE.recruitment.refLine, dash: [10, 5], swatch: MILESTONE.recruitment.swatch, name: "Recruitment" },
          { val: avgs.onboarding, stroke: MILESTONE.onboarding.refLine, dash: [2, 5], swatch: MILESTONE.onboarding.swatch, name: "Onboarding" },
        ].filter((s) => s.val != null);
        c.save();
        for (const spec of specs) {
          const yPos = yScale.getPixelForValue(spec.val);
          c.setLineDash(spec.dash);
          c.strokeStyle = spec.stroke;
          c.lineWidth = 2.5;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(chartArea.left, yPos);
          c.lineTo(chartArea.right, yPos);
          c.stroke();
        }
        c.setLineDash([]);
        c.lineCap = "butt";

        const pad = 10;
        const rowH = 17;
        const titleH = 15;
        const boxW = 248;
        const boxH = pad + titleH + rowH * specs.length + pad - 2;
        const bx = chartArea.right - boxW - 6;
        const by = chartArea.top + 6;
        c.fillStyle = "rgba(255, 255, 255, 0.96)";
        c.strokeStyle = "rgba(15, 23, 42, 0.12)";
        c.lineWidth = 1;
        const r = 8;
        c.beginPath();
        c.moveTo(bx + r, by);
        c.arcTo(bx + boxW, by, bx + boxW, by + boxH, r);
        c.arcTo(bx + boxW, by + boxH, bx, by + boxH, r);
        c.arcTo(bx, by + boxH, bx, by, r);
        c.arcTo(bx, by, bx + boxW, by, r);
        c.closePath();
        c.fill();
        c.stroke();

        c.font = '700 11px "Source Sans 3", system-ui, sans-serif';
        c.fillStyle = BRAND.ink;
        c.textAlign = "left";
        c.textBaseline = "top";
        c.fillText("Company average (all operations)", bx + pad, by + pad - 1);

        let yText = by + pad + titleH + 2;
        for (const spec of specs) {
          c.fillStyle = spec.swatch;
          c.fillRect(bx + pad, yText + 3, 10, 10);
          c.fillStyle = BRAND.ink;
          c.font = '600 11px "Source Sans 3", system-ui, sans-serif';
          c.fillText(`${spec.name}`, bx + pad + 16, yText);
          c.font = '700 11px "Source Sans 3", system-ui, sans-serif';
          c.fillStyle = spec.stroke;
          c.textAlign = "right";
          c.fillText(spec.val.toFixed(2), bx + boxW - pad, yText);
          c.textAlign = "left";
          yText += rowH;
        }
        c.restore();
      },
    });
  }

  function renderOpsCompareChart() {
    if (!isOverviewPage()) return;
    const ctx = document.getElementById("chart-ops-compare");
    if (!ctx) return;
    destroyChart("opsCompare"); ensureOpsPlugin();
    ensureChartAreaBorder();
    const rows = operationsComparisonRows();
    if (!rows.length) return;
    const labels = rows.map((r) => r.label);
    const rec = rows.map((r) => r.recruitment);
    const onb = rows.map((r) => r.onboarding);
    const avg = companyAverages();
    const c2d = ctx.getContext("2d");
    const gRec = gradientFill(c2d, MILESTONE.recruitment.gradTop, MILESTONE.recruitment.gradBot);
    const gOnb = gradientFill(c2d, MILESTONE.onboarding.gradTop, MILESTONE.onboarding.gradBot);
    charts.opsCompare = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Recruitment", data: rec, backgroundColor: gRec, borderColor: MILESTONE.recruitment.barStroke, borderWidth: 1, borderRadius: 7, maxBarThickness: 26 },
          { label: "Onboarding", data: onb, backgroundColor: gOnb, borderColor: MILESTONE.onboarding.barStroke, borderWidth: 1, borderRadius: 7, maxBarThickness: 26 },
        ],
      },
      options: {
        _companyAvg: avg,
        responsive: true, maintainAspectRatio: false, layout: { padding: { top: 4, bottom: 6 } },
        animation: { duration: animDur }, interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: true, position: "top", align: "center", labels: {
            usePointStyle: true, pointStyle: "rectRounded", padding: 18, color: BRAND.ink,
            font: { family: "'Source Sans 3', sans-serif", size: 12, weight: "600" },
            generateLabels(chart) {
              const base = chart.data.datasets.map((ds, i) => ({
                text: ds.label, fillStyle: OPS_LEGEND[i].fill, strokeStyle: OPS_LEGEND[i].stroke,
                lineWidth: 1, hidden: !chart.isDatasetVisible(i), index: i, datasetIndex: i,
              }));
              const av = chart.options._companyAvg;
              if (av?.recruitment != null) {
                base.push({
                  text: "Co. avg · Recruitment", fillStyle: "transparent",
                  strokeStyle: MILESTONE.recruitment.refLine, lineWidth: 2.5,
                  pointStyle: "line", lineDash: [10, 5],
                  hidden: false, index: base.length, datasetIndex: null,
                });
              }
              if (av?.onboarding != null) {
                base.push({
                  text: "Co. avg · Onboarding", fillStyle: "transparent",
                  strokeStyle: MILESTONE.onboarding.refLine, lineWidth: 2.5,
                  pointStyle: "line", lineDash: [2, 5],
                  hidden: false, index: base.length, datasetIndex: null,
                });
              }
              return base;
            },
          } },
          tooltip: { ...defaultTooltip(), callbacks: { label(ctx) { const t = scoreTierKey(ctx.parsed.y); const b = t === "green" ? "Strong" : t === "yellow" ? "Acceptable" : t === "orange" ? "Watch" : "Priority"; return ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(2)} \u00b7 ${b}`; } } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: "'Source Sans 3', sans-serif", size: 11 }, color: BRAND.ink } },
          y: { min: 3, max: 5, title: { display: true, text: "Mean (1\u20135)", color: BRAND.muted, font: { family: "'Source Sans 3', sans-serif", size: 11 } }, grid: { color: BRAND.grid }, ticks: { font: { family: "'Source Sans 3', sans-serif" }, color: BRAND.muted, callback: (v) => v.toFixed(1) } },
        },
      },
    });
  }

  /* ── GAP CHART (overview) ── */
  function renderGapChart() {
    if (!isOverviewPage()) return;
    const ctx = document.getElementById("chart-gap");
    if (!ctx) return;
    destroyChart("gap");
    const data = gapAnalysisData().slice(0, 6);
    if (!data.length) return;
    ensureChartAreaBorder();
    const c2d = ctx.getContext("2d");
    const gCand = gradientFill(c2d, "rgba(0,113,121,0.92)", "rgba(0,113,121,0.26)");
    const gHm = gradientFill(c2d, SERIES_HM.gradTop, SERIES_HM.gradBot);
    charts.gap = new Chart(ctx, {
      type: "bar",
      data: {
        labels: data.map((d) => d.theme),
        datasets: [
          { label: "Candidate", data: data.map((d) => d.candidate), backgroundColor: gCand, borderColor: BRAND.primary, borderWidth: 1, borderRadius: 7, maxBarThickness: 22 },
          { label: "Hiring Manager", data: data.map((d) => d.hiringManager), backgroundColor: gHm, borderColor: SERIES_HM.stroke, borderWidth: 1, borderRadius: 7, maxBarThickness: 22 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: animDur },
        interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "top", align: "end", labels: { usePointStyle: true, font: { family: "'Source Sans 3', sans-serif", size: 11 }, color: BRAND.muted, padding: 14 } }, tooltip: { ...defaultTooltip(), callbacks: { label(ctx) { return ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(2)}`; } } } },
        scales: {
          y: { min: 3, max: 5, grid: { color: BRAND.grid }, ticks: { font: { family: "'Source Sans 3', sans-serif" }, color: BRAND.muted, callback: (v) => v.toFixed(1) } },
          x: { grid: { display: false }, ticks: { font: { family: "'Source Sans 3', sans-serif", size: 10 }, color: BRAND.ink } },
        },
      },
    });
  }

  /* ── HEATMAP (overview) ── */
  function renderHeatmap() {
    const host = document.getElementById("heatmap-container");
    if (!host) return;
    const rows = heatmapData();
    if (!rows.length) { host.innerHTML = ""; return; }
    const stageThemes = [];
    const allStages = DASHBOARD_DATA.datasets.all.stages;
    for (const st of allStages) {
      const themes = [...new Set(st.candidateQuestions.map((q) => q.theme))].sort();
      for (const t of themes) stageThemes.push({ stage: st.id, stageTitle: st.title, theme: t, key: `${st.id}|${t}` });
    }
    let html = `<div class="heatmap-wrap"><table class="heatmap"><thead><tr><th>Operation</th>`;
    for (const col of stageThemes) html += `<th>${escapeHtml(col.theme)}<br><small>${escapeHtml(col.stageTitle)}</small></th>`;
    html += `</tr></thead><tbody>`;
    const allRisks = [];
    for (const row of rows) {
      html += `<tr><td>${escapeHtml(row.label)}</td>`;
      for (const col of stageThemes) {
        const val = row.cells[col.key];
        if (val === undefined) { html += `<td>\u2014</td>`; continue; }
        const tier = scoreTierKey(val);
        const flag = val < 3.2 ? ` <span class="heatmap__flag" title="Risk">\u26a0</span>` : "";
        html += `<td><span class="heatmap__cell score-pill score-pill--${tier}">${val.toFixed(1)}</span>${flag}</td>`;
      }
      html += `</tr>`;
      for (const risk of row.risks) allRisks.push({ op: row.label, ...risk });
    }
    html += `</tbody></table></div>`;
    if (allRisks.length) {
      html += `<ul class="heatmap-risks">`;
      for (const r of allRisks) {
        html += `<li><span class="heatmap-risks__icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></span><strong>${escapeHtml(r.op)}</strong> \u2014 ${escapeHtml(r.theme)} (${escapeHtml(r.stage)}): <span class="score-pill score-pill--${scoreTierKey(r.mean)}">${r.mean.toFixed(1)}</span></li>`;
      }
      html += `</ul>`;
    }
    host.innerHTML = html;
  }

  /* ── OVERVIEW: TRENDS & ACTIONABLE INSIGHTS ── */
  function overviewTrendNarratives() {
    const rows = getMonthlyTrend();
    if (!rows.length) return { items: [], momItems: [] };
    const first = rows[0];
    const last = rows[rows.length - 1];
    const prev = rows.length >= 2 ? rows[rows.length - 2] : last;
    const items = [];
    const push = (label, v0, v1, higherIsBetter) => {
      const delta = Math.round((v1 - v0) * 100) / 100;
      if (Math.abs(delta) < 0.02) {
        items.push({ label, text: `${label} is steady near ${v1.toFixed(2)} (${first.month}–${last.month}).`, tone: "neutral", good: true });
        return;
      }
      const up = delta > 0;
      const good = higherIsBetter ? up : !up;
      const dir = up ? "up" : "down";
      items.push({
        label,
        text: `${label} moved ${dir} by ${Math.abs(delta).toFixed(2)} from ${v0.toFixed(2)} to ${v1.toFixed(2)} (${first.month} → ${last.month}).`,
        tone: good ? "positive" : "negative",
        good,
      });
    };
    push("Recruitment · Candidates", first.recruitmentCand, last.recruitmentCand, true);
    push("Recruitment · Hiring managers", first.recruitmentHM, last.recruitmentHM, true);
    push("Onboarding · Candidates", first.onboarding, last.onboarding, true);

    const momItems = [];
    if (rows.length >= 2) {
      const dRc = Math.round((last.recruitmentCand - prev.recruitmentCand) * 100) / 100;
      const dRh = Math.round((last.recruitmentHM - prev.recruitmentHM) * 100) / 100;
      const dOn = Math.round((last.onboarding - prev.onboarding) * 100) / 100;
      if (Math.abs(dRc) >= 0.02) momItems.push({ text: `Recruitment (candidates) vs prior month (${prev.month} → ${last.month}): ${dRc >= 0 ? "+" : ""}${dRc.toFixed(2)}.`, tone: dRc >= 0 ? "positive" : "negative" });
      if (Math.abs(dRh) >= 0.02) momItems.push({ text: `Recruitment (HM) vs prior month: ${dRh >= 0 ? "+" : ""}${dRh.toFixed(2)}.`, tone: dRh >= 0 ? "positive" : "negative" });
      if (Math.abs(dOn) >= 0.02) momItems.push({ text: `Onboarding vs prior month: ${dOn >= 0 ? "+" : ""}${dOn.toFixed(2)}.`, tone: dOn >= 0 ? "positive" : "negative" });
    }
    return { items, momItems, firstMonth: first.month, lastMonth: last.month };
  }

  function worstHeatmapFinding() {
    const rows = heatmapData();
    let best = null;
    for (const row of rows) {
      for (const [key, val] of Object.entries(row.cells)) {
        if (typeof val !== "number") continue;
        if (!best || val < best.mean) best = { op: row.label, key, mean: val };
      }
    }
    if (!best) return null;
    const parts = best.key.split("|");
    const stageId = parts[0] || "";
    const theme = parts[1] || "";
    const st = DASHBOARD_DATA.datasets.all?.stages?.find((s) => s.id === stageId);
    return { ...best, theme, stageTitle: st?.title || stageId };
  }

  function buildOverviewPriorities() {
    const priorities = [];
    const survey = getSurvey();
    const invited = survey.invited || 0;
    const completed = survey.completed || 0;
    const completionRate = invited > 0 ? completed / invited : 1;
    const dropPct = invited > 0 ? Math.round(((invited - completed) / invited) * 100) : 0;

    if (completionRate < 0.78 && invited >= 50) {
      priorities.push({
        tier: "priority",
        eyebrow: "Survey funnel",
        title: "Completion rate needs attention",
        insight: `${dropPct}% of invited respondents have not completed (${completed.toLocaleString()} of ${invited.toLocaleString()} complete). Non-response hides experience issues and skews scores.`,
        actions: [
          "Shorten the survey where possible and test mobile completion paths.",
          "Add a second reminder at +5 business days; log escalations for critical roles.",
          "Offer WhatsApp or SMS links for cohorts with low email engagement.",
          "Review incentives or timing — send soon after milestone touchpoints.",
        ],
      });
    }

    const worst = worstHeatmapFinding();
    if (worst && worst.mean < 3.35) {
      priorities.push({
        tier: "priority",
        eyebrow: "Risk · Operations heatmap",
        title: `Lowest theme score: ${worst.theme} (${worst.stageTitle})`,
        insight: `${worst.op} shows a mean of ${worst.mean.toFixed(2)} for this cell — below the 3.5 watch band. Other sites may be masking the issue in the aggregate.`,
        actions: [
          `Run a targeted listening session with recruiters and hiring managers in ${worst.op}.`,
          "Audit process steps for that theme (communications, speed, clarity) with recent candidates.",
          "Set a 30-day target to lift this cell by 0.2+ and track in the next monthly slice.",
        ],
      });
    }

    const gaps = gapAnalysisData();
    const topGap = gaps[0];
    if (topGap && topGap.gap >= 0.28) {
      const higher = topGap.candidate >= topGap.hiringManager ? "candidates" : "hiring managers";
      const lower = topGap.candidate >= topGap.hiringManager ? "hiring managers" : "candidates";
      priorities.push({
        tier: "watch",
        eyebrow: "Perspective gap",
        title: `Align on “${topGap.theme}” in ${topGap.stage}`,
        insight: `${higher} rate this theme higher (${Math.max(topGap.candidate, topGap.hiringManager).toFixed(2)}) than ${lower} (${Math.min(topGap.candidate, topGap.hiringManager).toFixed(2)}) — gap ${topGap.gap.toFixed(2)}.`,
        actions: [
          "Share anonymised score summaries with hiring managers and agree on 2–3 concrete behaviours to improve.",
          "Map the theme to specific process steps (e.g. feedback timing, briefing quality) and assign owners.",
          "Re-survey a pilot cohort after changes to confirm the gap is closing.",
        ],
      });
    }

    const flat = allQuestionsFlat("candidate");
    const weakest = [...flat].sort((a, b) => a.mean - b.mean)[0];
    if (weakest && weakest.mean < 3.55) {
      priorities.push({
        tier: "watch",
        eyebrow: "Candidate experience",
        title: "Weakest-rated question in scope",
        insight: `“${weakest.text.slice(0, 120)}${weakest.text.length > 120 ? "\u2026" : ""}” scores ${weakest.mean.toFixed(1)} (${weakest.stageTitle}).`,
        actions: [
          "Pick one quick win (template, SLA, or checkpoint) tied to this question.",
          "Add this item to the next recruitment leadership agenda with a single accountable owner.",
        ],
      });
    }

    const { items: trendItems } = overviewTrendNarratives();
    const badTrend = trendItems.find((t) => t.tone === "negative");
    if (badTrend) {
      priorities.push({
        tier: "watch",
        eyebrow: "Momentum",
        title: "Negative trend on a key series",
        insight: badTrend.text,
        actions: [
          "Confirm whether the dip is data quality (sample size, one site) or a real shift.",
          "Pair quantitative trend with two qualitative interviews this month.",
          "Communicate a one-line internal narrative on what you are fixing and by when.",
        ],
      });
    }

    if (!priorities.length) {
      priorities.push({
        tier: "opportunity",
        eyebrow: "Overall",
        title: "No critical flags in current scope",
        insight: "Funnel, heatmap, and gap signals are within typical bands. Keep monitoring month-on-month and site-level variance.",
        actions: [
          "Maintain monthly review of operations heatmap and perspective gaps.",
          "Use Survey Management to anchor feedback to milestones for fresher signals.",
        ],
      });
    }

    return priorities.slice(0, 4);
  }

  function monthlyTrendRowsFor(opId) {
    const ds = DASHBOARD_DATA.datasets[opId] || DASHBOARD_DATA.datasets.all;
    return ds?.monthlyScoreTrend || [];
  }

  function renderTrendSnapshot(rows) {
    if (!rows.length) return "";
    const last = rows[rows.length - 1];
    const tier = (v) => scoreTierKey(v);
    const card = (title, val) => {
      const t = tier(val);
      return `<div class="overview-snapshot-card overview-snapshot-card--${t}">
        <span class="overview-snapshot-card__eyebrow">${escapeHtml(title)}</span>
        <div class="overview-snapshot-card__row">
          <span class="overview-snapshot-card__value">${val.toFixed(2)}</span>
          <span class="score-pill score-pill--${t}">${escapeHtml(t)}</span>
        </div>
        <span class="overview-snapshot-card__sub">Latest month · ${escapeHtml(last.month)}</span>
      </div>`;
    };
    return (
      card("Recruitment · Candidates", last.recruitmentCand) +
      card("Recruitment · HM", last.recruitmentHM) +
      card("Onboarding", last.onboarding)
    );
  }

  function renderTrendVsCompany(scopeRows, companyRows) {
    const vsEl = document.getElementById("overview-trend-vs-company");
    if (!vsEl) return;
    if (selectedOperationId === "all" || !scopeRows.length || !companyRows.length) {
      vsEl.hidden = true;
      vsEl.innerHTML = "";
      return;
    }
    const s = scopeRows[scopeRows.length - 1];
    const c = companyRows[companyRows.length - 1];
    if (!s || !c) {
      vsEl.hidden = true;
      vsEl.innerHTML = "";
      return;
    }
    const dRc = Math.round((s.recruitmentCand - c.recruitmentCand) * 100) / 100;
    const dRh = Math.round((s.recruitmentHM - c.recruitmentHM) * 100) / 100;
    const dOn = Math.round((s.onboarding - c.onboarding) * 100) / 100;
    const fmt = (n) => (n >= 0 ? "+" : "") + n.toFixed(2);
    const op = DASHBOARD_DATA.operations.find((o) => o.id === selectedOperationId);
    const label = op ? op.label : "This operation";
    vsEl.hidden = false;
    vsEl.innerHTML = `
      <h4 class="overview-trend-vs-company__title">vs company (all operations)</h4>
      <p class="overview-trend-vs-company__lead">Latest month (${escapeHtml(s.month)}): <strong>${escapeHtml(label)}</strong> compared with the same month on the company aggregate.</p>
      <ul class="overview-trend-vs-company__list">
        <li><span>Recruitment · Candidates</span><span class="overview-trend-vs-company__delta${dRc < 0 ? " is-neg" : dRc > 0 ? " is-pos" : ""}">${escapeHtml(fmt(dRc))}</span></li>
        <li><span>Recruitment · HM</span><span class="overview-trend-vs-company__delta${dRh < 0 ? " is-neg" : dRh > 0 ? " is-pos" : ""}">${escapeHtml(fmt(dRh))}</span></li>
        <li><span>Onboarding</span><span class="overview-trend-vs-company__delta${dOn < 0 ? " is-neg" : dOn > 0 ? " is-pos" : ""}">${escapeHtml(fmt(dOn))}</span></li>
      </ul>
      <p class="overview-trend-vs-company__hint">Positive deltas mean this site is above the company rolling mean for that series in this month.</p>`;
  }

  function renderOverviewTrendsAndActions() {
    if (!isOverviewPage()) return;
    const listEl = document.getElementById("overview-trend-list");
    const scopeEl = document.getElementById("overview-trends-scope");
    const snapEl = document.getElementById("overview-trend-snapshot");
    const priEl = document.getElementById("overview-priorities");
    if (!listEl || !priEl) return;

    const op = DASHBOARD_DATA.operations.find((o) => o.id === selectedOperationId);
    if (scopeEl) {
      scopeEl.textContent =
        op && op.id !== "all"
          ? `Rolling six-month series for ${op.label}. Cards use the latest month; narrative uses the full window.`
          : "Company-wide aggregate across operations. Filter by site to see snapshots, variance, and comparison to company means.";
    }

    const rows = monthlyTrendRowsFor(selectedOperationId);
    if (snapEl) snapEl.innerHTML = rows.length ? renderTrendSnapshot(rows) : `<p class="overview-trend-empty">No monthly trend rows for this scope.</p>`;
    renderTrendVsCompany(rows, monthlyTrendRowsFor("all"));

    const { items, momItems } = overviewTrendNarratives();
    let html = "";
    for (const it of items.slice(0, 3)) {
      html += `<li class="overview-trend-item overview-trend-item--${it.tone}"><span class="overview-trend-item__label">${escapeHtml(it.label)}</span><span class="overview-trend-item__text">${escapeHtml(it.text)}</span></li>`;
    }
    for (const m of momItems.slice(0, 2)) {
      html += `<li class="overview-trend-item overview-trend-item--${m.tone} overview-trend-item--mom"><span class="overview-trend-item__label">MoM</span><span class="overview-trend-item__text">${escapeHtml(m.text)}</span></li>`;
    }
    if (!html) html = `<li class="overview-trend-item overview-trend-item--neutral"><span class="overview-trend-item__text">No trend data for this scope.</span></li>`;
    listEl.innerHTML = html;

    const priorities = buildOverviewPriorities();
    priEl.innerHTML = priorities
      .map(
        (p) => `
      <article class="overview-priority overview-priority--${escapeHtml(p.tier)}">
        <div class="overview-priority__head">
          <span class="overview-priority__eyebrow">${escapeHtml(p.eyebrow)}</span>
          <h3 class="overview-priority__title">${escapeHtml(p.title)}</h3>
        </div>
        <p class="overview-priority__insight">${escapeHtml(p.insight)}</p>
        <p class="overview-priority__actions-title">Suggested actions</p>
        <ul class="overview-priority__actions">
          ${p.actions.slice(0, 2).map((a) => `<li>${escapeHtml(a)}</li>`).join("")}
        </ul>
      </article>`
      )
      .join("");
  }

  /* ── INSIGHTS ── */
  function renderInsights() {
    const { top, bottom } = insightQuestions(selectedStageId);
    const scope = selectedStageId ? (getStages().find((s) => s.id === selectedStageId)?.title || "All") : "All milestones";
    const op = DASHBOARD_DATA.operations.find((o) => o.id === selectedOperationId);
    const suffix = op && op.id !== "all" ? ` \u00b7 ${op.label}` : "";
    const scopeEl = document.getElementById("insights-scope");
    if (scopeEl) scopeEl.textContent = scope + suffix;
    const topEl = document.getElementById("insights-top");
    const botEl = document.getElementById("insights-bottom");
    if (!topEl || !botEl) return;
    topEl.innerHTML = ""; botEl.innerHTML = "";
    top.forEach((q, i) => {
      const li = document.createElement("li");
      const t = scoreTierKey(q.mean);
      li.innerHTML = `<span class="insights-list__rank">${i + 1}</span><span class="insights-list__body"><span class="score-pill score-pill--${t}">${q.mean.toFixed(1)}</span> \u00b7 ${escapeHtml(q.text)}<span class="insights-list__meta">${escapeHtml(q.stageTitle)} \u00b7 Candidates</span></span>`;
      topEl.appendChild(li);
    });
    bottom.forEach((q, i) => {
      const li = document.createElement("li");
      const t = scoreTierKey(q.mean);
      let riskHtml = "";
      if (q.risks?.length) riskHtml = q.risks.map((r) => `<span class="insights-list__risk" title="${escapeHtml(r.op)}: ${r.mean.toFixed(1)}">\u26a0 ${escapeHtml(r.op)} ${r.mean.toFixed(1)}</span>`).join(" ");
      li.innerHTML = `<span class="insights-list__rank">${i + 1}</span><span class="insights-list__body"><span class="score-pill score-pill--${t}">${q.mean.toFixed(1)}</span> \u00b7 ${escapeHtml(q.text)}<span class="insights-list__meta">${escapeHtml(q.stageTitle)} \u00b7 Candidates ${riskHtml}</span></span>`;
      botEl.appendChild(li);
    });
  }

  function updateDetailLayout() {
    const rw = document.getElementById("chart-radar-wrap");
    if (rw && !selectedStageId) rw.hidden = true;
  }

  /* ── CANDIDATES PAGE ── */
  function renderCandidatesPage() {
    const host = document.getElementById("candidates-content");
    if (!host) return;
    const all = getRespondents();
    const statsHtml = buildCandidateStats(all);
    const filtersHtml = `<div class="candidates-filters">
      <input type="search" id="cand-search" placeholder="Search name or email\u2026">
      <select id="cand-survey-filter"><option value="all">All surveys</option><option value="recruitment">Recruitment</option><option value="onboarding">Onboarding</option></select>
      <select id="cand-status-filter"><option value="all">All statuses</option><option value="completed">Completed</option><option value="pending">Pending</option><option value="expired">Expired</option></select>
      <select id="cand-type-filter"><option value="all">All types</option><option value="candidate">Candidate</option><option value="hiringManager">Hiring Manager</option></select>
    </div>`;
    host.innerHTML = statsHtml + filtersHtml + `<div id="cand-table-wrap" class="candidates-table-wrap"></div><div id="toast" class="toast"></div>`;
    renderCandidateTable(all);
    document.getElementById("cand-search").addEventListener("input", filterCandidates);
    document.getElementById("cand-survey-filter").addEventListener("change", filterCandidates);
    document.getElementById("cand-status-filter").addEventListener("change", filterCandidates);
    document.getElementById("cand-type-filter").addEventListener("change", filterCandidates);
  }

  function buildCandidateStats(list) {
    const total = list.length;
    const completed = list.filter((r) => r.status === "completed").length;
    const pending = list.filter((r) => r.status === "pending").length;
    const email = list.filter((r) => r.channel === "email").length;
    const wa = list.filter((r) => r.channel === "whatsapp").length;
    const ePct = total > 0 ? Math.round((email / total) * 100) : 0;
    const wPct = total > 0 ? Math.round((wa / total) * 100) : 0;
    return `<div class="channel-stats">
      <div class="channel-stat"><span>Total</span><span class="channel-stat__value">${total}</span></div>
      <div class="channel-stat"><span>Completed</span><span class="channel-stat__value">${completed}</span></div>
      <div class="channel-stat"><span>Pending</span><span class="channel-stat__value">${pending}</span></div>
      <div class="channel-stat"><span class="channel-badge channel-badge--email"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><path d="m22 6-10 7L2 6"/></svg> Email</span><span class="channel-stat__value">${ePct}%</span></div>
      <div class="channel-stat"><span class="channel-badge channel-badge--whatsapp"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15s-.77.97-.95 1.17-.35.22-.65.08c-.3-.15-1.26-.47-2.4-1.49-.89-.79-1.49-1.77-1.67-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5s.05-.37-.02-.52c-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37s-1.04 1.01-1.04 2.47 1.06 2.87 1.21 3.07c.15.2 2.09 3.19 5.06 4.47.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41s.25-1.29.17-1.41c-.07-.13-.27-.2-.57-.35zM12.05 21.5c-1.78 0-3.53-.48-5.05-1.38l-.36-.22-3.75.99.99-3.64-.23-.38A9.42 9.42 0 0 1 2.5 12.05c0-5.24 4.27-9.5 9.52-9.5 2.54 0 4.93.99 6.72 2.79a9.46 9.46 0 0 1 2.79 6.72c0 5.25-4.28 9.52-9.53 9.52h-.01l.06-.08z"/></svg> WhatsApp</span><span class="channel-stat__value">${wPct}%</span></div>
    </div>`;
  }

  function filterCandidates() {
    const search = (document.getElementById("cand-search")?.value || "").toLowerCase();
    const survey = document.getElementById("cand-survey-filter")?.value || "all";
    const status = document.getElementById("cand-status-filter")?.value || "all";
    const type = document.getElementById("cand-type-filter")?.value || "all";
    let list = getRespondents();
    if (search) list = list.filter((r) => r.name.toLowerCase().includes(search) || r.email.toLowerCase().includes(search));
    if (survey !== "all") list = list.filter((r) => r.survey === survey);
    if (status !== "all") list = list.filter((r) => r.status === status);
    if (type !== "all") list = list.filter((r) => r.respondentType === type);
    renderCandidateTable(list);
  }

  function renderCandidateTable(list) {
    const wrap = document.getElementById("cand-table-wrap");
    if (!wrap) return;
    if (!list.length) { wrap.innerHTML = `<p style="color:var(--color-muted);font-size:0.9rem;">No respondents match your filters.</p>`; return; }
    let html = `<table class="candidates-table"><thead><tr><th>Name</th><th>Email</th><th>Survey</th><th>Type</th><th>Status</th><th>Channel</th><th>Sent</th><th>Completed</th><th>Actions</th></tr></thead><tbody>`;
    for (const r of list) {
      const chIcon = r.channel === "whatsapp"
        ? `<span class="channel-badge channel-badge--whatsapp"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15s-.77.97-.95 1.17-.35.22-.65.08c-.3-.15-1.26-.47-2.4-1.49-.89-.79-1.49-1.77-1.67-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5s.05-.37-.02-.52c-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37s-1.04 1.01-1.04 2.47 1.06 2.87 1.21 3.07c.15.2 2.09 3.19 5.06 4.47.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41s.25-1.29.17-1.41c-.07-.13-.27-.2-.57-.35z"/></svg> WA</span>`
        : `<span class="channel-badge channel-badge--email"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><path d="m22 6-10 7L2 6"/></svg> Email</span>`;
      const statusCls = r.status === "completed" ? "completed" : r.status === "pending" ? "pending" : "expired";
      const responseLink = r.responseUrl ? `<a href="${escapeHtml(r.responseUrl)}" class="btn btn--ghost btn--sm">View</a>` : "";
      const resendBtn = r.status !== "completed" ? `<button class="btn btn--primary btn--sm" data-resend="${escapeHtml(r.id)}">Resend</button>` : "";
      html += `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.email)}</td><td>${escapeHtml(r.survey)}</td><td>${escapeHtml(r.respondentType === "hiringManager" ? "HM" : "Cand")}</td><td><span class="status-pill status-pill--${statusCls}">${escapeHtml(r.status)}</span></td><td>${chIcon}</td><td>${escapeHtml(r.sentDate)}</td><td>${r.completedDate || "\u2014"}</td><td>${responseLink} ${resendBtn}</td></tr>`;
    }
    html += `</tbody></table>`;
    wrap.innerHTML = html;
    wrap.querySelectorAll("[data-resend]").forEach((btn) => {
      btn.addEventListener("click", () => { showToast(`Resend triggered for ${btn.dataset.resend} (mock)`); });
    });
  }

  function showToast(msg) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("toast--visible");
    setTimeout(() => t.classList.remove("toast--visible"), 2500);
  }

  /* ── SELECTION / ROUTING ── */
  function selectStage(id) {
    if (!id) {
      if (!isOverviewPage()) { window.location.href = "index.html#overview"; } else { selectedStageId = null; window.location.hash = "overview"; applySelection(); }
      return;
    }
    const target = STAGE_PAGES[id];
    if (target && currentHtmlFile() !== target.toLowerCase()) { window.location.href = target + "#" + id; return; }
    selectedStageId = id; window.location.hash = id; applySelection();
  }

  function applySelection() {
    renderTimeline(); updateDetailLayout();
    if (!selectedStageId) renderOverviewCharts();
    else { const st = getStages().find((s) => s.id === selectedStageId); if (st) renderStageCharts(st); else renderOverviewCharts(); }
    renderInsights();
  }

  function readHash() {
    const h = (window.location.hash || "").replace(/^#/, "").toLowerCase();
    if (!h || h === "overview") { selectedStageId = null; return; }
    if (getStages().some((s) => s.id === h)) selectedStageId = h; else selectedStageId = null;
  }

  /* ── INIT ── */
  function init() {
    selectedOperationId = ensureOp(sessionStorage.getItem(OP_KEY));
    const rp = document.getElementById("reporting-period");
    if (rp) rp.textContent = DASHBOARD_DATA.reportingPeriod;
    const sl = document.getElementById("scale-label");
    if (sl) sl.textContent = DASHBOARD_DATA.scale.label;
    const dn = document.getElementById("di-note");
    if (dn) dn.textContent = getDiversity().note;

    populateOperationSelect();
    if (isCandidatesPage()) { renderCandidatesPage(); highlightNav(); return; }
    if (syncInitialRoute() === "redirect") return;
    renderTimeline(); updateDetailLayout();
    if (!selectedStageId) renderOverviewCharts();
    else { const st = getStages().find((s) => s.id === selectedStageId); if (st) renderStageCharts(st); else renderOverviewCharts(); }
    renderDiversityCharts(); renderTrendChart(); renderInsights(); renderCompletionStrip(); highlightNav();
    if (isOverviewPage()) { renderOpsCompareChart(); renderHeatmap(); renderGapChart(); renderOverviewTrendsAndActions(); }

    const resetBtn = document.getElementById("reset-overview");
    if (resetBtn) resetBtn.addEventListener("click", () => selectStage(null));

    const opSel = document.getElementById("operation-filter");
    if (opSel) {
      opSel.addEventListener("change", () => {
        selectedOperationId = ensureOp(opSel.value);
        sessionStorage.setItem(OP_KEY, selectedOperationId);
        refresh(); highlightNav();
      });
    }

    window.addEventListener("hashchange", () => {
      const docStage = readStageFromDocument();
      if (docStage && getStages().some((s) => s.id === docStage)) {
        const h = (window.location.hash || "").replace(/^#/, "").toLowerCase();
        if (!h || h === "overview") { window.location.href = "index.html#overview"; return; }
        if (h !== docStage && STAGE_PAGES[h]) { window.location.href = STAGE_PAGES[h] + "#" + h; return; }
        selectedStageId = docStage; history.replaceState(null, "", "#" + docStage);
        applySelection(); highlightNav(); renderCompletionStrip(); return;
      }
      readHash(); applySelection(); highlightNav(); renderCompletionStrip();
    });

    window.addEventListener("resize", () => { Object.values(charts).forEach((c) => c.resize()); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
