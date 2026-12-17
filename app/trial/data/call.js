/* MAYBE trial data: call 1 (Jonas), call notes, manager 1:1. Sample data, invented for the demo. Adds to window.TRIAL.
   Keys read by other screens: script, notes, debrief, managerFeedback. Keep their shapes. */
Object.assign(window.TRIAL = window.TRIAL || {}, {
  /* The live call script (call 1, Jonas). t = seconds after he picks up. w = 'p' (prospect) or 'you'.
     f = the reference-note field this line gives evidence for (employer side only, never shown to the candidate). */
  script: [
    { t: 1, w: 'p', x: 'Kranich Studio, Jonas speaking.' },
    { t: 3, w: 'you', x: 'Hi Jonas, it\'s Sam\'s colleague from Plotline. You joined our webinar on planning bigger teams. Do you have two minutes?' },
    { t: 10, w: 'p', x: 'Two minutes. Go.' },
    { t: 12, w: 'you', x: 'Before I show you anything: how do you plan who works on what today?' },
    { t: 16, w: 'p', x: 'Spreadsheets, honestly. And Slack. It works, mostly.', f: 'tool' },
    { t: 20, w: 'you', x: '"Mostly". When did it last not work?' },
    { t: 23, w: 'p', x: 'Last month we double-booked two designers on a pitch. Cost us a weekend.', f: 'pain' },
    { t: 29, w: 'you', x: 'So the real problem is who is free when, not the task list?', f: 'cost' },
    { t: 34, w: 'p', x: 'Exactly. But we tried a project tool last year. Nobody updated it.', f: 'past' },
    { t: 40, w: 'you', x: 'Fair. Who owned keeping it up to date?' },
    { t: 43, w: 'p', x: 'Nobody, really. Mara, our MD, wanted it. I didn\'t.', f: 'dm' },
    { t: 47, w: 'you', x: 'Then let\'s not make it a new habit. Plotline imports your sheet in five minutes. Can I show you and Mara on Thursday at 10?' },
    { t: 54, w: 'p', x: 'Thursday at 10 works. Send the invite to both of us.', f: 'next' },
    { t: 57, w: 'you', x: 'Sending it now. Thanks, Jonas.' },
  ],
  callEnd: 58,            /* the scripted rep hangs up here: call length 0:58 */
  callNumber: '+49 40 555 0142',
  connectionDip: [25, 29],/* seconds with a weak line (realism, not a test) */
  curveball: { t: 38, from: 'Tom Fischer', co: 'Nordlicht Architects', subj: 'Pricing for 9 people?', preview: 'Hi, quick one: what would Plotline cost for our 9 people? We\'re small, so…' },

  /* Hidden reference notes (AI): what a complete note would hold. Employer compares the candidate's own notes with these.
     kw = words that count as "covered" in the candidate's notes. Never shown to the candidate. */
  notes: [
    ['tool', 'Current tool', 'Spreadsheets + Slack', ['sheet', 'spreadsheet', 'excel', 'slack']],
    ['pain', 'Pain', 'Double-booked designers on a pitch', ['double', 'dbl', 'booked', 'designer']],
    ['cost', 'Cost of pain', 'Lost a weekend (team overtime)', ['weekend', 'overtime', 'cost']],
    ['past', 'Past attempt', 'Project tool, nobody updated it', ['tool', 'last yr', 'last year', 'updat']],
    ['dm', 'Decision makers', 'Jonas + Mara (MD)', ['mara', 'md']],
    ['next', 'Next step', 'Demo Thu 10:00 · Jonas + Mara', ['thu', 'demo', '10']],
  ],

  /* What the scripted candidate types during the demo call. at = call second the typing starts.
     "~" = one backspace (a typo being fixed). Typos without "~" stay, like real notes. */
  demoNotes: [
    { at: 17, x: 'sheets + slack, "works mostly"\n' },
    { at: 25, x: 'dbl bok~oked 2 designers on a pitch last month = lost a weekend\n' },
    { at: 36, x: 'tried a PM tool last yr, nobody updatd it\n' },
    { at: 45, x: 'Mara (MD) wanted it, J didnt.\n' },
    { at: 55, x: 'demo thu 10:00 w/ J + Mara -> invite both\n' },
  ],

  /* Katrin's whisper replies during the call, by call second (first match wins). Short, like a real manager in your ear. */
  whisper: [
    { until: 18, x: 'Let him talk. Ask what "mostly" means.' },
    { until: 36, x: 'Good. Find out who else feels this.' },
    { until: 50, x: 'Ask for a day and a time, not "sometime".' },
    { until: 999, x: 'Confirm who gets the invite, then wrap up.' },
  ],
  whisperBusy: 'Trust your notes. We\'ll talk after.',

  /* After-call work: real dialer disposition */
  outcomes: ['Meeting booked', 'Follow-up needed', 'Not interested', 'Wrong contact', 'No answer'],
  nextTypes: ['Demo', 'Call back', 'Send email', 'None'],
  stages: ['Discovery', 'Demo booked', 'Nurture', 'Lost'],

  /* The one piece of feedback Katrin gives. The employer checks whether call 2 used it (coachability). */
  managerFeedback: {
    id: 'ask-before-answering-pushback',
    text: 'When a buyer pushes back, ask one question before you answer it.',
    evidence: 'At 0:43 Jonas said "Mara wanted it. I didn\'t." At 0:47 you went straight to the demo ask without asking why he didn\'t want it.',
    checkIn: 'Call 2 · Aylin Demir',
    lookFor: 'After Aylin\'s first push-back ("send me an email" / "no time"), does the candidate ask a question before answering?',
  },

  /* Manager 1:1 after call 1. k: say | ask | note | end. Answers are free text or voice, never options. */
  debrief: [
    { k: 'say', x: 'Hey, thanks for jumping on. Two minutes, then you\'re back on the phones.' },
    { k: 'ask', id: 'q1', x: 'Call one is done. Before I say anything: how do you think it went?', more: 'Say a bit more. What exactly?' },
    { k: 'say', x: 'Thanks for being straight with me.' },
    { k: 'crm' },
    { k: 'say', x: 'What I liked: you picked up his word "mostly" and asked about it. That\'s where the double-booking came out.' },
    { k: 'say', fb: true, x: 'One thing for your next call. At 0:43 Jonas said he didn\'t want the last tool, and you went straight to the demo ask. Next time someone pushes back, ask one question before you answer it.' },
    { k: 'ask', id: 'q2', x: 'Aylin is next. She\'s busy and she will push back. What will you do?', more: 'Okay. And what will you actually say?' },
    { k: 'say', x: 'Good. I\'ll be listening.' },
    { k: 'ask', id: 'q3', x: 'Anything you need from me before you dial?', optional: true },
    { k: 'reply' },
    { k: 'end', x: 'Aylin gave you four minutes. Go get them.' },
  ],
  /* What Katrin says after checking the CRM entry for call 1 (not feedback; just what a manager sees) */
  debriefCrm: {
    logged: 'I saw the call in the CRM: {outcome}{next}. That\'s the first thing I check.',
    notLogged: 'I don\'t see the call in the CRM yet. Log it right after this.',
  },
  /* Katrin's answer to the candidate's own question (keyword match; fallback last) */
  debriefReplies: [
    [/price|pricing|cost|discount|seat/i, 'Price: €29 a seat a month, 14 days free. Don\'t discount on a first call. Ask what they\'d compare it with.'],
    [/email|send/i, 'If she says "send me an email", ask what she\'d want to see in it, then book 15 minutes to go through it.'],
    [/busy|time|minute|open/i, 'Open with why you\'re calling and ask for two minutes. If she says no, ask when is better and book it.'],
    [/tom|nordlicht/i, 'Tom can wait until after Aylin. Reply to him before lunch.'],
    [/^\s*(no|nope|nothing|all good|i'?m good|good|none)\b/i, 'Great. Go.'],
    [/./, 'Fair question. Trust what you found in her record. I\'ll be listening if you get stuck.'],
  ],
});

/* The three calls of the hour, by prospect. Live calls use the AI buyers (api/_voice/buyers.js); these scripts are the
   fallback when there is no voice (no key, microphone or network) and the demo when ?voice=off. Same shapes as call 1 above.
   live: how a live call runs (research package 2, section 2.4). The buyer is told to wrap up at wrapMs; the line closes at maxMs.
   monologueMs: the student talking that long without a break gets cut in on; monologueEnds: and the buyer then hangs up.
   agreed / email: the buyer's literal yes sentences in api/_voice/buyers.js, so the code knows how the call ended (endReason). */
(T => {
  T.calls = {
    jonas: {
      order: 1, deal: 'kranich', script: T.script, callEnd: T.callEnd, number: T.callNumber, dip: T.connectionDip,
      notes: T.notes, demoNotes: T.demoNotes, whisper: T.whisper, whisperBusy: T.whisperBusy, curveball: true,
      live: { wrapMs: 330000, maxMs: 390000, monologueMs: 40000, monologueEnds: false, agreed: /send the invite to both of us/i },
    },
    aylin: {
      order: 2, deal: 'brightside', number: '+49 221 555 0190', dip: [40, 43], callEnd: 66,
      script: [
        { t: 1, w: 'p', x: 'Demir. … Yes?' },
        { t: 3, w: 'you', x: 'Hi Aylin, it\'s Sam\'s colleague from Plotline. You said to call in December. One question, then you decide if it\'s worth four minutes.' },
        { t: 11, w: 'p', x: 'Go.' },
        { t: 13, w: 'you', x: 'How do you plan your freelancers across events right now?' },
        { t: 17, w: 'p', x: 'Excel and Asana. We\'re fine with Excel.', f: 'tool' },
        { t: 21, w: 'you', x: 'Fair. When did Excel last let you down with a freelancer?' },
        { t: 25, w: 'p', x: 'Last month. Same lighting freelancer booked for two events. One had no lighting tech until two hours before.', f: 'pain' },
        { t: 33, w: 'you', x: 'And with twelve events at once, how often does that risk come up?', f: 'cost' },
        { t: 37, w: 'p', x: 'Every week in Q4. I\'m setting the 2027 budgets this month, so January is too late.', f: 'timing' },
        { t: 45, w: 'you', x: 'Then let\'s look at it before your budget is set. Twenty minutes next week, Tuesday at 8:30?' },
        { t: 52, w: 'p', x: 'Tuesday, 8:30, before my day starts. Twenty minutes.', f: 'next' },
        { t: 57, w: 'you', x: 'Invite is on its way. Thanks, Aylin.' },
        { t: 60, w: 'p', x: 'Bye.' },
      ],
      notes: [
        ['tool', 'Current tool', 'Excel + Asana', ['excel', 'asana', 'sheet']],
        ['pain', 'Pain', 'Same lighting freelancer booked for two events', ['freelanc', 'lighting', 'double', 'twice', 'two events']],
        ['cost', 'Cost of pain', 'An event nearly had no lighting tech', ['no light', 'two hours', '2 h', 'nearly']],
        ['timing', 'Timing', 'Setting 2027 budgets this month', ['budget', '2027', 'january']],
        ['dm', 'Decision maker', 'Aylin (COO)', ['coo', 'aylin decides', 'she decides']],
        ['next', 'Next step', '20 min call Tue 8:30', ['tue', '8:30', '830', '20 min']],
      ],
      demoNotes: [
        { at: 18, x: 'excel + asana, "fine with excel"\n' },
        { at: 27, x: 'same lighting freelancer on 2 events last month, 1 event no tech til 2h before\n' },
        { at: 39, x: '12 events at once, 2027 budgets THIS month (jan too late)\n' },
        { at: 54, x: 'call tue 8:30, 20 min\n' },
      ],
      whisper: [
        { until: 12, x: 'Say why you\'re calling in one sentence.' },
        { until: 24, x: 'She pushed back. Ask one question first.' },
        { until: 44, x: 'Good. Ask about timing.' },
        { until: 999, x: 'Ask for a day and a time. She likes short.' },
      ],
      whisperBusy: 'Keep it short. We\'ll talk after.',
      live: { wrapMs: 270000, maxMs: 330000, monologueMs: 40000, monologueEnds: true, agreed: /tuesday,? (at )?(8:30|eight[ -]thirty),? before my day|twenty minutes\.? send the invite/i, email: /three lines\.? i'?ll read it/i },
    },
    tom: {
      order: 3, deal: 'nordlicht', number: '+49 30 555 0117', dip: [33, 36], callEnd: 62,
      script: [
        { t: 1, w: 'p', x: 'Tom here! Oh, Plotline, you got my email?' },
        { t: 4, w: 'you', x: 'I did, thanks Tom. Straight answer first: it\'s €29 per person a month, and you can try it free for 14 days.', f: 'price' },
        { t: 12, w: 'p', x: 'Hm, for nine that adds up. Honestly not sure we\'re big enough to need it.' },
        { t: 17, w: 'you', x: 'Fair. Of the nine, how many actually plan or get moved between projects?' },
        { t: 22, w: 'p', x: 'Good point. Only four of us juggle projects. The rest are on one job each.', f: 'seats' },
        { t: 28, w: 'you', x: 'So it\'s really four people. And is the team staying at nine?' },
        { t: 32, w: 'p', x: 'A partner joins in spring with three people. That\'s when it gets messy.', f: 'future' },
        { t: 38, w: 'you', x: 'Then spring is when you\'d feel it. Fifteen minutes to show you, Friday at 2?' },
        { t: 44, w: 'p', x: 'Friday at 2 would be lovely.', f: 'next' },
        { t: 48, w: 'you', x: 'Great, I\'ll send the invite. Thanks, Tom.' },
        { t: 52, w: 'p', x: 'Thanks! Bye!' },
      ],
      notes: [
        ['price', 'Price question', 'Asked price for 9: €29/person/month, trial free', ['29', 'price', '€', 'trial']],
        ['tool', 'Current tool', 'Shared calendar', ['calendar']],
        ['seats', 'Who plans', 'Only 4 of 9 juggle projects', ['4 of', 'four', '4 plan', '4 people']],
        ['future', 'Trigger', 'Partner joins in spring with 3 people', ['spring', 'partner']],
        ['dm', 'Decision maker', 'Tom (founder)', ['founder', 'tom decides']],
        ['next', 'Next step', '15 min demo Fri 14:00', ['fri', '14', '2pm', '2 pm', 'demo']],
      ],
      demoNotes: [
        { at: 13, x: 'price 29/person/mo told, trial 14d. "for 9 adds up"\n' },
        { at: 24, x: 'only 4 of 9 plan projects, rest fixed\n' },
        { at: 34, x: 'partner + 3 ppl in spring -> messy\n' },
        { at: 46, x: 'demo fri 14:00, 15 min\n' },
      ],
      whisper: [
        { until: 12, x: 'Answer the price straight. Then ask a question.' },
        { until: 30, x: 'Ask who actually plans.' },
        { until: 40, x: 'Ask what changes next year.' },
        { until: 999, x: 'Suggest a time. Don\'t discount.' },
      ],
      whisperBusy: 'You\'ve got this. We\'ll talk after.',
      live: { wrapMs: 330000, maxMs: 390000, monologueMs: 50000, monologueEnds: false, agreed: /would be lovely/i },
    },
  };
  T.callOrder = ['jonas', 'aylin', 'tom'];
})(window.TRIAL);
