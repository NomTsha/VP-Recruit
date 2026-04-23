(function () {
  "use strict";

  const STORAGE_SURVEYS = "valterra-survey-definitions";
  const STORAGE_INVITES = "valterra-survey-invites";
  const STORAGE_RESPONSES = "valterra-survey-responses";

  const MILESTONES = {
    hm: [
      { id: "post-shortlisting", label: "Post-shortlisting" },
      { id: "post-selection", label: "Post-selection" },
      { id: "other", label: "Other / custom" },
    ],
    candidate: [
      { id: "after-interview", label: "After interview" },
      { id: "post-offer", label: "Post-offer" },
      { id: "post-onboarding", label: "Post-onboarding" },
      { id: "other", label: "Other / custom" },
    ],
  };

  function uid() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  }

  function escapeHtml(text) {
    const d = document.createElement("div");
    d.textContent = text == null ? "" : String(text);
    return d.innerHTML;
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function saveJson(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  function defaultQuestion(text, dimension) {
    return {
      id: uid(),
      text,
      type: "likert",
      dimension: dimension || "Experience",
    };
  }

  function seedSurveysIfEmpty() {
    let surveys = loadJson(STORAGE_SURVEYS, null);
    if (surveys && surveys.length) return surveys;

    surveys = [
      {
        id: uid(),
        title: "Hiring Manager — partnership & process effectiveness",
        audience: "hm",
        milestone: "post-shortlisting",
        description:
          "Anchored after shortlisting to gauge candidate quality, recruiter partnership, clarity, and timeliness. Captures the “connected” experience and highlights gaps where hiring managers disengage.",
        questions: [
          defaultQuestion(
            "Quality of engagement and partnership with Recruitment",
            "Partnership"
          ),
          defaultQuestion(
            "Clarity of role requirements and alignment of shortlisted candidates",
            "Quality"
          ),
          defaultQuestion(
            "Transparency and timeliness of communication at this stage",
            "Communication"
          ),
          defaultQuestion(
            "Overall effectiveness of the recruitment process so far",
            "Process"
          ),
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: uid(),
        title: "Candidate — experience through recruitment & onboarding",
        audience: "candidate",
        milestone: "after-interview",
        description:
          "After interview / offer (extend to post-onboarding as needed). Measures candidate experience, clarity, fairness, and support — including those who drop off, so you can see the “unconnected” cohort via non-response and milestones.",
        questions: [
          defaultQuestion(
            "How clearly were the role and process explained to you?",
            "Clarity"
          ),
          defaultQuestion(
            "How satisfied are you with communication and transparency?",
            "Communication"
          ),
          defaultQuestion(
            "How fairly and respectfully were you treated?",
            "Experience"
          ),
          defaultQuestion(
            "How would you rate the timeliness of feedback and next steps?",
            "Timeliness"
          ),
          defaultQuestion(
            "Overall satisfaction with recruitment support (and onboarding, if applicable)",
            "Satisfaction"
          ),
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];
    saveJson(STORAGE_SURVEYS, surveys);
    return surveys;
  }

  function getSurveys() {
    return loadJson(STORAGE_SURVEYS, []);
  }

  function setSurveys(list) {
    saveJson(STORAGE_SURVEYS, list);
  }

  function getInvites() {
    return loadJson(STORAGE_INVITES, []);
  }

  function setInvites(list) {
    saveJson(STORAGE_INVITES, list);
  }

  function getResponses() {
    return loadJson(STORAGE_RESPONSES, []);
  }

  function setResponses(list) {
    saveJson(STORAGE_RESPONSES, list);
  }

  function surveyById(id) {
    return getSurveys().find((s) => s.id === id) || null;
  }

  function respondUrl(surveyId, token) {
    const u = new URL("survey-respond.html", window.location.href);
    u.searchParams.set("s", surveyId);
    u.searchParams.set("t", token);
    return u.toString();
  }

  function normalizePhoneForWhatsApp(phone) {
    const digits = String(phone || "").replace(/\D/g, "");
    return digits;
  }

  function parseRecipientLine(line) {
    const parts = line.split(",").map((p) => p.trim());
    if (parts.length >= 2) {
      return {
        name: parts[0] || "",
        email: parts[1] || "",
        phone: parts[2] || "",
      };
    }
    if (parts.length === 1 && parts[0]) {
      return { name: "", email: parts[0], phone: "" };
    }
    return null;
  }

  function parseRecipientsFromText(text) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const out = [];
    for (const line of lines) {
      const r = parseRecipientLine(line);
      if (r && (r.email || r.phone)) out.push(r);
    }
    return out;
  }

  function parseCsvFile(text) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (!lines.length) return [];
    const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const idx = (names) => {
      for (const n of names) {
        const i = header.indexOf(n);
        if (i >= 0) return i;
      }
      return -1;
    };
    const iName = idx(["name", "full name", "fullname", "candidate", "hiring manager", "hm"]);
    const iEmail = idx(["email", "e-mail", "email address"]);
    const iPhone = idx(["phone", "mobile", "cell", "whatsapp", "sms"]);
    const out = [];
    if (iEmail < 0 && iPhone < 0) {
      return parseRecipientsFromText(lines.join("\n"));
    }
    for (let r = 1; r < lines.length; r++) {
      const cells = lines[r].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const name = iName >= 0 ? cells[iName] || "" : "";
      const email = iEmail >= 0 ? cells[iEmail] || "" : "";
      const phone = iPhone >= 0 ? cells[iPhone] || "" : "";
      if (email || phone) out.push({ name, email, phone });
    }
    return out;
  }

  /** @param {File} file */
  function readSpreadsheetFile(file) {
    return new Promise((resolve, reject) => {
      const name = (file.name || "").toLowerCase();
      const reader = new FileReader();
      reader.onload = () => {
        try {
          if (name.endsWith(".csv") || file.type === "text/csv") {
            resolve(parseCsvFile(String(reader.result || "")));
            return;
          }
          if (
            typeof XLSX !== "undefined" &&
            (name.endsWith(".xlsx") || name.endsWith(".xls"))
          ) {
            const buf = reader.result;
            const wb = XLSX.read(buf, { type: "array" });
            const sheet = wb.Sheets[wb.SheetNames[0]];
            const csv = XLSX.utils.sheet_to_csv(sheet);
            resolve(parseCsvFile(csv));
            return;
          }
          reject(new Error("Use .csv, or .xlsx with a header row (name, email, phone)."));
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = () => reject(reader.error);
      if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
        reader.readAsArrayBuffer(file);
      } else {
        reader.readAsText(file);
      }
    });
  }

  function markInviteSent(token, channel) {
    const list = getInvites();
    const inv = list.find((i) => i.token === token);
    if (!inv) return;
    inv.status = "sent";
    inv.lastSentAt = new Date().toISOString();
    if (channel && !inv.channelsAttempted.includes(channel)) {
      inv.channelsAttempted.push(channel);
    }
    setInvites(list);
    renderInviteTable();
  }

  function mailtoLink(email, subject, body) {
    if (!email) return "";
    return (
      "mailto:" +
      email.trim() +
      "?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(body)
    );
  }

  function smsLink(phone, body) {
    const num = normalizePhoneForWhatsApp(phone);
    if (!num) return "";
    return `sms:${num}?body=${encodeURIComponent(body)}`;
  }

  function whatsappLink(phone, text) {
    const num = normalizePhoneForWhatsApp(phone);
    if (!num) return "";
    return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
  }

  let activeTab = "surveys";
  let editingSurveyId = null;
  let draftRecipients = [];

  function renderTabs() {
    const host = document.getElementById("survey-tabs");
    if (!host) return;
    const tabs = [
      { id: "surveys", label: "Surveys" },
      { id: "distribute", label: "Send & recipients" },
      { id: "responses", label: "Responses & tracking" },
    ];
    host.innerHTML = tabs
      .map(
        (t) =>
          `<button type="button" class="survey-tab${activeTab === t.id ? " survey-tab--active" : ""}" data-tab="${t.id}">${escapeHtml(t.label)}</button>`
      )
      .join("");
    host.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-tab");
        renderTabs();
        renderPanels();
      });
    });
  }

  function renderSurveyList() {
    const host = document.getElementById("survey-list");
    if (!host) return;
    const surveys = getSurveys();
    if (!surveys.length) {
      host.innerHTML =
        '<p class="survey-muted">No surveys yet. Create one to get started.</p>';
      return;
    }
    host.innerHTML = surveys
      .map((s) => {
        const aud =
          s.audience === "hm" ? "Hiring manager" : "Candidate";
        const ms = (
          MILESTONES[s.audience] || []
        ).find((m) => m.id === s.milestone);
        const ml = ms ? ms.label : s.milestone;
        return `
        <article class="survey-card" data-survey-id="${escapeHtml(s.id)}">
          <div class="survey-card__main">
            <h3 class="survey-card__title">${escapeHtml(s.title)}</h3>
            <p class="survey-card__meta">
              <span class="survey-badge survey-badge--${escapeHtml(s.audience)}">${escapeHtml(aud)}</span>
              <span class="survey-card__milestone">${escapeHtml(ml)}</span>
              · ${s.questions.length} question(s)
            </p>
            <p class="survey-card__desc">${escapeHtml(s.description || "")}</p>
          </div>
          <div class="survey-card__actions">
            <button type="button" class="btn btn--primary btn--small js-edit-survey" data-id="${escapeHtml(s.id)}">Edit</button>
            <button type="button" class="btn btn--ghost btn--small js-delete-survey" data-id="${escapeHtml(s.id)}">Delete</button>
          </div>
        </article>`;
      })
      .join("");

    host.querySelectorAll(".js-edit-survey").forEach((btn) => {
      btn.addEventListener("click", () => openEditor(btn.getAttribute("data-id")));
    });
    host.querySelectorAll(".js-delete-survey").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        if (!confirm("Delete this survey? Invites and responses stay in storage until you clear them.")) return;
        setSurveys(getSurveys().filter((s) => s.id !== id));
        renderSurveyList();
        renderDistributeSurveySelect();
        renderResponses();
      });
    });
  }

  function openEditor(id) {
    editingSurveyId = id || null;
    const modal = document.getElementById("survey-editor-modal");
    const title = document.getElementById("editor-title");
    const form = document.getElementById("survey-editor-form");
    if (!modal || !form) return;

    let s = id ? surveyById(id) : null;
    if (!s) {
      s = {
        id: uid(),
        title: "",
        audience: "candidate",
        milestone: "after-interview",
        description: "",
        questions: [defaultQuestion("New question (edit me)", "Experience")],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    title.textContent = id ? "Edit survey" : "Create survey";
    form.innerHTML = buildEditorFormHtml(s);
    modal.hidden = false;
    bindEditorForm(form, s);
  }

  function milestoneOptionsHtml(audience, selectedId) {
    const list = MILESTONES[audience] || MILESTONES.candidate;
    return list
      .map((m) => {
        const sel = m.id === selectedId ? " selected" : "";
        return `<option value="${escapeHtml(m.id)}"${sel}>${escapeHtml(m.label)}</option>`;
      })
      .join("");
  }

  function buildEditorFormHtml(s) {
    const qHtml = s.questions
      .map(
        (q, i) => `
      <div class="survey-q-row" data-q-i="${i}">
        <input type="hidden" class="js-q-id" value="${escapeHtml(q.id)}" />
        <label class="survey-field">
          <span class="survey-field__label">Question ${i + 1}</span>
          <input type="text" class="survey-input js-q-text" value="${escapeHtml(q.text)}" required />
        </label>
        <label class="survey-field">
          <span class="survey-field__label">Theme / dimension</span>
          <input type="text" class="survey-input js-q-dim" value="${escapeHtml(q.dimension || "")}" />
        </label>
        <label class="survey-field">
          <span class="survey-field__label">Type</span>
          <select class="survey-select js-q-type">
            <option value="likert" ${q.type === "likert" ? "selected" : ""}>Scale 1–5</option>
            <option value="text" ${q.type === "text" ? "selected" : ""}>Free text</option>
          </select>
        </label>
        <button type="button" class="btn btn--ghost btn--small js-remove-q">Remove</button>
      </div>`
      )
      .join("");

    return `
      <input type="hidden" class="js-survey-id" value="${escapeHtml(s.id)}" />
      <label class="survey-field">
        <span class="survey-field__label">Title</span>
        <input type="text" class="survey-input js-f-title" value="${escapeHtml(s.title)}" required />
      </label>
      <div class="survey-field-row">
        <label class="survey-field">
          <span class="survey-field__label">Audience</span>
          <select class="survey-select js-f-audience">
            <option value="hm" ${s.audience === "hm" ? "selected" : ""}>Hiring manager</option>
            <option value="candidate" ${s.audience === "candidate" ? "selected" : ""}>Candidate</option>
          </select>
        </label>
        <label class="survey-field">
          <span class="survey-field__label">Milestone anchor</span>
          <select class="survey-select js-f-milestone" data-audience="${escapeHtml(s.audience)}">${milestoneOptionsHtml(s.audience, s.milestone)}</select>
        </label>
      </div>
      <label class="survey-field">
        <span class="survey-field__label">Description / intent</span>
        <textarea class="survey-textarea js-f-desc" rows="3">${escapeHtml(s.description || "")}</textarea>
      </label>
      <div class="survey-questions-block">
        <div class="survey-questions-head">
          <span class="survey-field__label">Questions</span>
          <button type="button" class="btn btn--ghost btn--small" id="editor-add-q">Add question</button>
        </div>
        <div class="survey-questions-list" id="editor-questions">${qHtml}</div>
      </div>
      <div class="survey-modal__footer">
        <button type="button" class="btn btn--ghost" id="editor-cancel">Cancel</button>
        <button type="submit" class="btn btn--primary">Save survey</button>
      </div>
    `;
  }

  function bindEditorForm(form, initial) {
    const audienceSel = form.querySelector(".js-f-audience");
    const milestoneSel = form.querySelector(".js-f-milestone");
    audienceSel.addEventListener("change", () => {
      const aud = audienceSel.value;
      const list = MILESTONES[aud] || MILESTONES.candidate;
      milestoneSel.innerHTML = milestoneOptionsHtml(aud, list[0] ? list[0].id : "other");
    });

    form.querySelector("#editor-add-q").addEventListener("click", () => {
      const list = form.querySelector("#editor-questions");
      const i = list.querySelectorAll(".survey-q-row").length;
      const div = document.createElement("div");
      div.className = "survey-q-row";
      div.dataset.qI = String(i);
      div.innerHTML = `
        <input type="hidden" class="js-q-id" value="" />
        <label class="survey-field">
          <span class="survey-field__label">Question ${i + 1}</span>
          <input type="text" class="survey-input js-q-text" required />
        </label>
        <label class="survey-field">
          <span class="survey-field__label">Theme / dimension</span>
          <input type="text" class="survey-input js-q-dim" />
        </label>
        <label class="survey-field">
          <span class="survey-field__label">Type</span>
          <select class="survey-select js-q-type">
            <option value="likert" selected>Scale 1–5</option>
            <option value="text">Free text</option>
          </select>
        </label>
        <button type="button" class="btn btn--ghost btn--small js-remove-q">Remove</button>`;
      list.appendChild(div);
      div.querySelector(".js-remove-q").addEventListener("click", () => div.remove());
    });

    form.querySelectorAll(".js-remove-q").forEach((btn) => {
      btn.addEventListener("click", () => {
        const row = btn.closest(".survey-q-row");
        const list = form.querySelector("#editor-questions");
        if (list.querySelectorAll(".survey-q-row").length <= 1) return;
        row.remove();
      });
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = form.querySelector(".js-survey-id").value;
      const title = form.querySelector(".js-f-title").value.trim();
      const audience = form.querySelector(".js-f-audience").value;
      const milestone = form.querySelector(".js-f-milestone").value;
      const description = form.querySelector(".js-f-desc").value.trim();
      const qRows = form.querySelectorAll(".survey-q-row");
      const questions = [];
      qRows.forEach((row) => {
        const text = row.querySelector(".js-q-text").value.trim();
        if (!text) return;
        const idEl = row.querySelector(".js-q-id");
        const qid = (idEl && idEl.value.trim()) || uid();
        const dimension = row.querySelector(".js-q-dim").value.trim();
        const type = row.querySelector(".js-q-type").value;
        questions.push({
          id: qid,
          text,
          type: type === "text" ? "text" : "likert",
          dimension: dimension || "General",
        });
      });
      if (!questions.length) {
        alert("Add at least one question.");
        return;
      }
      const now = new Date().toISOString();
      const all = getSurveys();
      const existing = all.find((x) => x.id === id);
      const record = {
        id,
        title,
        audience,
        milestone,
        description,
        questions,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const next = existing
        ? all.map((x) => (x.id === id ? record : x))
        : [...all, record];
      setSurveys(next);
      document.getElementById("survey-editor-modal").hidden = true;
      editingSurveyId = null;
      renderSurveyList();
      renderDistributeSurveySelect();
    });

    form.querySelector("#editor-cancel").addEventListener("click", () => {
      document.getElementById("survey-editor-modal").hidden = true;
    });
  }

  function renderDistributeSurveySelect() {
    const sel = document.getElementById("distribute-survey");
    if (!sel) return;
    const surveys = getSurveys();
    sel.innerHTML =
      '<option value="">Select a survey…</option>' +
      surveys
        .map(
          (s) =>
            `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</option>`
        )
        .join("");
  }

  function renderDistribute() {
    const host = document.getElementById("distribute-panel");
    if (!host) return;
    renderDistributeSurveySelect();
    const ta = document.getElementById("recipient-bulk");
    if (ta && !ta._bound) {
      ta._bound = true;
      ta.placeholder =
        "One recipient per line: Name, email, phone (optional)\nExample: Jane Doe, jane@company.com, 27821234567";
    }
    const fileInput = document.getElementById("recipient-file");
    if (fileInput && !fileInput._bound) {
      fileInput._bound = true;
      fileInput.addEventListener("change", async () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        try {
          const rows = await readSpreadsheetFile(f);
          draftRecipients = rows;
          document.getElementById("recipient-preview-count").textContent =
            String(rows.length) + " recipient(s) loaded from file.";
        } catch (err) {
          alert(err.message || String(err));
        }
        fileInput.value = "";
      });
    }

    const mergeBtn = document.getElementById("merge-manual-recipients");
    if (mergeBtn && !mergeBtn._bound) {
      mergeBtn._bound = true;
      mergeBtn.addEventListener("click", () => {
        const text = document.getElementById("recipient-bulk").value;
        const parsed = parseRecipientsFromText(text);
        draftRecipients = draftRecipients.concat(parsed);
        const seen = new Set();
        draftRecipients = draftRecipients.filter((r) => {
          const k = (r.email || "").toLowerCase() + "|" + normalizePhoneForWhatsApp(r.phone);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        document.getElementById("recipient-preview-count").textContent =
          draftRecipients.length + " recipient(s) in queue.";
        document.getElementById("recipient-bulk").value = "";
      });
    }

    const clearBtn = document.getElementById("clear-recipients");
    if (clearBtn && !clearBtn._bound) {
      clearBtn._bound = true;
      clearBtn.addEventListener("click", () => {
        draftRecipients = [];
        document.getElementById("recipient-preview-count").textContent = "None.";
      });
    }

    const createInvitesBtn = document.getElementById("create-invites");
    if (createInvitesBtn && !createInvitesBtn._bound) {
      createInvitesBtn._bound = true;
      createInvitesBtn.addEventListener("click", () => {
        const surveyId = document.getElementById("distribute-survey").value;
        if (!surveyId) {
          alert("Select a survey.");
          return;
        }
        if (!draftRecipients.length) {
          alert("Add recipients from the text box or upload a file.");
          return;
        }
        const invites = getInvites();
        const now = new Date().toISOString();
        for (const r of draftRecipients) {
          invites.push({
            id: uid(),
            surveyId,
            token: uid(),
            name: r.name || "",
            email: r.email || "",
            phone: r.phone || "",
            channelsAttempted: [],
            createdAt: now,
            lastSentAt: null,
            status: "pending",
          });
        }
        setInvites(invites);
        draftRecipients = [];
        document.getElementById("recipient-preview-count").textContent =
          "Queue cleared — invites created.";
        renderInviteTable();
      });
    }

    renderInviteTable();
  }

  function renderInviteTable() {
    const tbody = document.getElementById("invite-table-body");
    if (!tbody) return;
    const invites = getInvites().slice().reverse();
    const surveys = getSurveys();
    const surveyTitle = (id) => surveys.find((s) => s.id === id)?.title || id;

    if (!invites.length) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="survey-table-empty">No invites yet. Create invites to generate personal links and track “unconnected” recipients (still pending).</td></tr>';
      return;
    }

    tbody.innerHTML = invites
      .map((inv) => {
        const url = respondUrl(inv.surveyId, inv.token);
        const subj = `Your feedback — ${surveyTitle(inv.surveyId)}`;
        const body = `Hi${inv.name ? " " + inv.name : ""},\n\nWe would value your feedback on our recruitment process. Please complete this short survey:\n\n${url}\n\nThank you.`;
        const emailHref =
          inv.email && mailtoLink(inv.email, subj, body);
        const waHref = inv.phone && whatsappLink(inv.phone, body);
        const smsHref = inv.phone && smsLink(inv.phone, body);
        const resp = getResponses().find(
          (r) => r.token === inv.token && r.surveyId === inv.surveyId
        );
        const status = resp
          ? '<span class="survey-pill survey-pill--ok">Completed</span>'
          : inv.status === "sent"
            ? '<span class="survey-pill survey-pill--pending">Sent · no response</span>'
            : '<span class="survey-pill survey-pill--muted">Pending send</span>';

        return `<tr data-token="${escapeHtml(inv.token)}">
          <td>${escapeHtml(inv.name || "—")}</td>
          <td>${escapeHtml(inv.email || "—")}</td>
          <td>${escapeHtml(inv.phone || "—")}</td>
          <td>${escapeHtml(surveyTitle(inv.surveyId).slice(0, 40))}${surveyTitle(inv.surveyId).length > 40 ? "…" : ""}</td>
          <td>${status}</td>
          <td class="survey-actions-cell">
            <button type="button" class="btn btn--ghost btn--tiny js-copy" data-url="${escapeHtml(url)}">Copy link</button>
            ${emailHref ? `<a class="btn btn--ghost btn--tiny js-channel-send" data-channel="email" href="${emailHref}">Email</a>` : "<span class=\"survey-muted\">—</span>"}
            ${waHref ? `<a class="btn btn--ghost btn--tiny js-channel-send" data-channel="whatsapp" href="${escapeHtml(waHref)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
            ${smsHref ? `<a class="btn btn--ghost btn--tiny js-channel-send" data-channel="sms" href="${escapeHtml(smsHref)}">SMS</a>` : ""}
          </td>
        </tr>`;
      })
      .join("");

    if (!tbody._delegateBound) {
      tbody._delegateBound = true;
      tbody.addEventListener("click", (e) => {
        const send = e.target.closest(".js-channel-send");
        if (send && tbody.contains(send)) {
          const tr = send.closest("tr[data-token]");
          const token = tr && tr.getAttribute("data-token");
          const ch = send.getAttribute("data-channel");
          if (token && ch) markInviteSent(token, ch);
          return;
        }
        const copy = e.target.closest(".js-copy");
        if (copy && tbody.contains(copy)) {
          const url = copy.getAttribute("data-url");
          navigator.clipboard.writeText(url).then(
            () => {
              copy.textContent = "Copied";
              setTimeout(() => {
                copy.textContent = "Copy link";
              }, 2000);
            },
            () => {
              prompt("Copy this link:", url);
            }
          );
        }
      });
    }

  }

  function renderResponses() {
    const host = document.getElementById("responses-panel");
    if (!host) return;
    const responses = getResponses().slice().reverse();
    const surveys = getSurveys();
    const surveyTitle = (id) => surveys.find((s) => s.id === id)?.title || id;

    const tbody = document.getElementById("responses-table-body");
    if (!tbody) return;

    if (!responses.length) {
      tbody.innerHTML =
        '<tr><td colspan="4" class="survey-table-empty">No responses yet. Submissions appear here once recipients complete the survey in this browser (same device storage).</td></tr>';
      return;
    }

    tbody.innerHTML = responses
      .map((r) => {
        const inv = getInvites().find((i) => i.token === r.token);
        const who = inv
          ? [inv.name, inv.email].filter(Boolean).join(" · ")
          : "Anonymous / direct link";
        const summary = summarizeAnswers(r);
        return `<tr>
          <td>${escapeHtml(new Date(r.submittedAt).toLocaleString())}</td>
          <td>${escapeHtml(surveyTitle(r.surveyId))}</td>
          <td>${escapeHtml(who)}</td>
          <td class="survey-response-summary">${escapeHtml(summary)}</td>
        </tr>`;
      })
      .join("");
  }

  function summarizeAnswers(r) {
    const vals = Object.values(r.answers || {});
    const nums = vals.filter((v) => typeof v === "number");
    if (nums.length) {
      const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
      return `Avg scale: ${mean.toFixed(2)} · ${vals.length} answer(s)`;
    }
    return vals.length ? `${vals.length} text answer(s)` : "—";
  }

  function renderPanels() {
    document.getElementById("panel-surveys").hidden = activeTab !== "surveys";
    document.getElementById("panel-distribute").hidden = activeTab !== "distribute";
    document.getElementById("panel-responses").hidden = activeTab !== "responses";
    if (activeTab === "surveys") renderSurveyList();
    if (activeTab === "distribute") renderDistribute();
    if (activeTab === "responses") renderResponses();
  }

  function init() {
    seedSurveysIfEmpty();
    renderTabs();
    renderPanels();

    document.getElementById("btn-new-survey")?.addEventListener("click", () => openEditor(null));

    document.getElementById("survey-editor-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "survey-editor-modal") {
        e.currentTarget.hidden = true;
      }
    });

    document.getElementById("reporting-period").textContent =
      typeof DASHBOARD_DATA !== "undefined"
        ? DASHBOARD_DATA.reportingPeriod
        : new Date().getFullYear().toString();
    document.getElementById("scale-label").textContent =
      typeof DASHBOARD_DATA !== "undefined"
        ? DASHBOARD_DATA.scale.label
        : "Survey management · local browser storage";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
