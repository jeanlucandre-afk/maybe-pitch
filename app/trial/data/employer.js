/* MAYBE trial data: employer cohort. Sample data, invented for the demo. Adds to window.TRIAL.
   Everything here is employer-only: cohort comparison, would-hire notes, the hidden activity timeline and the market review.

   tl = the hidden activity log of the hour, one entry per event: [mm:ss, kind, a, b]
     sheet  read the product sheet          a = seconds on it
     video  welcome video                    a = seconds watched, b = detail
     quiz   onboarding check                 a = seconds to answer, b = right?
     note   opened Sam's handover note       a = seconds on it
     visit  saw Tom's pricing-page visit     (CRM activity feed)
     dial   first dial of the hour
     call   a call                           a = seconds, b = prospect id
     oneone 1:1 with Katrin                  a = seconds
     help   message to Katrin                a = text
     curve  Tom's price email arrives
     reply  replied to Tom                   a = text
     log    CRM logged                       a = what
     away   left the trial tab               a = seconds away
     paste  pasted text                      a = where
     end    hour finished
   nc = call-1 notes vs the transcript, per field of T.notes (2 captured · 1 partial · 0 missing), nw = what they wrote when partial
   mk = market review: 24 synthetic buyers (AI). c convinced · p needs more proof · n not convinced */
