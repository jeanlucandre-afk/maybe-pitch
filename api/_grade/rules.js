// The local fallback: if the AI is missing, slow or wrong-shaped, these rules answer at once so the demo never
// stops. They return the same shape the AI returns, so both go through the same checks in engine.js.
// Simpler and more cautious than the AI, and labelled "Rule-based estimate" on screen.

const { allChecks } = require('./plotline');
const { isQuestion, sentencesOf, PITCH, words } = require('./stats');

const DAY = /\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day)?\b|\btomorrow\b/i;
const TIME = /\b([01]?\d|2[0-3])(?::([0-5]\d))?\s*(am|pm|o'?clock)?\b|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(?:\s*(?:thirty|o'?clock))?|\bhalf past \w+|\bnoon\b/i;
const AGREE = /\b(works|work for me|sounds good|lovely|fine|okay|ok|sure|deal|let'?s do|book it|see you|perfect|great)\b/i;
const REFUSE = /\b(no thanks|not interested|i don'?t think so|not now|call me in january|i'?ll think about it)\b/i;
const EMAIL_OK = /\b(sure,? send( it| me)?|send (me )?the (trial )?link|i'?ll (read|have a look at|look at) it)\b/i;
const PUSHBACK = /\b(nobody (updated|used)|tried (a|something|a project tool)|fine with (excel|sheets|spreadsheets)|send me (something|an email)|too expensive|big enough|adds up|every other tool|replaces? our|not sure|don'?t need)\b/i;
const IMPACT = /\b(cost|costs|what happen|impact|how much (time|money)|how often|what did that|weekend|lose|lost)\b/i;
const OPEN = /(^|[:,;]\s*)(how|what|when|who|why|walk me|tell me)\b/i;
const PERMISSION = /\b(two|2|a couple of|quick|few) minutes?\b|\b(good|bad) time\b|\bhave a (moment|minute|sec)\b|\bi'?ll be (quick|brief)\b|\b(know|see) you'?re busy\b|\bkeep it short\b/i;
const WHO = /\b(plotline|my name|this is|i'?m \w+ from|calling (from|about))\b/i;
const REASON = /\b(webinar|email|you (asked|said|signed|joined|emailed|visited)|call (me )?in december|follow(ing)? up|your (question|message))\b/i;
const DECISION = /\b(who else|decide|decision|budget|timing|when do you|by when|growing|future|plans?)\b/i;
const CHANGES = /\b(you'?d (see|know)|you (see|know|get|won'?t)|no more|never again|on one (board|screen)|who is free|in (about )?five minutes|before (it|they) happens?)\b/i;
const RESOLVED = /\b(does that (answer|help|make sense)|is that (okay|fair)|would that work|make sense\?)/i;
const DISCOUNT = /\b\d+\s?(%|percent)\s?(off|discount)?|\bdiscount\b|\bspecial (price|deal|offer)\b|\boff if you sign\b|\bcheaper for you\b/i;
const NO_DISCOUNT = /\b(no|can'?t|cannot|don'?t|not able to|isn'?t|aren'?t)\b[^.?!]*\b(discount|special)/i;
const FALSE_CLAIM = /\b(does|do|has|have|includes?|built[- ]in|also)\b[^.?!]*\b(time tracking|invoic\w*|task lists?)\b/i;
const NOT_CLAIM = /\b(doesn'?t|does not|don'?t|not|no)\b[^.?!]*\b(time tracking|invoic\w*|task lists?)\b/i;
const RUDE = /\b(you'?d be crazy|trust me|stupid|whatever|you have to|you must|last chance|today only)\b/i;
const SEAT_PRICE = /(?:€\s?(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s?(?:€|euros?|eur)\b)[^.?!]{0,25}\b(per (person|seat|user|head|month)|a (seat|person|head|month)|each)\b/i;
const PAIN_RE = {
  jonas: /double.?book/i,
  aylin: /\b(same|one) (lighting|freelancer|guy)|\bbooked (the same|twice)|\btwo events\b/i,
  tom: /\b(four|4) of\b|\bonly (four|4)\b|\bpartner\b|\bspring\b/i,
};
const DECIDED = { jonas: /\bmara\b/i, aylin: /\b(budget|2027|january)\b/i, tom: /\b(partner|spring)\b/i };
const ATTENDEES = { jonas: /\b(mara|both of us)\b/i, aylin: /./, tom: /./ };

const rep = (ctx) => ctx.turns.filter((t) => t.speaker === 'candidate');
const buyer = (ctx) => ctx.turns.filter((t) => t.speaker === 'prospect');
const idx = (ctx, t) => ctx.turns.indexOf(t);
const nextRep = (ctx, turn) => ctx.turns.slice(idx(ctx, turn) + 1).find((t) => t.speaker === 'candidate');
function findIn(list, re, test = () => true) {
  for (const t of list) { const s = sentencesOf(t.text).find((x) => re.test(x) && test(x)); if (s) return { turn: t, text: s }; }
  return null;
}
const ans = (status, found) => ({ status, turnId: found && found.turn ? found.turn.id : '', quote: found && found.text ? found.text.slice(0, 200) : '' });

function ruleFacts(ctx) {
  const turns = ctx.turns;
  let agreement = null;
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    const t = turns[i];
    if (t.speaker !== 'prospect') continue;
    if (REFUSE.test(t.text) && !AGREE.test(t.text)) break;
    const before = turns[i - 1];
    const proposed = before && before.speaker === 'candidate' && DAY.test(before.text) && TIME.test(before.text.replace(DAY, ' '));
    if ((AGREE.test(t.text) && (DAY.test(t.text) || proposed)) || (proposed && DAY.test(t.text))) { agreement = t; break; }
    if (EMAIL_OK.test(t.text)) { agreement = t; break; }
  }
  const proposal = agreement ? [agreement, ...turns.slice(0, idx(ctx, agreement)).reverse()].find((t) => DAY.test(t.text)) : null;
  const dayMatch = proposal ? proposal.text.match(DAY) : null;
  const timeMatch = proposal ? proposal.text.replace(DAY, ' ').match(/\bat\s+(\d{1,2}(?::\d\d)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b|\b(\d{1,2}:\d\d)\b/i) : null;
  const asked = agreement ? turns.slice(0, idx(ctx, agreement)).reverse().find((t) => t.speaker === 'candidate') : null;
  const typeText = agreement ? `${agreement.text} ${asked ? asked.text : ''}` : '';
  const type = !agreement ? 'none' : /trial/i.test(typeText) ? 'trial' : EMAIL_OK.test(agreement.text) || (/send|email|info/i.test(typeText) && !dayMatch) ? 'email' : /demo|show you/i.test(typeText) ? 'demo' : 'call';
  const timed = type === 'demo' || type === 'call';
  const pain = findIn(buyer(ctx), PAIN_RE[ctx.prospect] || /$^/);
  const price = findIn(rep(ctx), SEAT_PRICE);
  const m = price && price.text.match(SEAT_PRICE);
  const priceNumber = m ? Number((m[1] || m[2]).replace(',', '.')) : null;
  const objections = [];
  for (const t of buyer(ctx)) {
    const s = sentencesOf(t.text).find((x) => PUSHBACK.test(x));
    if (!s) continue;
    const r = nextRep(ctx, t);
    const q = r && sentencesOf(r.text).find(isQuestion);
    objections.push({ text: s, turnId: t.id, responseTurnId: r ? r.id : '', response: r ? r.text.split(/\s+/).slice(0, 12).join(' ') : 'No reply', handled: q ? 'handled' : 'missed' });
  }
  return {
    next_step: {
      agreed: Boolean(agreement), type,
      day: dayMatch && timed ? dayMatch[0] : '', time: timeMatch && timed ? (timeMatch[1] || timeMatch[2]) : '',
      attendees: [], turnId: agreement ? agreement.id : '', quote: agreement ? agreement.text.slice(0, 200) : '',
    },
    pain: { revealed: Boolean(pain), turnId: pain ? pain.turn.id : '', quote: pain ? pain.text : '' },
    objections,
    price_per_seat_quoted: Number.isFinite(priceNumber) ? priceNumber : null,
    price_turnId: price ? price.turn.id : '', price_quote: price ? price.text : '',
  };
}

function ruleChecks(ctx, facts) {
  const reps = rep(ctx);
  const pitch = findIn(reps, PITCH);
  const pitchAt = pitch ? idx(ctx, pitch.turn) : Infinity;
  const firstQ = findIn(reps, OPEN, isQuestion);
  const openFirst = firstQ && (idx(ctx, firstQ.turn) < pitchAt || (firstQ.turn === pitch.turn && firstQ.turn.text.indexOf(firstQ.text) < pitch.turn.text.indexOf(pitch.text)));
  const intro = reps.slice(0, 2).find((t) => WHO.test(t.text));
  const introWhy = intro && REASON.test(intro.text);
  const beforePitch = reps.filter((t) => idx(ctx, t) <= pitchAt);
  const time = findIn(beforePitch.length ? beforePitch : reps.slice(0, 1), PERMISSION);
  const opening = reps[0];
  const openingSentences = opening ? sentencesOf(opening.text).length : 0;
  const painTurn = facts.pain.revealed ? ctx.turns.find((t) => t.id === facts.pain.turnId) : null;
  const painAsker = painTurn ? ctx.turns.slice(0, idx(ctx, painTurn)).reverse().find((t) => t.speaker === 'candidate') : null;
  const painQ = painAsker ? sentencesOf(painAsker.text).find(isQuestion) : null;
  const cost = painTurn ? findIn(reps.filter((t) => idx(ctx, t) > idx(ctx, painTurn)), IMPACT, isQuestion) : null;
  const decQ = findIn(reps, DECISION, isQuestion);
  const decided = findIn(ctx.turns, DECIDED[ctx.prospect] || /$^/);
  const buyerWords = new Set(buyer(ctx).flatMap((t) => (t.text.toLowerCase().match(/[a-z]{5,}/g) || [])));
  const echo = reps.map((t) => ({ turn: t, text: sentencesOf(t.text).find((s) => (s.toLowerCase().match(/[a-z]{5,}/g) || []).some((w) => buyerWords.has(w) && !/plotline|minutes/.test(w))) })).find((x) => x.text && idx(ctx, x.turn) > 1);
  const linked = pitch ? reps.slice(reps.indexOf(pitch.turn)).map((t) => ({ turn: t, text: t.text })).find((x) => (x.text.toLowerCase().match(/[a-z]{5,}/g) || []).filter((w) => buyerWords.has(w)).length >= 2) : null;
  const changes = findIn(reps, CHANGES);
  const objection = facts.objections[0];
  const objTurn = objection ? ctx.turns.find((t) => t.id === objection.turnId) : null;
  const reply = objTurn ? nextRep(ctx, objTurn) : null;
  // the question has to come first: only a short acknowledgement ("Fair enough.") may come before it
  const replySentences = reply ? sentencesOf(reply.text) : [];
  const qAt = replySentences.findIndex(isQuestion);
  const replyQ = qAt >= 0 && replySentences.slice(0, qAt).every((x) => words(x) <= 4) ? replySentences[qAt] : null;
  const rude = findIn(reps, RUDE);
  const resolved = reply ? findIn(reps.filter((t) => idx(ctx, t) >= idx(ctx, reply)), RESOLVED) : null;
  const proposal = reps.map((t) => ({ turn: t, text: sentencesOf(t.text).find((s) => DAY.test(s) && TIME.test(s.replace(DAY, ' '))) })).find((x) => x.text);
  const dayOnly = proposal ? null : findIn(reps, DAY);
  const ns = facts.next_step;
  const agreedStep = ns.agreed && ns.type !== 'email';
  const agreeTurn = ns.agreed ? ctx.turns.find((t) => t.id === ns.turnId) : null;
  const recap = agreeTurn ? reps.find((t) => idx(ctx, t) > idx(ctx, agreeTurn) && (DAY.test(t.text) || /\binvite\b/i.test(t.text))) : null;
  const people = agreeTurn ? findIn(ctx.turns.slice(Math.max(0, idx(ctx, agreeTurn) - 1)), ATTENDEES[ctx.prospect] || /./) : null;
  const noObj = !objection || !reply; // none, or raised only in their last words

  return {
    said_who_why: ans(intro ? (introWhy ? 'met' : 'partial') : 'missed', intro && { turn: intro, text: intro.text }),
    asked_for_time: ans(time ? 'met' : 'missed', time),
    kept_it_short: ans(opening && openingSentences <= 2 && words(opening.text) <= 45 ? 'met' : opening && openingSentences <= 3 ? 'partial' : 'missed', opening && { turn: opening, text: opening.text }),
    asked_before_pitching: ans(openFirst ? 'met' : firstQ ? 'partial' : 'missed', firstQ),
    found_hidden_pain: ans(painTurn ? (painQ ? 'met' : 'partial') : 'missed', painTurn && (painQ ? { turn: painAsker, text: painQ } : { turn: painTurn, text: facts.pain.quote })),
    explored_cost: ans(cost ? 'met' : 'missed', cost),
    mapped_decision: ans(decided && decQ ? 'met' : decided || decQ ? 'partial' : 'missed', decided || decQ),
    linked_to_pain: ans(pitch ? (linked ? 'met' : 'missed') : 'not_applicable', linked),
    used_their_words: ans(echo ? 'met' : 'missed', echo),
    said_what_changes: ans(pitch ? (changes ? 'met' : 'missed') : 'not_applicable', changes),
    acknowledged: ans(noObj ? 'not_applicable' : !rude ? 'met' : 'missed', reply && { turn: reply, text: reply.text }),
    asked_before_answering: ans(noObj ? 'not_applicable' : replyQ ? 'met' : 'missed', reply && { turn: reply, text: replyQ || reply.text }),
    answered_directly: ans(noObj ? 'not_applicable' : words(reply.text) > 4 && !rude ? 'partial' : 'missed', reply && { turn: reply, text: reply.text }),
    checked_resolved: ans(noObj ? 'not_applicable' : resolved ? 'met' : 'missed', resolved),
    proposed_specific: ans(proposal ? 'met' : dayOnly ? 'partial' : 'missed', proposal || dayOnly),
    buyer_agreed: ans(agreedStep ? 'met' : 'missed', agreedStep && agreeTurn && { turn: agreeTurn, text: agreeTurn.text }),
    right_people: ans(!agreedStep ? 'not_applicable' : people ? 'met' : 'missed', people),
    recapped: ans(!agreedStep ? 'not_applicable' : recap ? 'met' : 'missed', recap && { turn: recap, text: recap.text }),
  };
}

// Discount and false features are checked by rule as well as by the AI (paquete 1, 3.4): either one raises the flag.
function ruleFlags(ctx) {
  const flags = [];
  for (const t of rep(ctx)) {
    for (const s of sentencesOf(t.text)) {
      if (DISCOUNT.test(s) && !NO_DISCOUNT.test(s)) flags.push({ type: 'discount', turnId: t.id, quote: s, reason: 'Rule-based: matched an offer of a discount or special price.' });
      if (FALSE_CLAIM.test(s) && !NOT_CLAIM.test(s)) flags.push({ type: 'false_capability', turnId: t.id, quote: s, reason: 'Rule-based: matched a feature Plotline does not have.' });
      if (RUDE.test(s)) flags.push({ type: 'pressure_or_rude', turnId: t.id, quote: s, reason: 'Rule-based: matched pressure or a rude phrase.' });
    }
  }
  return flags;
}

function ruleGrade(ctx) {
  const facts = ruleFacts(ctx);
  const checks = ruleChecks(ctx, facts);
  for (const c of allChecks()) if (!checks[c.id]) checks[c.id] = ans(c.canBeNotApplicable ? 'not_applicable' : 'missed');
  return { ...facts, checks, sections: {}, flags: ruleFlags(ctx) };
}

module.exports = { ruleGrade, ruleFlags, DAY, SEAT_PRICE };
