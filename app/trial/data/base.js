/* MAYBE trial data: company, people, pipeline, skills. Sample data, invented for the demo. Adds to window.TRIAL. */
Object.assign(window.TRIAL = window.TRIAL || {}, {
  company: { name: 'Plotline', what: 'Project-planning SaaS for creative agencies', price: '€29 per seat a month', trial: '14-day free trial' },
  manager: { id: 'katrin', name: 'Katrin Vogel', role: 'Sales lead · Plotline', peep: 'peep-seller.svg' },
  you: { id: 'you', name: 'You', role: 'SDR · day 1', peep: 'peep-student.svg' },

  prospects: {
    jonas: { id: 'jonas', name: 'Jonas Weber', role: 'Head of Ops', co: 'Kranich Studio', city: 'Hamburg', size: 24, mood: 'Skeptical', peep: 'peep-thinker.svg', stage: 'Discovery', value: 8352, hidden: 'Double-booked designers on a pitch last month', voice: 'Calm, dry, a bit tired of new tools', phone: '+49 40 555 0142', email: 'jonas@kranich.example' },
    aylin: { id: 'aylin', name: 'Aylin Demir', role: 'COO', co: 'Brightside Events', city: 'Cologne', size: 60, mood: 'Busy', peep: 'peep-recruiter.svg', stage: 'Contacted', value: 20880, hidden: 'Freelancers booked twice across 12 events', voice: 'Fast, direct, gives you 4 minutes', phone: '+49 221 555 0190', email: 'aylin@brightside.example' },
    tom: { id: 'tom', name: 'Tom Fischer', role: 'Founder', co: 'Nordlicht Architects', city: 'Berlin', size: 9, mood: 'Curious', peep: 'peep-designer.svg', stage: 'Lead', value: 3132, hidden: 'Worried 9 seats is too much for a small studio', voice: 'Warm, asks a lot of questions', phone: '+49 30 555 0117', email: 'tom@nordlicht.example' },
  },

  pipeline: [
    { stage: 'Lead', deals: [['Nordlicht Architects', 'tom', 3132], ['Pixelhof', null, 5220], ['Studio Brandt', null, 2784]] },
    { stage: 'Contacted', deals: [['Brightside Events', 'aylin', 20880], ['Kollektiv Nord', null, 6960]] },
    { stage: 'Discovery', deals: [['Kranich Studio', 'jonas', 8352]] },
    { stage: 'Demo booked', deals: [['Formfabrik', null, 11136]] },
    { stage: 'Trial', deals: [['Atelier Ost', null, 4176]] },
  ],

  hard: ['Opening', 'Discovery', 'Product knowledge', 'Objection handling', 'Next step', 'CRM hygiene'],
  soft: ['Listening', 'Composure', 'Coachability', 'Clarity', 'Rapport', 'Ownership'],
  skillInfo: {
    'Opening': ['Permission-based opener, says who and why in the first 20 s', 'rule'],
    'Discovery': ['Open questions, finds the pain and what it costs before pitching', 'ai'],
    'Product knowledge': ['Claims match the product sheet, right feature for the pain', 'rule'],
    'Objection handling': ['Acknowledges, asks, reframes; doesn\'t argue or give up', 'ai'],
    'Next step': ['Ends with a concrete time and who attends', 'rule'],
    'CRM hygiene': ['Stage, notes, pain and next step logged after the call', 'rule'],
    'Listening': ['Uses the prospect\'s own words back, doesn\'t talk over them', 'ai'],
    'Composure': ['Same quality on the next call after a hard "no"', 'ai'],
    'Coachability': ['Applies Katrin\'s one piece of feedback in the next call', 'ai'],
    'Clarity': ['Explains Plotline in one sentence a busy COO gets', 'ai'],
    'Rapport': ['Warm, adapts pace to a busy vs curious prospect', 'ai'],
    'Ownership': ['Handles the curveball, asks for help when stuck, briefs the next hire', 'ai'],
  },

  /* CRM workspace world (added for js/crm.js). Coworkers have no peep, they get initials.
     The hour runs 09:30-10:30 on Wed Dec 16. Values are seats x €29 x 12. */
  workspace: {
    day: 'Wednesday, Dec 16', start: [9, 30],
    team: {
      sam: { name: 'Sam Becker', role: 'Account Executive · was SDR on your accounts', status: 'In customer meetings · back 14:00', col: '#0e7490' },
      ole: { name: 'Ole Brandt', role: 'SDR · 7 months', status: 'On calls', col: '#b45309' },
      priya: { name: 'Priya Nair', role: 'Account Executive', status: 'Available', col: '#be185d' },
      felix: { name: 'Felix Wagner', role: 'IT & RevOps', status: 'Available', col: '#4d7c0f' },
    },
    deals: {
      kranich: { name: 'Kranich Studio', pid: 'jonas', owner: 'you', stage: 'Discovery', seats: 24, close: 'Jan 31', score: 72, source: 'Inbound · webinar', city: 'Hamburg', industry: 'Design agency', uses: 'Sheets, Slack', letter: 'K', tint: ['#fef3c7', '#92400e'], others: [['Mara Kranich', 'Managing Director · founder']] },
      brightside: { name: 'Brightside Events', pid: 'aylin', owner: 'you', stage: 'Contacted', seats: 60, close: 'Feb 28', score: 64, source: 'Outbound · sequence', city: 'Cologne', industry: 'Event agency', uses: 'Excel, Asana', letter: 'B', tint: ['#dbeafe', '#1e40af'], others: [] },
      nordlicht: { name: 'Nordlicht Architects', pid: 'tom', owner: 'you', stage: 'Lead', seats: 9, close: 'Mar 15', score: 41, source: 'Inbound · webinar', city: 'Berlin', industry: 'Architecture studio', uses: 'Unknown', letter: 'N', tint: ['#dcfce7', '#166534'], others: [] },
      pixelhof: { name: 'Pixelhof', contact: ['Lea Hartmann', 'Studio Manager'], owner: 'ole', stage: 'Lead', seats: 15, close: 'Feb 15', score: 38, source: 'Outbound', city: 'Munich', industry: 'Motion studio', uses: 'Notion', letter: 'P', tint: ['#fce7f3', '#9d174d'], others: [] },
      brandt: { name: 'Studio Brandt', contact: ['Jan Brandt', 'Founder'], owner: 'ole', stage: 'Lead', seats: 8, close: 'Mar 1', score: 22, source: 'Outbound', city: 'Bremen', industry: 'Brand studio', uses: 'Sheets', letter: 'S', tint: ['#f4f4f5', '#3f3f46'], others: [] },
      kollektiv: { name: 'Kollektiv Nord', contact: ['Finn Petersen', 'Head of Production'], owner: 'ole', stage: 'Contacted', seats: 20, close: 'Feb 20', score: 55, source: 'Referral', city: 'Kiel', industry: 'Content agency', uses: 'Monday.com', letter: 'K', tint: ['#e0e7ff', '#3730a3'], others: [] },
      formfabrik: { name: 'Formfabrik', contact: ['Sophie Wolff', 'COO'], owner: 'priya', stage: 'Demo booked', seats: 32, close: 'Jan 15', score: 81, source: 'Inbound · demo request', city: 'Stuttgart', industry: 'Industrial design', uses: 'Excel', letter: 'F', tint: ['#ffedd5', '#9a3412'], others: [] },
      atelier: { name: 'Atelier Ost', contact: ['Paul Richter', 'Partner'], owner: 'sam', stage: 'Trial', seats: 12, close: 'Dec 30', score: 77, source: 'Inbound · webinar', city: 'Dresden', industry: 'Architecture studio', uses: 'Trial since Dec 15', letter: 'A', tint: ['#ccfbf1', '#115e59'], others: [] },
    },
    /* activity feed per deal, newest first. kind: web | open | note | call | form | owner | email | reply */
    activity: {
      kranich: [
        { kind: 'web', t: 'Today, 08:41', a: 'Website session · 4 page views', b: 'Jonas Weber · plotline.example', pages: [['/pricing', '08:41'], ['/features/capacity-view', '08:43'], ['/pricing', '08:44'], ['/customers', '08:46']] },
        { kind: 'open', t: 'Today, 07:58', a: 'Opened "Stop double-booking your designers" (3×)', b: 'Sequence: Agencies Q4 · step 2 · first opened Dec 14' },
        { kind: 'owner', t: 'Dec 14', a: 'Owner changed: Sam Becker → You', b: 'Katrin Vogel · account handover' },
        { kind: 'note', t: 'Dec 9', a: 'Note · Sam Becker', b: 'Jonas says they\'re fine with sheets for now.', full: 'Jonas says they\'re fine with sheets for now. Busy season until mid-December, try again after. He mentioned they "tried something last year", I didn\'t ask what. MD is Mara Kranich, she signed up for our newsletter in October.' },
        { kind: 'call', t: 'Dec 9', a: 'Call · no answer', b: 'Sam Becker · 0:00 · no voicemail left' },
        { kind: 'email', t: 'Dec 3', a: 'Email sent: "Thanks for joining the webinar"', b: 'Sequence: Agencies Q4 · step 1 · opened 1×' },
        { kind: 'form', t: 'Dec 2', a: 'Webinar sign-up: "Planning a team of 20+"', b: 'Form · role: Head of Ops · team size: 21–50' },
      ],
      brightside: [
        { kind: 'reply', t: 'Yesterday', a: 'Replied: "Re: Planning 12 events at once"', b: '"Call me in December, not before." · to Sam Becker' },
        { kind: 'owner', t: 'Dec 14', a: 'Owner changed: Sam Becker → You', b: 'Katrin Vogel · account handover' },
        { kind: 'email', t: 'Nov 20', a: 'Email sent: "Planning 12 events at once"', b: 'Sequence: Events · cold · step 3' },
        { kind: 'note', t: 'Nov 12', a: 'Note · Sam Becker', b: 'Aylin picked up, said "send me something short". Hung up after 40 s.', full: 'Aylin picked up, said "send me something short". Hung up after 40 s. Very direct, get to the point fast.' },
      ],
      nordlicht: [
        { kind: 'form', t: 'Dec 2', a: 'Webinar sign-up: "Planning a team of 20+"', b: 'Form · role: Founder · team size: 1–10' },
        { kind: 'email', t: 'Dec 3', a: 'Email sent: "Thanks for joining the webinar"', b: 'Sequence: Agencies Q4 · step 1 · opened 2×' },
      ],
      pixelhof: [{ kind: 'call', t: 'Dec 15', a: 'Call · connected · 4:12', b: 'Ole Brandt · "Call back in January"' }],
      brandt: [{ kind: 'email', t: 'Dec 10', a: 'Email sent: "Quick question about your planning"', b: 'Ole Brandt · not opened' }],
      kollektiv: [{ kind: 'call', t: 'Dec 14', a: 'Call · connected · 2:05', b: 'Ole Brandt · asked for a case study' }],
      formfabrik: [{ kind: 'call', t: 'Dec 14', a: 'Discovery call · 6:30', b: 'Priya Nair · demo moved to Thu 14:00' }],
      atelier: [{ kind: 'form', t: 'Dec 15', a: 'Trial started · 12 seats', b: 'Paul Richter · via webinar link' }],
    },
    /* inbox. tom arrives mid-hour (curveball) */
    mail: [
      { id: 'katrin', from: 'katrin', name: 'Katrin Vogel', t: '08:55', s: 'Your first hour', unread: 1, body: ['Hi, and welcome!', 'Your accounts are set up. Today you have three calls in your queue: Kranich Studio first, then Brightside after our 1:1 at 10:30, then Nordlicht.', 'Log every call in the CRM before you start the next one. If you get stuck, message me in chat. I listen in on calls today, but I won\'t jump in.', 'Katrin'] },
      { id: 'felix', from: 'felix', name: 'Felix Wagner', t: '08:30', s: 'Your accounts: CRM, dialer, calendar', body: ['Hi, your logins are active.', 'The dialer uses your laptop mic. If people hear an echo, use the headset in your drawer.', 'Security training is due Friday. Link in your tasks.', 'Felix · IT'] },
      { id: 'cal', from: 'katrin', name: 'Katrin Vogel', t: '08:52', s: 'Invitation: 1:1 Katrin / You · Wed 10:30', body: ['1:1 after your first call. 20 minutes, room "Elbe" or here in chat.', 'Accepted'] },
      { id: 'sam', from: 'sam', name: 'Sam Becker', t: 'Dec 14', s: 'Handover: my Agencies DACH accounts', body: ['Hi! I moved to the AE team, so my SDR accounts are yours now.', 'Kranich: polite, said no in early December. My notes are on the deal.', 'Brightside: Aylin is always in a rush. Get to the point.', 'Nordlicht: small studio, came in from the webinar, never spoke to them.', 'I\'m in customer meetings most of today. Good luck! Sam'] },
      { id: 'mkt', from: 'plotline', name: 'Plotline Marketing', t: 'Dec 3', s: 'Webinar recap: "Planning a team of 20+"', body: ['Thanks to everyone who helped. Recording and attendee list are in the shared drive.', 'Attendees from your territory: Kranich Studio (Jonas Weber), Nordlicht Architects (Tom Fischer).'] },
    ],
    tomMail: { id: 'tom', from: 'tom', name: 'Tom Fischer', s: 'Price for 9 people?', body: ['Hi,', 'saw your webinar. What would Plotline cost for the 9 of us? Honestly not sure we\'re big enough to need it.', 'Tom', 'Tom Fischer · Founder · Nordlicht Architects · Berlin'] },
    snippets: [
      ['Pricing (standard)', 'Hi {first},\n\nPlotline is €29 per seat a month. For 9 people that\'s €261 a month. You can try it free for 14 days.\n\nBest,'],
      ['Book a call', 'Hi {first},\n\nhappy to help. Do you have 15 minutes this week? Pick a time here: plotline.example/meet\n\nBest,'],
    ],
    channels: {
      'sales-floor': { name: '#sales-floor', msgs: [['ole', '09:12', 'Morning all. Coffee machine on 3 works again.'], ['priya', '09:20', 'Formfabrik demo moved to Thu 14:00, FYI.'], ['katrin', '09:28', 'Please welcome our new SDR, starting today. Say hi!'], ['ole', '09:29', 'Welcome! Shout if the dialer acts up.'], ['priya', '09:29', 'Hi and welcome!']] },
      wins: { name: '#wins', msgs: [['priya', 'Dec 15', 'Atelier Ost started a trial with 12 seats. Thanks Sam for the intro.'], ['katrin', 'Dec 15', 'Nice one, both of you.']] },
      general: { name: '#general', msgs: [['felix', 'Dec 15', 'Wifi maintenance tomorrow 12:00–12:15. Calls on the dialer are not affected.']] },
    },
    /* week view. d: 0 = Mon Dec 14 ... 4 = Fri Dec 18. h in hours */
    cal: [
      { d: 2, h: 9, len: .5, t: 'Sales standup', who: 'Team', done: 1 },
      { d: 2, h: 9.5, len: 1, t: 'Call block · Kranich, Brightside, Nordlicht', who: 'You' },
      { d: 2, h: 10.5, len: .34, t: '1:1 Katrin / You', who: 'Katrin, You' },
      { d: 2, h: 12, len: .5, t: 'Lunch with Ole', who: 'Ole, You' },
      { d: 2, h: 14, len: 1, t: 'Product training: capacity view', who: 'Felix, new joiners' },
      { d: 0, h: 9, len: .5, t: 'Sales standup', who: 'Team', done: 1 },
      { d: 1, h: 9, len: .5, t: 'Sales standup', who: 'Team', done: 1 },
      { d: 3, h: 9, len: .5, t: 'Sales standup', who: 'Team' },
      { d: 3, h: 14, len: 1, t: 'Formfabrik demo (Priya)', who: 'Priya, Sophie Wolff' },
      { d: 4, h: 9, len: .5, t: 'Sales standup', who: 'Team' },
      { d: 4, h: 15, len: 1, t: 'Security training', who: 'You' },
    ],
    sequences: [
      { id: 'q4', name: 'Agencies Q4 · webinar follow-up', owner: 'katrin', enrolled: [['jonas', 'Step 2 · opened 3×'], ['tom', 'Step 1 · opened 2×'], [null, 'Lea Hartmann · step 2'], [null, 'Paul Richter · finished']], steps: [['mail', 'Day 1', 'Email', 'Thanks for joining the webinar', 'Hi {first}, thanks for joining "Planning a team of 20+". The recording is here. If planning people across projects is on your list for next year, I\'m happy to show you how other agencies do it.'], ['mail', 'Day 4', 'Email', 'Stop double-booking your designers', 'Hi {first}, most agencies we talk to plan people in a spreadsheet until two designers end up on the same pitch. Plotline shows who is free when, across every project. Worth 15 minutes?'], ['phone', 'Day 7', 'Call', 'Call task for the owner', 'Reference the webinar. Ask how they plan people today.'], ['mail', 'Day 12', 'Email', 'Should I close your file?', 'Hi {first}, I haven\'t heard back, so I\'ll assume timing isn\'t right. Reply "later" and I\'ll check in next quarter.']] },
      { id: 'events', name: 'Events · cold', owner: 'sam', enrolled: [['aylin', 'Step 3 · replied · paused']], steps: [['mail', 'Day 1', 'Email', 'Freelancers on two events at once?', 'Hi {first}, event teams tell us their freelancer plan lives in five spreadsheets. Plotline puts it in one view.'], ['phone', 'Day 3', 'Call', 'Call task for the owner', 'Keep it short. Ask about their busiest season.'], ['mail', 'Day 8', 'Email', 'Planning 12 events at once', 'Hi {first}, if spring is your busy season, now is when the planning starts. 15 minutes?']] },
      { id: 'reengage', name: 'Re-engage · closed lost', owner: 'priya', enrolled: [], steps: [['mail', 'Day 1', 'Email', 'Anything changed since we spoke?', 'Hi {first}, last time timing wasn\'t right. Has anything changed in how you plan your team?']] },
    ],
    /* team activity this week (Mon to yesterday), sample data */
    report: [['ole', 86, 21, 5], ['priya', 34, 18, 6], ['sam', 40, 12, 3]],
  },

});
