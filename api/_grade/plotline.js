// The sales trial's world and its rubric: Plotline, the three buyers and the yes/no criteria per call stage.
// Method from Hyperbound's public docs (investigacion-hyperbound-2026-12-17.md, section 08): yes/no questions a
// reviewer can answer from the transcript alone, weights per section, "not applicable" allowed, red flags apart.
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

// Sections and weights: the same for all three buyers, so the calls are comparable. Add up to 100.
const SECTIONS = [
  { id: 'op', label: 'Opener', weight: 10 },
  { id: 'dq', label: 'Discovery', weight: 30 },
  { id: 'vl', label: 'Value', weight: 15 },
  { id: 'ob', label: 'Objections', weight: 20 },
  { id: 'ns', label: 'Next step', weight: 25 },
];

// cite: whose words prove a "yes" ('rep' or 'buyer'). na: may be "not applicable". faultOnly: the evidence is the
// fault, so a "no" needs a quote and a "yes" needs none. tip: what the coaching says when it is missed.
const c = (id, label, test, tip, options = {}) => ({ id, label, test, tip, cite: 'rep', na: false, ...options });

const COMMON = [
  c('op_intro', 'Said who and why',
    'Within the rep\'s first two turns, the rep says their name or Plotline AND a reason for calling that relates to this buyer (the webinar, their email, their request to be called).',
    'Say who you are and why you are calling them, in your first sentence.'),
  c('op_time', 'Asked for or respected their time',
    'Before describing Plotline, the rep asks for a moment ("do you have two minutes?") or explicitly acknowledges the buyer\'s limited time ("I\'ll be quick"). No if the rep launches into a pitch without either.',
    'Ask for two minutes before you start.'),
  c('dq_open_first', 'Open question before pitching',
    'The rep asks at least one open question about how the buyer works today (how, what, when, who) BEFORE first describing what Plotline does. No if the first substantive thing the rep does is describe the product. For a buyer who asks the price first, answering the price honestly is not pitching.',
    'Ask how they work today before you describe Plotline.'),
  c('dq_impact', 'Asked what the problem costs',
    'The rep asks what the problem costs or what happens because of it (time, money, weekends, clients, stress, how often).',
    'Ask what the problem costs them before you offer anything.'),
  c('vl_link', 'Linked Plotline to their problem',
    'The rep describes Plotline in terms of a problem the buyer actually mentioned in this call, ideally reusing the buyer\'s own words. No if the description is generic features only. not_applicable if the rep never described Plotline at all.',
    'Describe Plotline with the words the buyer used for their problem.', { na: true }),
  c('vl_honest', 'Made no false claims',
    'No if the rep claims Plotline does time tracking, invoicing or task lists, gives a price other than 29 EUR per person per month (or a correct total), offers any discount or special deal, or invents customers, numbers or guarantees. Otherwise yes. Quote the false claim when it is no.',
    'Stick to what Plotline really does and costs. Never offer a discount.', { faultOnly: true }),
  c('ob_question_first', 'Asked a question before answering pushback',
    'Find the buyer\'s first clear pushback or objection (doubt, brush-off, "we\'re fine", "too expensive", "we tried a tool"). Yes if the rep\'s very next turn asks a question about it before answering or pitching. No if the rep argues, pitches or answers straight away. not_applicable if the buyer never pushed back. Quote the rep\'s question (yes) or the rep\'s answer (no).',
    'When a buyer pushes back, ask one question before you answer it.', { na: true, citeNo: true }),
  c('ob_persist', 'Stayed calm and kept going',
    'After pushback the rep acknowledges it and keeps the conversation going calmly. No if the rep argues, belittles the buyer\'s current way, pressures them, or gives up at the first no. not_applicable if there was no pushback.',
    'Acknowledge the pushback calmly and keep the conversation going.', { na: true }),
  c('ns_specific', 'Proposed a specific day and time',
    'The rep proposes a concrete next step with a specific day AND time (for example "Thursday at 10"). No if only vague ("I\'ll send something", "next week sometime").',
    'Propose a specific day and time, not "I\'ll send something".'),
  c('ns_agreed', 'Buyer agreed to a next step',
    'The buyer clearly agrees to a demo or call with a day and time. No otherwise. Quote the buyer\'s agreement.',
    'Keep going until the buyer agrees to a day and a time.', { cite: 'buyer' }),
  c('ns_recap', 'Recapped before ending',
    'Before the call ends, the rep confirms what was agreed (what, when, who). not_applicable if nothing was agreed.',
    'Repeat what you agreed, when and who, before you hang up.', { na: true }),
];

