/* MAYBE trial data: the student's own results after the hour. Sample data, invented for the demo. Adds to window.TRIAL.
   Student side = coaching for growth. No cohort rank, no would-hire, no manager verdict here (those live in data/employer.js). */
Object.assign(window.TRIAL = window.TRIAL || {}, {
  results: {
    hard: [80, 74, 76, 62, 58, 90], soft: [84, 78, 88, 80, 82, 70],
    outcome: '2 demos booked · 1 follow-up open',
    /* calls: buyer = prospect id (people() in core.js), len = recording length.
       lines: [time, who, text, mark ('good'|'miss'), coaching tag] */
    calls: {
      'Call 1 · Jonas': { buyer: 'jonas', len: '4:58', at: '10:24', lines: [
        ['00:02', 'Jonas', 'Kranich Studio, Jonas speaking.'],
        ['00:04', 'You', 'Hi Jonas, it\'s Sam\'s colleague from Plotline. You joined our webinar on planning bigger teams. Do you have two minutes?', 'good', 'Opener: said who and why, asked permission'],
        ['00:12', 'You', 'Before I show you anything: how do you plan who works on what today?', 'good', 'Discovery: open question before pitching'],
        ['00:16', 'Jonas', 'Spreadsheets, honestly. And Slack. It works, mostly.'],
        ['00:20', 'You', '"Mostly". When did it last not work?', 'good', 'Listening: used his word back'],
        ['00:24', 'Jonas', 'Last month we double-booked two designers on a pitch. Cost us a weekend.'],
        ['00:30', 'You', 'So the real problem is who is free when, not the task list?', 'good', 'Discovery: named the real pain'],
        ['00:35', 'Jonas', 'Exactly. But we tried a project tool last year. Nobody updated it.'],
        ['00:41', 'You', 'Fair. Who owned keeping it up to date?', 'good', 'Objection: asked instead of arguing'],
        ['00:51', 'You', 'Plotline imports your sheet in five minutes. Can I show you and Mara on Thursday at 10?', 'miss', 'Discovery: never asked what the lost weekend cost before pitching'],
        ['00:58', 'Jonas', 'Thursday at 10 works. Send the invite to both of us.', 'good', 'Next step: a time, both decision makers'],
      ] },
      'Call 2 · Aylin': { buyer: 'aylin', len: '4:12', at: '20:05', lines: [
        ['00:03', 'Aylin', 'Aylin. I have a lot going on, so quickly please.'],
        ['00:05', 'You', 'Understood. What would make this call worth it for you?', 'good', 'Used Katrin\'s feedback: a question before answering her push-back'],
        ['00:09', 'Aylin', 'You have four minutes.'],
        ['00:14', 'You', 'How do you staff 12 events at once today?', 'good', 'Discovery: open question'],
        ['00:22', 'Aylin', 'Freelancers, a big sheet, and a lot of phone calls.'],
        ['00:40', 'You', 'What happens when two events want the same freelancer?', 'good', 'Discovery: went for the pain'],
        ['00:47', 'Aylin', 'Someone gets a very angry phone call. Usually me.'],
        ['01:40', 'You', 'So with 12 events at once, the sheet is the bottleneck?', 'good', 'Listening: her words back'],
        ['02:55', 'You', 'Plotline shows who is booked where, across every event, on one screen.', 'miss', 'Monologue: 52 seconds without a question'],
        ['03:50', 'Aylin', 'Fine. Fifteen minutes next Tuesday.', 'good', 'Next step: booked'],
      ] },
      'Call 3 · Tom': { buyer: 'tom', len: '4:50', at: '31:10', lines: [
        ['00:04', 'Tom', 'Hi, Tom here. I saw your email about the price.'],
        ['00:08', 'You', 'Thanks for calling back, Tom. You asked if it\'s worth it for a team of nine.'],
        ['00:20', 'Tom', 'Is this even worth it for nine people?'],
        ['00:28', 'You', 'It\'s €29 a seat, so about €260 a month for the whole studio.', 'miss', 'Objection: price without a question back'],
        ['01:15', 'Tom', 'And the free trial, does that need a card?'],
        ['01:20', 'You', 'No card. Fourteen days, all features.', 'good', 'Product knowledge: matches the product sheet'],
        ['02:10', 'Tom', 'I\'d need to think about it.'],
        ['04:40', 'You', 'I\'ll send you some info and we can see.', 'miss', 'Next step: no time agreed'],
      ] },
      '1:1s · Katrin': { buyer: 'katrin', len: '6:20', at: '17:02', coaching: true, lines: [
        ['00:02', 'Katrin', 'Okay, call one done. How did that feel, 1 to 5?'],
        ['00:08', 'You', 'A 3. I rushed the part where I showed the product.', 'good', 'Honest self-assessment'],
        ['00:30', 'Katrin', 'One thing for the next call: when a buyer pushes back, ask one question before you answer it.'],
        ['00:44', 'You', 'Should I still mention the sheet import early?'],
        ['00:50', 'Katrin', 'Only once you know it fixes their problem.'],
        ['25:10', 'Katrin', 'Last thing: brief the next hire in three sentences.'],
        ['25:20', 'You', 'Ask first. Use their words. End with a time, not an email.', 'good', 'Clear brief in your own words'],
      ] },
    },
    /* scorecard by call stage (Hyperbound-style): [stage, points, max, provenance, [[criterion, met]]] */
    scorecard: {
      'Call 1 · Jonas': [
        ['Opener', 3, 3, 'rule', [['Said who and why in 20 s', 1], ['Asked permission', 1], ['Referenced the webinar', 1]]],
        ['Discovery', 4, 6, 'ai', [['Open question before pitching', 1], ['Found the pain', 1], ['Asked what the pain costs', 0], ['Named both decision makers', 1]]],
        ['Objection handling', 2, 3, 'ai', [['Acknowledged "nobody updated it"', 1], ['Asked who owned it', 1], ['Checked the answer landed', 0]]],
        ['Next step', 3, 3, 'rule', [['Concrete day and time', 1], ['Both decision makers invited', 1]]],
      ],
      'Call 2 · Aylin': [
        ['Opener', 3, 3, 'rule', [['Respected her time', 1], ['Asked permission for questions', 1]]],
        ['Discovery', 5, 6, 'ai', [['Two questions before pitching', 1], ['Found the pain', 1], ['Asked what it costs', 0]]],
        ['Objection handling', 2, 2, 'ai', [['Handled "four minutes"', 1]]],
        ['Next step', 2, 3, 'rule', [['Agreed a day', 1], ['Agreed an exact time', 0]]],
      ],
      'Call 3 · Tom': [
        ['Opener', 2, 3, 'rule', [['Referenced his email', 1], ['Asked permission', 0]]],
        ['Discovery', 1, 6, 'ai', [['Open question before price', 0], ['Found what a double-booking costs him', 0], ['Asked who else decides', 1]]],
        ['Objection handling', 1, 3, 'ai', [['Acknowledged the price worry', 1], ['Asked before answering', 0], ['Offered the trial as a low-risk step', 0]]],
        ['Next step', 0, 3, 'rule', [['Concrete day and time', 0], ['Logged a follow-up task', 0]]],
      ],
    },
    /* each line links to a moment: [text, call, time] */
    well: [
      ['Asked Aylin a question before answering her push-back, right after Katrin\'s tip', 'Call 2 · Aylin', '00:05'],
      ['Used Jonas\'s word "mostly" to get to the real pain', 'Call 1 · Jonas', '00:20'],
      ['Ended Jonas\'s call with a day, a time and both decision makers', 'Call 1 · Jonas', '00:58'],
    ],
    improve: [
      ['Gave Tom the price before asking what a double-booking costs him', 'Call 3 · Tom', '00:28'],
      ['Call 3 ended with "I\'ll send info" instead of a time', 'Call 3 · Tom', '04:40'],
      ['52 seconds without a question on Aylin\'s call; aim for under 45', 'Call 2 · Aylin', '02:55'],
    ],
    /* Katrin's one piece of feedback (agent brief, section 09). The same sentence in the 1:1, here and on the employer side. */
    practise: 'When a buyer pushes back, ask one question before you answer it.',
    /* analytics tiles: [label, shown value, numeric value, scale min, scale max, good low, good high, note] */
    analytics: [
      ['Talk / listen', '44 / 56%', 44, 0, 100, 40, 50, 'Your share of talking, all 3 calls'],
      ['Talk speed', '151 wpm', 151, 100, 200, 130, 160, 'Words per minute'],
      ['Filler words', '2.1 / min', 2.1, 0, 6, 0, 2, '"um", "like", "basically"'],
      ['Longest monologue', '0:52', 52, 0, 120, 0, 45, 'Seconds without a question (call 2)'],
      ['Questions asked', '17', 17, 0, 30, 10, 30, 'Across 3 calls'],
      ['Time to first question', '0:12', 12, 0, 60, 0, 20, 'Call 1; 0:05 on call 2'],
    ],
    talkByCall: [['Call 1', 52], ['Call 2', 36], ['Call 3', 61]],
    progress: [['Questions before your first pitch', [0, 3, 1]], ['Seconds to your first question', [12, 5, 28]]],
    objections: [
      ['"We tried a tool, nobody updated it"', 'Asked who owned updates, then offered the sheet import', 'Handled', 'Call 1 · Jonas', '00:41'],
      ['"You have four minutes"', 'Asked what would make it worth her time, then kept it short', 'Handled', 'Call 2 · Aylin', '00:09'],
      ['"Is this even worth it for nine people?"', 'Gave the price, no question back', 'Missed', 'Call 3 · Tom', '00:28'],
      ['"I\'d need to think about it"', 'Offered to send info, no time agreed', 'Missed', 'Call 3 · Tom', '02:10'],
    ],
  },
});
