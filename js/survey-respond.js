(function () {
  "use strict";

  const STORAGE_SURVEYS = "valterra-survey-definitions";
  const STORAGE_INVITES = "valterra-survey-invites";
  const STORAGE_RESPONSES = "valterra-survey-responses";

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

  function escapeHtml(text) {
    const d = document.createElement("div");
    d.textContent = text == null ? "" : String(text);
    return d.innerHTML;
  }

  function getParams() {
    const u = new URL(window.location.href);
    return {
      surveyId: u.searchParams.get("s") || "",
      token: u.searchParams.get("t") || "",
    };
  }

  function renderError(msg) {
    const main = document.getElementById("respond-main");
    main.innerHTML = `<p class="survey-respond-error" role="alert">${escapeHtml(msg)}</p>`;
  }

  function renderThanks() {
    const main = document.getElementById("respond-main");
    main.innerHTML =
      '<p class="survey-respond-thanks">Thank you — your feedback has been recorded.</p><p class="survey-muted">You can close this page.</p>';
  }

  function init() {
    const { surveyId, token } = getParams();
    const main = document.getElementById("respond-main");
    if (!surveyId || !token) {
      renderError("This link is missing survey or recipient details. Please use the link you were sent.");
      return;
    }

    const surveys = loadJson(STORAGE_SURVEYS, []);
    const survey = surveys.find((s) => s.id === surveyId);
    if (!survey) {
      renderError("This survey is not available. It may have been removed or the link was created on another device.");
      return;
    }

    const invites = loadJson(STORAGE_INVITES, []);
    const invite = invites.find(
      (i) => i.surveyId === surveyId && i.token === token
    );
    if (!invite) {
      renderError("This invite link is not recognised. Ask your recruiter to send a fresh link from Survey management.");
      return;
    }

    const responses = loadJson(STORAGE_RESPONSES, []);
    if (responses.some((r) => r.surveyId === surveyId && r.token === token)) {
      renderThanks();
      return;
    }

    document.getElementById("respond-title").textContent = survey.title;
    const meta = document.getElementById("respond-meta");
    if (survey.description) {
      meta.textContent = survey.description;
      meta.hidden = false;
    }

    const form = document.getElementById("respond-form");
    const fields = document.getElementById("respond-fields");
    fields.innerHTML = survey.questions
      .map((q) => {
        if (q.type === "text") {
          return `<label class="survey-field">
            <span class="survey-field__label">${escapeHtml(q.text)}</span>
            <textarea name="${escapeHtml(q.id)}" class="survey-textarea" rows="3" required></textarea>
          </label>`;
        }
        return `<fieldset class="survey-likert-fieldset">
          <legend class="survey-field__label">${escapeHtml(q.text)}</legend>
          <div class="survey-likert-options">
            ${[1, 2, 3, 4, 5]
              .map(
                (n) =>
                  `<label class="survey-likert-opt"><input type="radio" name="${escapeHtml(q.id)}" value="${n}" required /> <span>${n}</span></label>`
              )
              .join("")}
          </div>
        </fieldset>`;
      })
      .join("");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const answers = {};
      for (const q of survey.questions) {
        const v = fd.get(q.id);
        if (q.type === "likert") {
          answers[q.id] = v ? Number(v) : null;
        } else {
          answers[q.id] = v ? String(v).trim() : "";
        }
      }
      const next = loadJson(STORAGE_RESPONSES, []);
      next.push({
        id: "resp-" + Date.now().toString(36),
        surveyId,
        token,
        answers,
        submittedAt: new Date().toISOString(),
      });
      saveJson(STORAGE_RESPONSES, next);
      renderThanks();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