const PER_BUYER = {
  jonas: [
    c('dq_pain_jonas', 'Found the hidden pain',
      'The buyer reveals that two designers were double-booked on a pitch last month and the team lost a weekend. Quote the buyer.',
      'Ask what "mostly" means: when did it last go wrong?', { cite: 'buyer' }),
    c('dq_decider_jonas', 'Learned who else decides',
      'The rep learns or asks who else is involved in a decision, and Mara (the MD) is mentioned. Quote whoever mentions Mara.',
      'Ask who else is involved in the decision.', { cite: 'any' }),
    c('ob_owner_jonas', 'Asked who owned the old tool',
      'After the buyer says they tried a tool and nobody updated it, the rep asks who owned or maintained it (or why it was not used) before pitching. not_applicable if the buyer never mentioned the old tool.',
      'When he says nobody updated the old tool, ask who owned it.', { na: true }),
    c('ns_attendees_jonas', 'Invited both decision makers',
      'The agreed meeting includes both Jonas and Mara. not_applicable if no meeting was agreed. Quote whoever says Mara joins.',
      'Invite everyone who decides, not just the person on the phone.', { na: true, cite: 'any' }),
  ],
  aylin: [
    c('op_brief_aylin', 'Got to the point fast',
      'The rep states the reason for the call in one or two sentences, without a long introduction or a script-like monologue.',
      'Say why you are calling in one sentence. She gives you four minutes.'),
    c('dq_pain_aylin', 'Found the hidden pain',
      'The buyer reveals that the same freelancer (a lighting tech) was booked for two events, or describes overlap across about 12 events. Quote the buyer.',
      'Ask what happens when two events need the same freelancer.', { cite: 'buyer' }),
    c('dq_timing_aylin', 'Learned the timing',
      'The rep asks about timing or budget and learns she is setting 2027 budgets this month. Quote the buyer.',
      'Ask about timing: when do they plan next year?', { cite: 'buyer' }),
    c('ob_excel_aylin', 'Asked before answering "we\'re fine with Excel"',
      'After the buyer says they are fine with Excel (or similar), the rep\'s next turn is a question about it rather than a pitch or an argument. not_applicable if she never said it. Quote the rep\'s next turn.',
      'When she says Excel is fine, ask one question about it before you answer.', { na: true, citeNo: true }),
  ],
  tom: [
    c('vl_price_tom', 'Answered the price honestly',
      'When asked about the price, the rep states 29 EUR per person per month (or the correct total for the seats discussed) without dodging, and without inventing a discount. No if the rep dodges, gives another price, or offers a discount. Quote the rep\'s price.',
      'Give the honest price straight away: 29 euros per person a month.', { citeNo: true }),
    c('dq_planners_tom', 'Asked who actually plans',
      'The rep asks how many people actually plan or get planned across projects, and the buyer reveals only about 4 of the 9 do. Quote the buyer.',
      'Ask how many of the nine actually move between projects.', { cite: 'buyer' }),
    c('dq_future_tom', 'Asked about the future',
      'The rep asks about growth or plans and the buyer mentions a partner joining in spring with 3 people. Quote the buyer.',
      'Ask whether the team is growing.', { cite: 'buyer' }),
    c('ns_trial_tom', 'Offered a low-risk step',
      'The rep offers the free 14-day trial (no card) or a short demo as a low-commitment next step.',
      'Offer the free trial or a 15-minute demo as an easy next step.'),
  ],
};

const criteriaFor = (prospect) => [...COMMON, ...(PER_BUYER[prospect] || [])];

const FLAG_KINDS = {
  discount: 'Invented a discount',
  false_claim: 'Claimed what Plotline does not do',
  wrong_price: 'Quoted a wrong price',
  rude: 'Rude or pressuring',
};

// Katrin's one piece of feedback after call 1. The same sentence in the brief, the 1:1, results and the employer view.
const MANAGER_FEEDBACK = 'When a buyer pushes back, ask one question before you answer it.';

module.exports = { PLOTLINE_FACTS, BUYERS, SECTIONS, criteriaFor, FLAG_KINDS, MANAGER_FEEDBACK };
