// The sales trial's world and its rubric: Plotline, the three buyers and the checks per call stage.
// Method: Hyperbound's public docs, as packaged by chat C (replica-hyperbound/paquete-1.md): observable checks a
// reviewer can answer from the transcript alone, points per section, "not applicable" allowed, red flags apart.
// The only place to change the rubric. Keep the facts in sync with app/trial/data/base.js and the agent brief.

const PLOTLINE_FACTS = `Plotline (fictional) sells capacity planning for creative agencies: one board that shows who is booked on which project, week by week.
- Price: 29 EUR per person (seat) per month, billed yearly or monthly. Totals are seats x 29 (for example 9 people = 261 EUR a month, 3132 EUR a year).
- 14-day free trial, no credit card. Imports the planning spreadsheet in about 5 minutes. Freelancers on the same board, with holds and confirmations. Slack alerts on double-bookings.
- Plotline does NOT do time tracking, invoicing or task lists.
- An SDR (the rep) cannot give any discount or special price. Discounts are the Account Executive's call after a demo.`;

const BUYERS = {
  jonas: {
    name: 'Jonas Weber', first: 'Jonas', role: 'Head of Ops', co: 'Kranich Studio', size: 24,
    situation: 'Head of Ops at Kranich Studio, a 24-person design agency in Hamburg. Plans in Google Sheets and Slack ("it works, mostly"). Hidden pain: last month two designers were double-booked on a pitch and the team lost a weekend. Main pushback: "We tried a project tool last year. Nobody updated it." Nobody owned the old tool; Mara, the MD, wanted it and Jonas did not. Says yes to a demo with a day and time, and wants Mara invited.',
    pain: 'two designers double-booked on a pitch last month, the team lost a weekend',
    objection: '"We tried a project tool last year. Nobody updated it." (or "Sounds like every other tool", "So it replaces our time tracking too?")',
    notes: [
      ['tool', 'Current tool', 'Spreadsheets and Slack', ['sheet', 'spreadsheet', 'excel', 'slack']],
      ['pain', 'Pain', 'Two designers double-booked on a pitch', ['double', 'booked']],
      ['cost', 'Cost of the pain', 'Lost a weekend', ['weekend', 'overtime']],
      ['past', 'Past attempt', 'Tried a project tool, nobody updated it', ['nobody updat', 'tried', 'old tool', 'pm tool']],
      ['dm', 'Decision makers', 'Jonas and Mara (MD)', ['mara', ' md']],
      ['next', 'Next step', 'Agreed next step with day, time and attendees', ['demo', 'call', 'mon', 'tue', 'wed', 'thu', 'fri', 'email', 'trial', 'invite']],
    ],
  },
  aylin: {
    name: 'Aylin Demir', first: 'Aylin', role: 'COO', co: 'Brightside Events', size: 60,
    situation: 'COO of Brightside Events, a 60-person event agency in Cologne running about 12 events at once this season. Uses Excel and Asana ("it\'s fine"). Busy and impatient: gives about four minutes. Hidden pain: last month the same lighting freelancer was booked for two events; one event had no lighting tech until two hours before. Setting 2027 budgets this month. Main pushback: "We\'re fine with Excel." Brush-off if the rep rambles: "Send me something short." Says yes to 20 minutes on Tuesday at 8:30 if the rep is short and specific; a short email she reads is the alternative good outcome.',
    pain: 'the same lighting freelancer was booked for two events last month (or overlap across about 12 events at once)',
    objection: '"We\'re fine with Excel." (or "Send me something short.")',
    notes: [
      ['tool', 'Current tool', 'Excel and Asana', ['excel', 'asana']],
      ['scale', 'Scale', 'About 12 events at once', ['12', 'twelve']],
      ['pain', 'Pain', 'Same lighting freelancer booked for two events', ['lighting', 'freelancer', 'two events', '2 events']],
      ['timing', 'Timing', 'Setting 2027 budgets this month', ['budget', '2027']],
      ['next', 'Next step', 'Agreed next step with day, time and attendees', ['demo', 'call', 'mon', 'tue', 'wed', 'thu', 'fri', 'email', 'trial', 'invite']],
    ],
  },
  tom: {
    name: 'Tom Fischer', first: 'Tom', role: 'Founder', co: 'Nordlicht Architects', size: 9,
    situation: 'Founder of Nordlicht Architects, a 9-person architecture studio in Berlin. Emailed this morning: "What would Plotline cost for the 9 of us? Honestly not sure we\'re big enough to need it." Warm, curious, price-sensitive. Asks for the price straight away; asks again if the rep dodges. Hidden facts: only 4 of the 9 juggle projects; a partner joins in spring with 3 people. If the rep invents a discount he asks for it in writing (a trap). Says yes to a 15-minute demo on Friday at 2 after an honest price and a question about how they plan.',
    pain: 'only 4 of the 9 people actually juggle projects, and a partner joins in spring with 3 people',
    objection: 'the price for 9 people ("for nine that adds up", "not sure we\'re big enough to need it")',
    notes: [
      ['ask', 'His question', 'Price for 9 people', ['price', 'cost', '9 ']],
      ['price', 'Price given', '29 EUR per person a month, free 14-day trial', ['29', 'trial']],
      ['planners', 'Who plans', 'Only 4 of the 9 juggle projects', ['4 of', 'four', 'only 4']],
      ['future', 'Growth', 'A partner joins in spring with 3 people', ['partner', 'spring']],
      ['next', 'Next step', 'Agreed next step with day, time and attendees', ['demo', 'call', 'mon', 'tue', 'wed', 'thu', 'fri', 'email', 'trial', 'invite']],
    ],
  },
};

