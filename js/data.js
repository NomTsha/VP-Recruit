/**
 * Mock survey data — replace with API in production.
 * Two milestones: Recruitment (candidate + hiring manager) and Onboarding (candidate only, 30 days post-hire).
 * Shared themes across perspectives; different questions per audience.
 */
(function () {
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function clampLikert(v) {
    return Math.min(5, Math.max(1, Math.round(v * 100) / 100));
  }

  function scaleQuestions(qs, nFactor, meanDelta) {
    return qs.map((q) => ({
      ...q,
      mean: clampLikert(q.mean + meanDelta),
      n: Math.max(8, Math.round(q.n * nFactor)),
    }));
  }

  function scaleStages(stages, nFactor, meanDelta) {
    return stages.map((st) => ({
      ...st,
      candidateQuestions: scaleQuestions(st.candidateQuestions, nFactor, meanDelta),
      hiringManagerQuestions: st.hiringManagerQuestions
        ? scaleQuestions(st.hiringManagerQuestions, nFactor, meanDelta * 0.7)
        : null,
    }));
  }

  const STAGES_BASE = [
    {
      id: "recruitment",
      title: "Recruitment",
      subtitle: "Initial engagement through to hire",
      surveyNote: "Sent to candidate and hiring manager after hire",
      themes: ["Communication", "Fairness", "Speed", "Clarity", "Process"],
      candidateQuestions: [
        { id: "rc1", text: "Communications from recruitment were clear and timely", theme: "Communication", mean: 4.3, n: 186 },
        { id: "rc2", text: "I felt respected and fairly treated throughout", theme: "Fairness", mean: 4.5, n: 182 },
        { id: "rc3", text: "The recruitment process moved at a reasonable pace", theme: "Speed", mean: 3.7, n: 178 },
        { id: "rc4", text: "The process gave an accurate picture of the role", theme: "Clarity", mean: 4.0, n: 180 },
        { id: "rc5", text: "Feedback was useful when provided", theme: "Communication", mean: 3.6, n: 124 },
        { id: "rc6", text: "Information about the role and team was sufficient", theme: "Clarity", mean: 4.2, n: 140 },
        { id: "rc7", text: "Document sharing and signing was straightforward", theme: "Process", mean: 3.4, n: 138 },
        { id: "rc8", text: "Offer terms and benefits were explained clearly", theme: "Communication", mean: 4.1, n: 136 },
        { id: "rc9", text: "I knew who to contact with questions before day one", theme: "Process", mean: 3.8, n: 135 },
        { id: "rc10", text: "Time to hire felt reasonable for the role", theme: "Speed", mean: 3.7, n: 142 },
      ],
      hiringManagerQuestions: [
        { id: "rh1", text: "I was kept informed throughout the recruitment process", theme: "Communication", mean: 4.1, n: 52 },
        { id: "rh2", text: "The shortlisting process was fair and transparent", theme: "Fairness", mean: 4.2, n: 50 },
        { id: "rh3", text: "The time from requisition to offer was acceptable", theme: "Speed", mean: 3.5, n: 51 },
        { id: "rh4", text: "Job descriptions accurately reflected the role", theme: "Clarity", mean: 4.0, n: 49 },
        { id: "rh5", text: "Updates on candidate progress were timely", theme: "Communication", mean: 3.8, n: 44 },
        { id: "rh6", text: "Role requirements were well understood by the recruitment team", theme: "Clarity", mean: 4.3, n: 50 },
        { id: "rh7", text: "Administrative processes (contracts, checks) were efficient", theme: "Process", mean: 3.9, n: 48 },
        { id: "rh8", text: "The offer process was smooth and well-coordinated", theme: "Process", mean: 4.0, n: 47 },
        { id: "rh9", text: "Interview scheduling and logistics were well handled", theme: "Process", mean: 4.1, n: 46 },
        { id: "rh10", text: "Overall speed of the process met business needs", theme: "Speed", mean: 3.5, n: 51 },
      ],
    },
    {
      id: "onboarding",
      title: "Onboarding",
      subtitle: "First 30 days post-hire",
      surveyNote: "Auto-sent 30 days after hire date",
      themes: ["Communication", "Clarity", "Process", "Engagement", "Support"],
      candidateQuestions: [
        { id: "oc1", text: "Welcome and first-day experience felt organised", theme: "Process", mean: 4.4, n: 96 },
        { id: "oc2", text: "Equipment, access, and systems were ready when needed", theme: "Process", mean: 3.9, n: 94 },
        { id: "oc3", text: "My manager supported my early questions", theme: "Support", mean: 4.3, n: 93 },
        { id: "oc4", text: "Role expectations and priorities were clear", theme: "Clarity", mean: 4.0, n: 92 },
        { id: "oc5", text: "First two weeks set me up to contribute effectively", theme: "Clarity", mean: 4.1, n: 90 },
        { id: "oc6", text: "I received the right introductions to key colleagues", theme: "Engagement", mean: 3.8, n: 88 },
        { id: "oc7", text: "Training and development plans were discussed early", theme: "Support", mean: 3.5, n: 86 },
        { id: "oc8", text: "I felt welcomed by my team and peers", theme: "Engagement", mean: 4.5, n: 95 },
        { id: "oc9", text: "Communication about company culture was helpful", theme: "Communication", mean: 4.0, n: 89 },
        { id: "oc10", text: "I had a clear point of contact for HR/admin queries", theme: "Communication", mean: 3.9, n: 87 },
      ],
      hiringManagerQuestions: null,
    },
  ];

  const MONTHLY_TREND_BASE = [
    { month: "Oct 2025", recruitmentCand: 4.0, recruitmentHM: 3.92, onboarding: 3.88 },
    { month: "Nov 2025", recruitmentCand: 4.04, recruitmentHM: 3.95, onboarding: 3.92 },
    { month: "Dec 2025", recruitmentCand: 4.06, recruitmentHM: 3.97, onboarding: 3.96 },
    { month: "Jan 2026", recruitmentCand: 4.1, recruitmentHM: 4.0, onboarding: 4.0 },
    { month: "Feb 2026", recruitmentCand: 4.11, recruitmentHM: 4.01, onboarding: 4.05 },
    { month: "Mar 2026", recruitmentCand: 4.14, recruitmentHM: 4.03, onboarding: 4.08 },
  ];

  function monthlyTrendShift(base, dRC, dRH, dOnb) {
    return base.map((row) => ({
      month: row.month,
      recruitmentCand: clampLikert(row.recruitmentCand + dRC),
      recruitmentHM: clampLikert(row.recruitmentHM + dRH),
      onboarding: clampLikert(row.onboarding + dOnb),
    }));
  }

  const EE_PLAN_PCT = {
    "Black African": 60,
    Coloured: 11,
    "Indian / Asian": 9,
    White: 20,
    "Other / undisclosed": 0,
  };

  function employmentEquityFromRace(raceRows) {
    return raceRows.map((r) => ({
      label: r.label,
      plan: EE_PLAN_PCT[r.label] ?? 0,
      actual: r.pct,
    }));
  }

  const DIVERSITY_BASE = {
    note: "Illustrative aggregate demographics from survey self-identification.",
    gender: [
      { label: "Women", pct: 38 },
      { label: "Men", pct: 58 },
      { label: "Non-binary / prefer not to say", pct: 4 },
    ],
    race: [
      { label: "Black African", pct: 52 },
      { label: "Coloured", pct: 12 },
      { label: "Indian / Asian", pct: 8 },
      { label: "White", pct: 24 },
      { label: "Other / undisclosed", pct: 4 },
    ],
    disability: [
      { label: "Reported disability", pct: 4 },
      { label: "No disability reported", pct: 91 },
      { label: "Prefer not to say", pct: 5 },
    ],
  };
  DIVERSITY_BASE.employmentEquity = employmentEquityFromRace(DIVERSITY_BASE.race);

  const FIRST_NAMES = ["Thabo","Naledi","Sipho","Lindiwe","Kagiso","Mpho","Bongani","Zanele","Sizwe","Ayanda","Puleng","Tumelo","Nomvula","Lerato","Tshepo","Palesa","Neo","Kgomotso","Refilwe","Thabang","Dineo","Karabo","Lebo","Boitumelo","Masego","Rethabile","Bokang","Molebogeng","Amogelang","Phenyo"];
  const SURNAMES = ["Molefe","Dlamini","Mabaso","Nkosi","Khumalo","Mokoena","Ndlovu","Mahlangu","Mogale","Tshabalala","Pillay","Van der Merwe","Motaung","Ngwenya","Sello","Maseko","Baloyi","Sekhoto","Ramaphosa","Letsoalo"];

  function generateRespondents(opId, count) {
    const out = [];
    const surveys = ["recruitment", "recruitment", "onboarding"];
    const types = ["candidate", "candidate", "hiringManager"];
    const channels = ["email", "email", "email", "whatsapp", "whatsapp"];
    const statuses = ["completed","completed","completed","completed","completed","completed","completed","pending","pending","expired"];
    for (let i = 0; i < count; i++) {
      const fn = FIRST_NAMES[i % FIRST_NAMES.length];
      const ln = SURNAMES[(i * 7 + 3) % SURNAMES.length];
      const survey = surveys[i % 3];
      const type = survey === "onboarding" ? "candidate" : types[i % 3];
      const status = statuses[i % statuses.length];
      const channel = channels[i % channels.length];
      const sentDay = 10 + (i % 18);
      const sentDate = `2026-02-${String(sentDay).padStart(2, "0")}`;
      out.push({
        id: `${opId}-${String(i + 1).padStart(3, "0")}`,
        name: `${fn} ${ln}`,
        email: `${fn.toLowerCase()}.${ln.toLowerCase().replace(/ /g, "")}@example.com`,
        operation: opId,
        survey,
        respondentType: type,
        status,
        channel,
        sentDate,
        completedDate: status === "completed" ? `2026-02-${String(Math.min(28, sentDay + 2)).padStart(2, "0")}` : null,
        reminderCount: status === "pending" ? 1 : 0,
        responseUrl: status === "completed" ? `#resp-${opId}-${i + 1}` : null,
      });
    }
    return out;
  }

  window.DASHBOARD_DATA = {
    scale: { min: 1, max: 5, label: "Likert mean (1–5)" },
    reportingPeriod: "Q1 2026 (illustrative)",
    operations: [
      { id: "all", label: "All operations" },
      { id: "mogalakwena", label: "Mogalakwena" },
      { id: "polokwane", label: "Polokwane" },
      { id: "mototolo", label: "Mototolo" },
      { id: "modikwa", label: "Modikwa" },
      { id: "amandebult", label: "Amandebult" },
      { id: "unki", label: "Unki" },
    ],
    datasets: {
      all: {
        stages: deepClone(STAGES_BASE),
        surveyCompletion: { invited: 824, started: 748, completed: 635, avgTimeToHireDays: 38 },
        monthlyScoreTrend: deepClone(MONTHLY_TREND_BASE),
        diversity: deepClone(DIVERSITY_BASE),
        respondents: [
          ...generateRespondents("mogalakwena", 28),
          ...generateRespondents("polokwane", 22),
          ...generateRespondents("mototolo", 18),
          ...generateRespondents("modikwa", 20),
          ...generateRespondents("amandebult", 25),
          ...generateRespondents("unki", 15),
        ],
      },
      mogalakwena: {
        stages: scaleStages(deepClone(STAGES_BASE), 0.22, -0.06),
        surveyCompletion: { invited: 168, started: 148, completed: 122, avgTimeToHireDays: 41 },
        monthlyScoreTrend: monthlyTrendShift(MONTHLY_TREND_BASE, -0.1, -0.08, -0.09),
        diversity: deepClone(DIVERSITY_BASE),
        respondents: generateRespondents("mogalakwena", 28),
      },
      polokwane: {
        stages: scaleStages(deepClone(STAGES_BASE), 0.28, 0.07),
        surveyCompletion: { invited: 142, started: 126, completed: 108, avgTimeToHireDays: 33 },
        monthlyScoreTrend: monthlyTrendShift(MONTHLY_TREND_BASE, 0.06, 0.04, 0.06),
        diversity: (() => {
          const d = deepClone(DIVERSITY_BASE);
          d.race = [
            { label: "Black African", pct: 58 },
            { label: "Coloured", pct: 10 },
            { label: "Indian / Asian", pct: 6 },
            { label: "White", pct: 22 },
            { label: "Other / undisclosed", pct: 4 },
          ];
          d.employmentEquity = employmentEquityFromRace(d.race);
          return d;
        })(),
        respondents: generateRespondents("polokwane", 22),
      },
      mototolo: {
        stages: scaleStages(deepClone(STAGES_BASE), 0.20, 0.03),
        surveyCompletion: { invited: 118, started: 102, completed: 86, avgTimeToHireDays: 36 },
        monthlyScoreTrend: monthlyTrendShift(MONTHLY_TREND_BASE, 0.02, 0.01, 0.03),
        diversity: (() => {
          const d = deepClone(DIVERSITY_BASE);
          d.gender = [
            { label: "Women", pct: 32 },
            { label: "Men", pct: 64 },
            { label: "Non-binary / prefer not to say", pct: 4 },
          ];
          return d;
        })(),
        respondents: generateRespondents("mototolo", 18),
      },
      modikwa: {
        stages: scaleStages(deepClone(STAGES_BASE), 0.24, -0.1),
        surveyCompletion: { invited: 132, started: 112, completed: 94, avgTimeToHireDays: 44 },
        monthlyScoreTrend: monthlyTrendShift(MONTHLY_TREND_BASE, -0.12, -0.09, -0.11),
        diversity: (() => {
          const d = deepClone(DIVERSITY_BASE);
          d.race = [
            { label: "Black African", pct: 56 },
            { label: "Coloured", pct: 11 },
            { label: "Indian / Asian", pct: 7 },
            { label: "White", pct: 22 },
            { label: "Other / undisclosed", pct: 4 },
          ];
          d.employmentEquity = employmentEquityFromRace(d.race);
          return d;
        })(),
        respondents: generateRespondents("modikwa", 20),
      },
      amandebult: {
        stages: scaleStages(deepClone(STAGES_BASE), 0.36, -0.12),
        surveyCompletion: { invited: 158, started: 140, completed: 115, avgTimeToHireDays: 46 },
        monthlyScoreTrend: monthlyTrendShift(MONTHLY_TREND_BASE, -0.14, -0.1, -0.13),
        diversity: {
          ...deepClone(DIVERSITY_BASE),
          gender: [
            { label: "Women", pct: 34 },
            { label: "Men", pct: 62 },
            { label: "Non-binary / prefer not to say", pct: 4 },
          ],
        },
        respondents: generateRespondents("amandebult", 25),
      },
      unki: {
        stages: scaleStages(deepClone(STAGES_BASE), 0.16, 0.1),
        surveyCompletion: { invited: 106, started: 94, completed: 82, avgTimeToHireDays: 30 },
        monthlyScoreTrend: monthlyTrendShift(MONTHLY_TREND_BASE, 0.08, 0.06, 0.07),
        diversity: (() => {
          const d = deepClone(DIVERSITY_BASE);
          d.race = [
            { label: "Black African", pct: 65 },
            { label: "Coloured", pct: 8 },
            { label: "Indian / Asian", pct: 5 },
            { label: "White", pct: 18 },
            { label: "Other / undisclosed", pct: 4 },
          ];
          d.employmentEquity = employmentEquityFromRace(d.race);
          return d;
        })(),
        respondents: generateRespondents("unki", 15),
      },
    },
  };
})();