Object.assign(window.TRIAL = window.TRIAL || {}, {
  cohortSize: 38,
  cohortFunnel: [['Started', 41], ['Finished the hour', 38], ['Reviewed by you', 6], ['Invited', 0]],
  cands: [
    { id: 'yusuf', n: 'Yusuf K.', s: 'Year 11 · Hamburg', h: [82, 78, 74, 84, 70, 88], so: [88, 90, 94, 80, 84, 86], talk: 38, wpm: 142, fill: 1.2, mono: '0:41', q: [0, 3, 4], demos: 2, o: '2 demos · 1 follow-up', v: 'Yes', tags: ['Biggest change after feedback', 'Calm under pushback'],
      note: 'Took one piece of feedback and changed his next call right away. Handled the price email without asking me. Briefed the next hire in three clear sentences. Needs work on closing for a time.',
      ev: [['Ownership', 'Replied to the curveball price email in 2 min and asked Tom how many people plan projects', '26:40'], ['Listening', 'Repeated Aylin\'s "12 events at once" twice; she gave him 3 more minutes', '21:12'], ['Next step', 'Ended Tom\'s call with "I\'ll send info", no time', '36:10']],
      obj: [['"We tried a tool, nobody updated it"', 'Asked who owned updates; reframed to habits, not tools', 'Handled', '13:34'], ['"I have 4 minutes"', 'Asked for 2, gave one-line value, booked 15 min', 'Handled', '20:27'], ['"9 seats is a lot for us"', 'Gave the per-seat price, no trial offer', 'Partly', '33:58']],
      tl: [['00:18', 'sheet', 140], ['02:50', 'video', 162, 'watched to the end, paused once'], ['05:40', 'quiz', 14, true], ['06:30', 'note', 75], ['07:55', 'visit'], ['10:24', 'dial'], ['10:24', 'call', 298, 'jonas'], ['15:30', 'log', 'Jonas: stage, pain, next step'], ['17:02', 'oneone', 150], ['19:10', 'help', 'Aylin is busy, should I skip the questions?'], ['20:05', 'call', 252, 'aylin'], ['24:30', 'curve'], ['24:40', 'log', 'Aylin: stage and next step'], ['26:40', 'reply', 'How many people plan projects at Nordlicht today?'], ['29:05', 'away', 22], ['31:10', 'call', 290, 'tom'], ['36:30', 'log', 'Tom: notes, no follow-up task'], ['42:00', 'oneone', 230], ['57:40', 'end']],
      nc: [2, 2, 1, 2, 2, 2], nw: { cost: 'lost a weekend' },
      mk: { c: 14, p: 7, n: 3, worked: ['Asked before pitching on calls 2 and 3', 'Used the buyer\'s own words back', 'Calm when Jonas pushed back'], didnt: ['Price given to Tom without asking what the problem costs', 'No time agreed with Tom'], quals: ['Jonas + Mara (MD) both decide', 'Aylin: 12 events, freelancers double-booked'],
        says: [['Ops lead · 40-person agency', 'c', 'He asked how we plan before telling me anything. I\'d take the demo.'], ['Founder · 8-person studio', 'p', 'Nice call, but I still don\'t know what it costs me if I say no.'], ['Finance lead · events company', 'n', 'Price first, then "I\'ll send info". I\'d forget about it.']] } },
    { id: 'lena', n: 'Lena M.', s: 'Year 12 · Berlin', h: [88, 86, 80, 72, 90, 76], so: [80, 74, 70, 86, 82, 72], talk: 44, wpm: 156, fill: 1.8, mono: '0:48', q: [3, 3, 4], demos: 2, o: '2 demos', v: 'Yes', tags: ['Strongest discovery', 'Best at next steps'],
      note: 'Strongest discovery in the cohort: she found the real pain on every call. She already asked good questions before my feedback, so there was less to change. Talks a little fast.',
      ev: [['Discovery', 'Asked Jonas what the double-booking cost before mentioning Plotline', '11:30'], ['Next step', 'Booked Tom for Friday 14:00 with his partner on the invite', '37:50'], ['Composure', 'Slightly rushed after Aylin cut her off', '20:40']],
      obj: [['"We tried a tool, nobody updated it"', 'Asked what made it fail, then offered the sheet import', 'Handled', '12:55'], ['"I have 4 minutes"', 'Asked one question, ran over time', 'Partly', '20:15'], ['"9 seats is a lot for us"', 'Asked what a double-booking costs, then gave price', 'Handled', '34:30']],
      tl: [['00:12', 'sheet', 210], ['03:50', 'video', 158, 'watched to the end'], ['06:40', 'quiz', 9, true], ['07:00', 'note', 120], ['09:10', 'visit'], ['10:50', 'dial'], ['10:50', 'call', 312, 'jonas'], ['16:20', 'log', 'Jonas: all six fields'], ['17:30', 'oneone', 140], ['20:05', 'call', 270, 'aylin'], ['24:30', 'curve'], ['25:10', 'reply', 'Happy to walk you through it. Does Friday 14:00 work?'], ['25:40', 'log', 'Aylin: stage and next step'], ['33:00', 'call', 300, 'tom'], ['38:20', 'log', 'Tom: demo Fri 14:00 + task'], ['43:00', 'oneone', 200], ['55:10', 'end']],
      nc: [2, 2, 2, 2, 2, 2], nw: {},
      mk: { c: 16, p: 6, n: 2, worked: ['Asked what the problem costs before any price', 'Every call ended with a time', 'Notes match what was said'], didnt: ['Ran over Aylin\'s four minutes', 'Talks fast when cut off'], quals: ['Jonas + Mara (MD) both decide', 'Tom: one double-booking costs him a client pitch'],
        says: [['Ops lead · 40-person agency', 'c', 'She found my problem before I said it out loud.'], ['COO · events company', 'p', 'Good questions, but she went over the time I gave her.'], ['Founder · 8-person studio', 'c', 'She asked what a mistake costs me. Then the price felt small.']] } },
    { id: 'mia', n: 'Mia S.', s: 'Year 13 · Munich', h: [70, 62, 90, 66, 74, 92], so: [70, 68, 82, 90, 66, 80], talk: 52, wpm: 138, fill: 0.9, mono: '1:05', q: [1, 2, 2], demos: 1, o: '1 demo', v: 'Maybe', tags: ['Clearest explainer', 'Best CRM notes'],
      note: 'Knows the product best and explains it clearly. Her CRM notes were the cleanest. She explains before she asks; that improved a bit after our 1:1.',
      ev: [['Clarity', 'Explained Plotline in one sentence Aylin repeated back', '22:05'], ['CRM hygiene', 'Logged pain, cost and next step within a minute of the call', '15:40'], ['Discovery', 'Pitched the capacity view in the first 30 s on call 1', '10:30']],
      obj: [['"We tried a tool, nobody updated it"', 'Listed features that make updating easy', 'Partly', '13:20'], ['"I have 4 minutes"', 'Gave a crisp summary, booked 15 min', 'Handled', '20:18'], ['"9 seats is a lot for us"', 'Explained per-seat pricing clearly', 'Partly', '33:40']],
      tl: [['00:20', 'sheet', 380], ['06:50', 'video', 70, 'skipped ahead after 1:10'], ['08:05', 'quiz', 22, true], ['10:00', 'dial'], ['10:00', 'call', 280, 'jonas'], ['14:45', 'log', 'Jonas: all six fields'], ['17:20', 'oneone', 160], ['20:00', 'call', 240, 'aylin'], ['24:30', 'curve'], ['24:35', 'log', 'Aylin: stage, pain, next step'], ['28:50', 'reply', 'Plotline is €29 per seat a month, with a 14-day free trial.'], ['29:30', 'paste', 'pricing text from the product sheet into the email'], ['31:30', 'call', 280, 'tom'], ['36:20', 'log', 'Tom: notes and follow-up task'], ['42:30', 'oneone', 210], ['58:20', 'end']],
      nc: [2, 2, 2, 2, 1, 2], nw: { dm: 'Jonas' },
      mk: { c: 9, p: 10, n: 5, worked: ['Explained Plotline in one sentence', 'Clean, fast notes'], didnt: ['Pitched before asking on call 1', 'Never asked what the pain costs'], quals: ['Aylin: 12 events, freelancers double-booked'],
        says: [['COO · events company', 'c', 'Clear and quick. I understood the product in one line.'], ['Ops lead · 40-person agency', 'p', 'She told me about features before she knew my problem.'], ['Founder · 8-person studio', 'p', 'Good answer on price. Still not sure it\'s for a team my size.']] } },
    { id: 'jonah', n: 'Jonah P.', s: 'Year 12 · Leipzig', h: [76, 70, 68, 62, 58, 64], so: [72, 66, 84, 70, 78, 60], talk: 41, wpm: 147, fill: 2.4, mono: '0:39', q: [1, 3, 3], demos: 1, o: '1 demo', v: 'Maybe', tags: ['Big jump after feedback', 'Warm on the phone'],
      note: 'Warm and easy to talk to. He changed a lot after the 1:1. Didn\'t reply to the price email until I reminded him, and skipped logging call 3.',
      ev: [['Coachability', 'Went from 1 to 3 questions before pitching after the 1:1', '20:10'], ['Rapport', 'Tom laughed and stayed 2 minutes longer than planned', '33:00'], ['Ownership', 'Replied to Tom\'s email only after a reminder', '31:40']],
      obj: [['"We tried a tool, nobody updated it"', 'Agreed tools are annoying, moved on', 'Missed', '14:05'], ['"I have 4 minutes"', 'Asked two questions, booked a call back', 'Handled', '20:20'], ['"9 seats is a lot for us"', 'Offered the free trial', 'Partly', '33:50']],
      tl: [['00:30', 'sheet', 60], ['01:40', 'video', 160, 'watched to the end'], ['04:30', 'quiz', 41, false], ['05:40', 'note', 20], ['13:05', 'dial'], ['13:05', 'call', 240, 'jonas'], ['17:40', 'oneone', 150], ['20:05', 'call', 260, 'aylin'], ['24:30', 'curve'], ['24:40', 'log', 'Aylin: stage only'], ['26:10', 'away', 140], ['30:50', 'help', 'Do I need to answer Tom\'s email?'], ['31:40', 'reply', 'Hi Tom, happy to chat, when suits you?'], ['32:10', 'call', 320, 'tom'], ['43:20', 'oneone', 190], ['56:30', 'end']],
      nc: [2, 1, 0, 2, 0, 1], nw: { pain: 'scheduling issues', next: 'demo next week' },
      mk: { c: 8, p: 9, n: 7, worked: ['Warm; Tom stayed longer than planned', 'Asked first after the 1:1'], didnt: ['Agreed with "tools are annoying" and moved on', 'No exact time on any call'], quals: ['Tom: free trial interests him'],
        says: [['Founder · 8-person studio', 'c', 'Easy to talk to. I\'d try the free trial.'], ['Ops lead · 40-person agency', 'n', 'He agreed tools are annoying. Then why would I buy one?'], ['COO · events company', 'p', 'Nice, but I don\'t know when we\'re talking next.']] } },
    { id: 'noah', n: 'Noah B.', s: 'Year 12 · Cologne', h: [64, 54, 60, 66, 48, 52], so: [58, 72, 40, 60, 64, 50], talk: 63, wpm: 171, fill: 3.0, mono: '1:32', q: [0, 0, 1], demos: 0, o: 'No demo', v: 'Not yet', tags: ['Stays calm', 'Rushes the close'],
      note: 'Stayed calm when Jonas pushed back, which is hard. He kept pitching first after our 1:1 and didn\'t agree a time on any call. Would benefit from a second trial.',
      ev: [['Composure', 'Didn\'t get flustered when Jonas said "we don\'t need this"', '13:20'], ['Coachability', 'Still pitched in the first 20 s on call 2 after the 1:1', '20:20'], ['Next step', 'No time agreed on any of the three calls', '38:10']],
      obj: [['"We tried a tool, nobody updated it"', 'Argued Plotline is different', 'Missed', '12:40'], ['"I have 4 minutes"', 'Talked for 3 of them', 'Missed', '20:10'], ['"9 seats is a lot for us"', 'Offered a discount he didn\'t have', 'Missed', '35:35']],
      tl: [['00:40', 'video', 25, 'skipped to the end'], ['01:20', 'quiz', 6, false], ['02:00', 'dial'], ['02:00', 'call', 50, 'jonas'], ['09:30', 'call', 270, 'jonas'], ['17:00', 'oneone', 120], ['20:00', 'call', 280, 'aylin'], ['24:30', 'curve'], ['27:20', 'away', 95], ['34:00', 'call', 250, 'tom'], ['38:10', 'reply', 'We can do 20% off if you sign this week.'], ['39:00', 'paste', 'a long text into Tom\'s notes'], ['44:00', 'oneone', 150], ['52:10', 'end']],
      nc: [1, 2, 0, 0, 1, 0], nw: { tool: 'excel', dm: 'Jonas?' },
      mk: { c: 3, p: 8, n: 13, worked: ['Stayed calm under pushback'], didnt: ['Pitched in the first 20 seconds', 'Offered a discount that doesn\'t exist', 'No time agreed'], quals: [],
        says: [['Ops lead · 40-person agency', 'n', 'He talked at me for three minutes.'], ['Founder · 8-person studio', 'p', 'A discount out of nowhere makes me trust it less.'], ['COO · events company', 'n', 'I said four minutes. He used three of them.']] } },
  ],
  cohortMedian: { h: [72, 66, 74, 60, 54, 70], so: [70, 68, 63, 72, 70, 64], q: [1, 2, 2], dial: '9:40', reply: '3:50' },
  heat: [['Opening', [.7, .2, .1, .05, 0]], ['Discovery', [.1, .5, .3, .2, .1]], ['Objections', [0, .1, .4, .85, .3]], ['Next step', [0, 0, .1, .4, .9]]],
  /* the live session (this browser) borrows the student results page's scripted calls; only its timeline is real */
  liveMarket: { c: 12, p: 8, n: 4, worked: ['Asked before pitching on call 2', 'Used Jonas\'s word "mostly"'], didnt: ['Price to Tom without a question back', 'Ended call 3 with "I\'ll send info"'], quals: ['Jonas + Mara (MD) both decide'],
    says: [['Ops lead · 40-person agency', 'c', 'Good questions. I\'d see the demo.'], ['Founder · 8-person studio', 'p', 'I still don\'t know why I need it.'], ['Finance lead · events company', 'n', 'No date, no deal.']] },
  inviteDefault: 'Hi {first}, thanks for doing the Plotline SDR trial. I listened to your calls and would like to talk. Could you do a 30-minute video call with me next week?',
});
