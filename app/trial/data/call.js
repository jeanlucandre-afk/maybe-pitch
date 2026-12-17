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