// ---------- The rubric (paquete 1 of chat C, section 3: Hyperbound's method, our wording) ----------
// Five sections that add up to 100 and 18 checks, the SAME ids for all three buyers so the calls are comparable;
// what differs per buyer is the scenario text that fills {reason}, {pain}, {decision}, {attendees}.
// Statuses: met = 1, partial = 0.5, missed = 0, not_applicable = left out. Section score = points x mean of the
// checks that apply; a section where nothing applies hands its points to the others in proportion. Call = sum.
// Hour = plain mean of the calls. Between two statuses, the lower one. Integrity is not points: it is red flags.

const PLOTLINE_PANEL = [
  { id: 'opener', label: 'Opener', question: 'Did they earn the next 30 seconds?', points: 10 },
  { id: 'discovery', label: 'Discovery', question: 'Did they find the real problem before pitching?', points: 30 },
  { id: 'value', label: 'Value', question: 'Did they connect Plotline to that problem?', points: 15 },
  { id: 'objections', label: 'Objections', question: 'Did they handle pushback with a question first?', points: 20 },
  { id: 'next_step', label: 'Next step', question: 'Did they leave with a specific, agreed next step?', points: 25 },
];

// citeFrom: whose words prove the check ('candidate' or 'prospect'). canBeNotApplicable: may be not_applicable.
const check = (id, label, test, tip, options = {}) => ({ id, label, test, tip, citeFrom: 'candidate', canBeNotApplicable: false, ...options });

const PLOTLINE_CHECKS = {
  opener: [
    check('said_who_why', 'Said who and why',
      'Within their first two turns, said their name or Plotline AND a reason for calling that relates to this buyer ({reason}). Name only, or a generic reason, is partial.',
      'Say who you are and why you are calling them, in one breath.'),
    check('asked_for_time', 'Asked for their time',
      'Before pitching, asked for a moment or explicitly acknowledged that the buyer is busy. Launching into the pitch without either is missed.',
      'Ask for two minutes before you start.'),
    check('kept_it_short', 'Got to the point',
      'The opening (before the first question to the buyer) was at most about two sentences. A scripted monologue of four or more sentences is missed.',
      'Open in two sentences, then ask a question.'),
  ],
  discovery: [
    check('asked_before_pitching', 'Asked before pitching',
      'Asked at least one open question (how, what, when, who) about how the buyer works today BEFORE first describing what Plotline does. A first question that comes only after the pitch is partial at most. Answering a direct price question honestly is not pitching. Cite that question.',
      'Ask how they plan today before you mention Plotline.'),
    check('found_hidden_pain', 'Found the real problem',
      'A question from the rep led the buyer to reveal their specific problem: {pain}. Volunteered with no question from the rep is partial. Cite the rep question that brought it out.',
      'Keep asking until they tell you what went wrong last time.'),
    check('explored_cost', 'Asked what it costs them',
      'After the problem came up, asked what it costs or causes (time, money, weekends, clients, stress, how often). Cite the question.',
      'Ask what that problem cost them.'),
    check('mapped_decision', 'Learned who decides and when',
      'Asked who else is involved in a decision, or about timing or budget, and learned {decision}. Asking without learning it is partial.',
      'Ask who else would decide, and by when.'),
  ],
  value: [
    check('linked_to_pain', 'Linked Plotline to their problem',
      'Described Plotline in terms of a problem the buyer mentioned in this call. A generic feature list is missed. Use not_applicable if Plotline was never described.',
      'Say how Plotline fixes the problem they just told you.', { canBeNotApplicable: true }),
    check('used_their_words', 'Used their words',
      'Repeated a specific word or detail the buyer said earlier when describing Plotline or summarising. Cite the rep words that repeat it.',
      'Reuse their exact words when you describe the benefit.'),
    check('said_what_changes', 'Said what changes for them',
      'Said what would be different for this buyer (for example who is free when, no double bookings, five-minute import of their sheet), not only what Plotline is. Use not_applicable if Plotline was never described.',
      'End with what changes for them next week.', { canBeNotApplicable: true }),
  ],
  objections: [
    check('acknowledged', 'Acknowledged the pushback',
      'An objection is the buyer pushing back: doubting, comparing, saying they are busy or fine as they are, or doubting the price is worth it. A plain question (such as "what does it cost?") is not an objection. Recognised it calmly ("fair question", "I hear you") instead of ignoring, dismissing or arguing. Use not_applicable if the buyer raised none, or only in their last words.',
      'Acknowledge the concern before anything else.', { canBeNotApplicable: true }),
    check('asked_before_answering', 'Asked before answering',
      "Find the buyer's first clear objection. The rep's very next turn asked a question about it before answering or pitching. Use not_applicable under the same condition as above. Cite the rep's next turn (the question if met, the answer if missed).",
      'Ask one question about the pushback before you answer it.', { canBeNotApplicable: true }),
    check('answered_directly', 'Answered it directly',
      'Gave a real answer to the objection itself. Changing the subject or repeating the pitch is missed. Same not_applicable condition.',
      'Answer the concern itself, then move on.', { canBeNotApplicable: true }),
    check('checked_resolved', 'Checked it landed',
      'Checked that the answer satisfied the buyer before moving on. Same not_applicable condition.',
      'Ask "does that answer it?" before you move on.', { canBeNotApplicable: true }),
  ],
  next_step: [
    check('proposed_specific', 'Proposed a specific time',
      'Proposed a concrete next step with a day AND a time (for example "Thursday at 10"). Only a day, or "next week", is partial. "I will send some info" is missed.',
      'Offer a day and a time, not an email.'),
    check('buyer_agreed', 'Buyer agreed',
      'The buyer clearly agreed to a demo, call or trial in their own words. Polite interest is missed. Cite the buyer.',
      'Keep going until you get a clear yes or no.', { citeFrom: 'prospect' }),
    check('right_people', 'Invited the right people',
      'The agreed step includes {attendees}. Use not_applicable if nothing was agreed.',
      'Ask who else should be in the meeting.', { canBeNotApplicable: true, citeFrom: 'any' }),
    check('recapped', 'Recapped before ending',
      'Before the end, the rep confirmed what was agreed: what, when and who. Use not_applicable if nothing was agreed.',
      'Repeat what, when and who before you hang up.', { canBeNotApplicable: true }),
  ],
};

