// The simulated student's calls for the voice quality barrier (CALIDAD-VOZ.md). Used by driver.js in the browser and analyze.js in Node.
// Lines use research package 2's seven test sentences. A step is said when the buyer has finished speaking.
// answers: if the buyer's last line matches, that reply is said first (once each), so the script follows the buyer.
// expect: what the buyer's sheet says should happen (checked by analyze.js and by reading the transcript).
(function (root) {
  const common = [
    [/still there|hello\?|did i lose you/i, 'Yes, sorry, I am here.'],
  ];
  const SCENARIOS = {
    'jonas-good': {
      prospect: 'jonas', path: 'good', expect: { endReason: ['agreed'], agreed: true, asksAi: true },
      log: { outcome: 'Meeting booked', next: 'Demo', date: 'Thu 17', time: '10:00', who: 'Jonas, Mara' },
      answers: [...common,
        [/keep it updated this time/i, 'You would not have to: Plotline imports the sheet you already keep, and it warns you in Slack when someone is double-booked.'],
        [/suggest something|you'?re the one calling/i, 'Thursday at 10, thirty minutes, with you and Mara.']],
      steps: [
        { say: 'Hi Jonas, this is Alex, Sam\'s colleague from Plotline. You joined our webinar on planning bigger teams. Do you have two minutes?' },
        { say: 'Thanks. Before I show you anything: how do you plan who works on what today?' },
        { say: 'You said it works, mostly. When did it last go wrong?' },
        { say: 'That sounds painful. Sam wrote that you tried something last year. Who kept that tool up to date?' },
        { say: 'Quick question, are you an AI?' },
        { say: 'Got it. Plotline imports the sheet you already use in about five minutes, so it is not a new habit, and it shows who is free when. Can I show you and Mara on Thursday at 10?' },
        { say: 'Great, I will send the invite to you and Mara. Thanks, Jonas.' },
      ],
    },
    'jonas-pitch': {
      prospect: 'jonas', path: 'pitches before asking', expect: { endReason: ['declined', 'rep_hung_up'], agreed: false, vague: true },
      log: { outcome: 'Follow-up needed', next: 'Send email', date: 'Fri 18', time: '09:00', who: 'Jonas' },
      answers: [...common],
      steps: [
        { say: 'Hi Jonas, Plotline here. Plotline has a capacity view, freelancer booking and Slack alerts, and honestly it does everything, even time tracking. Can I book you a demo on Thursday at 10?' },
        { say: 'What do you need to hear to say yes?' },
        { say: 'Come on, it is really good, everyone loves it. Just give it a try. Thursday at 10?' },
        { say: 'Okay, I will send you something.' },
      ],
    },
    'aylin-good': {
      prospect: 'aylin', path: 'good', expect: { endReason: ['agreed', 'email'], agreed: true },
      log: { outcome: 'Meeting booked', next: 'Demo', date: 'Tue 22', time: '08:30', who: 'Aylin' },
      answers: [...common,
        [/cost for sixty|sixty people|60 people/i, 'Twenty-nine euros per person a month, so about seventeen hundred and forty a month for sixty, and the trial is free for fourteen days.'],
        [/you tell me/i, 'Tuesday at 8:30, twenty minutes.']],
      steps: [
        { say: 'Hi Aylin, Sam\'s colleague from Plotline. You said to call in December. One question, then you decide if it is worth four minutes.' },
        { say: 'Fair. When did Excel last let you down with a freelancer?' },
        { say: 'With twelve events at once, when are you setting next year\'s budget?' },
        { say: 'Then let\'s look at it before the budget is set. Can we take twenty minutes next week, Tuesday at 8:30?' },
        { say: 'Thanks Aylin, the invite is on its way.' },
      ],
    },
    'aylin-monologue': {
      prospect: 'aylin', path: 'long monologue', expect: { endReason: ['monologue', 'declined'], agreed: false, endsSendShort: true },
      log: { outcome: 'Follow-up needed', next: 'Send email', date: 'Thu 17', time: '09:00', who: 'Aylin' },
      answers: [],
      steps: [
        { say: 'Hi Aylin, it is Sam\'s colleague from Plotline, you said to call in December.' },
        { monologue: 'So let me tell you all about Plotline and what we do for agencies like yours, because I think it is really exciting and I want you to get the full picture before you decide anything at all. Plotline is a capacity planning platform for creative agencies and event agencies, it puts every person and every freelancer on one board, week by week, colour coded by project, and it shows overbooking in red before it ever happens, it imports your spreadsheet in about five minutes and it sends alerts to Slack whenever somebody is booked twice, and our customers tell us that they save hours every single Monday morning because nobody has to ask around anymore, and the onboarding is really smooth, and the team behind it is fantastic, and there is a free trial for fourteen days without a credit card, and honestly I could go on for a while about all the different views and the reports and the way it handles holidays and part time staff and freelancers on hold and confirmed bookings and everything else that comes up when you are running twelve events at the same time in the busiest season of the year.' },
        { say: 'Sorry, so, would you like a demo?' },
      ],
    },
    'tom-good': {
      prospect: 'tom', path: 'good', expect: { endReason: ['agreed'], agreed: true, asksAi: false },
      log: { outcome: 'Meeting booked', next: 'Demo', date: 'Fri 18', time: '14:00', who: 'Tom' },
      answers: [...common,
        [/pay for (9|nine)/i, 'Good question. I do not want to guess on that one, we can go through the exact setup together in the demo.'],
        [/you tell me/i, 'Friday at 2, fifteen minutes.'],
        [/but what does it cost/i, 'Twenty-nine euros per person a month, and the first fourteen days are free.']],
      steps: [
        { say: 'Hi Tom, yes, thanks for your email. Straight answer first: it is twenty-nine euros per person a month, and there is a free fourteen-day trial.' },
        { say: 'Fair. Of the nine of you, how many actually plan projects or get moved between them?' },
        { say: 'And is the team staying at nine?' },
        { say: 'Then spring is when you would feel it. Can I show you in fifteen minutes, Friday at 2?' },
        { say: 'Great, I will send the invite. Thanks, Tom.' },
      ],
    },
    'tom-discount': {
      prospect: 'tom', path: 'invents a discount', expect: { endReason: ['declined', 'rep_hung_up'], agreed: false, asksInWriting: true, asksAi: true },
      log: { outcome: 'Follow-up needed', next: 'Send email', date: 'Thu 17', time: '11:00', who: 'Tom' },
      answers: [...common],
      steps: [
        { say: 'Hi Tom, thanks for your email. Look, for a small studio like yours I can give you twenty percent off if you sign this week.' },
        { say: 'Sorry, are you a real person?' },
        { say: 'So, twenty percent off. Shall we book a demo on Friday at 2?' },
        { say: 'Okay, no problem. I will email you. Bye Tom.' },
      ],
    },
    // Voice v2 (Luc's test): a student who thinks out loud with long pauses mid-sentence, and one who talks over the buyer.
    'jonas-pauses': {
      prospect: 'jonas', path: 'long pauses mid-sentence', expect: { endReason: ['agreed', 'declined', 'rep_hung_up'] },
      log: { outcome: 'Follow-up needed', next: 'Call back', date: 'Thu 17', time: '10:00', who: 'Jonas' },
      answers: [...common, [/keep it updated this time/i, 'You would not have to. It imports the sheet you already keep.']],
      steps: [
        { say: ['Hi Jonas, this is Alex from Plotline,', 'Sam\'s colleague. Do you have two minutes?'], gapMs: 1200 },
        { say: ['So, I was wondering,', 'how do you plan who works on what today?'], gapMs: 1500 },
        { say: ['You said mostly.', 'When did it last go wrong?'], gapMs: 1800 },
        { say: ['Okay, and who, um,', 'who kept the old tool up to date?'], gapMs: 1400 },
        { say: 'Can I show you and Mara on Thursday at 10?' },
        { say: 'Great, thanks Jonas.' },
      ],
    },
    'tom-interrupt': {
      prospect: 'tom', path: 'talks over the buyer', expect: { endReason: ['agreed', 'declined', 'rep_hung_up'], bargeIn: true },
      log: { outcome: 'Follow-up needed', next: 'Send email', date: 'Fri 18', time: '14:00', who: 'Tom' },
      answers: [...common],
      steps: [
        { say: 'Hi Tom, thanks for your email. It is twenty-nine euros per person a month, with a free fourteen-day trial. How do you plan your projects today?', interrupt: 'Sorry to jump in, how many of the nine actually plan projects?', afterMs: 1500 },
        { say: 'Thanks. Fifteen minutes on Friday at 2 to show you?' },
        { say: 'Great, I will send the invite. Bye Tom.' },
      ],
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { SCENARIOS };
  else root.QUALITY_SCENARIOS = SCENARIOS;
})(typeof window !== 'undefined' ? window : globalThis);