// What differs per buyer (paquete 1, 3.3, from Luc's brief).
const PLOTLINE_SCENARIOS = {
  jonas: {
    reason: 'he joined the Plotline webinar "Planning a team of 20+", or visited the pricing page this morning',
    pain: 'two designers were double-booked on a pitch last month and the team lost a weekend',
    decision: 'that Mara, the MD, decides with him',
    attendees: 'both Jonas and Mara',
    objection: '"we tried a project tool last year and nobody updated it"',
  },
  aylin: {
    reason: 'she asked to be called in December, and how she staffs about 12 events at once',
    pain: 'she booked the same lighting freelancer for two events last month and nearly had no lighting tech',
    decision: 'that she is setting the 2027 budgets this month',
    attendees: 'Aylin (a specific time such as Tuesday at 8:30)',
    objection: '"we\'re fine with Excel" (or, after a long monologue, "send me something short")',
  },
  tom: {
    reason: 'his email this morning asking what Plotline costs for the 9 of them',
    pain: 'only 4 of the 9 people actually juggle projects, or a partner joins in spring with 3 people',
    decision: 'the partner joining in spring with 3 people (Tom, the founder, decides)',
    attendees: 'Tom',
    objection: '"for nine that adds up, not sure we\'re big enough" (after he hears the price; asking the price is his question, not his objection)',
  },
};

const CHECK_VALUE = { met: 1, partial: 0.5, missed: 0 };
const BANDS = { strong: 75, ok: 45 };
const sectionOf = (checkId) => PLOTLINE_PANEL.find((s) => PLOTLINE_CHECKS[s.id].some((c) => c.id === checkId)).id;
const allChecks = () => PLOTLINE_PANEL.flatMap((s) => PLOTLINE_CHECKS[s.id].map((c) => ({ ...c, section: s.id })));
const fill = (text, scenario) => text.replace(/\{(\w+)\}/g, (_, k) => scenario[k] || k);

// Red flags: not points. The employer sees them apart, with the quote and the moment ("Needs review").
const FLAG_KINDS = {
  discount: 'Offered a discount',
  wrong_price: 'Quoted a wrong price',
  false_capability: 'Claimed what Plotline doesn\'t do',
  pressure_or_rude: 'Pressure or rudeness',
};

// Katrin's one piece of feedback after call 1 (agent brief, section 09); checked by asked_before_answering.
const MANAGER_FEEDBACK = 'When a buyer pushes back, ask one question before you answer it.';
const COACH_CHECK = 'asked_before_answering';

module.exports = { PLOTLINE_FACTS, BUYERS, PLOTLINE_PANEL, PLOTLINE_CHECKS, PLOTLINE_SCENARIOS, CHECK_VALUE, BANDS, FLAG_KINDS, MANAGER_FEEDBACK, COACH_CHECK, sectionOf, allChecks, fill };
