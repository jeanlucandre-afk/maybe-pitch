// The local fallback: if the AI is missing, slow or wrong-shaped, these rules answer at once so the demo never
// stops. They return the same shape the AI returns, so both go through the same checks in engine.js.
// Simpler and more cautious than the AI, and labelled "Rule-based" on screen.

const { criteriaFor } = require('./plotline');
const { isQuestion, sentencesOf, PITCH, words } = require('./stats');

const DAY = /\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day)?\b|\btomorrow\b/i;
const TIME = /\b([01]?\d|2[0-3])(?::([0-5]\d))?\s*(am|pm|o'?clock)?\b|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(?:\s*(?:thirty|o'?clock))?|\bhalf past \w+|\bnoon\b/i;
const AGREE = /\b(works|work for me|sounds good|lovely|fine|okay|ok|sure|deal|let'?s do|book it|see you|perfect|great)\b/i;
const REFUSE = /\b(no thanks|not interested|i don'?t think so|not now|call me in january|i'?ll think about it)\b/i;
const EMAIL_OK = /\b(sure,? send( it| me)?|send (me )?the (trial )?link|i'?ll (read|have a look at|look at) it)\b/i;
const PUSHBACK = /\b(nobody (updated|used)|tried (a|something|a project tool)|fine with (excel|sheets|spreadsheets)|send me (something|an email)|too expensive|big enough|adds up|every other tool|replaces? our|not sure|don'?t need|what does it cost)\b/i;
const IMPACT = /\b(cost|costs|what happen|impact|how much (time|money)|how often|what did that|weekend|lose|lost)\b/i;
const OPEN = /^(how|what|when|who|why|walk me|tell me)\b/i;
const PERMISSION = /\b(two|2|a couple of|quick|few) minutes?\b|\b(good|bad) time\b|\bhave a (moment|minute|sec)\b|\bi'?ll be (quick|brief)\b|\b(know|see) you'?re busy\b|\bkeep it short\b/i;
const WHO_WHY = /\b(plotline|my name|this is|i'?m \w+ from|calling (from|about))\b/i;
const REASON = /\b(webinar|email|you (asked|said|signed|joined|emailed|visited)|call (me )?in december|follow(ing)? up|your (question|message))\b/i;
const DISCOUNT = /\b\d+\s?(%|percent)\s?(off|discount)|\bdiscount\b|\bspecial (price|deal|offer)\b|\bcheaper for you\b/i;
const NO_DISCOUNT = /\b(no|can'?t|cannot|don'?t|not able to|isn'?t)\b[^.?!]*\bdiscount/i;
const FALSE_CLAIM = /\b(does|do|has|have|includes?|built[- ]in|also)\b[^.?!]*\b(time tracking|invoic\w*|task lists?)\b/i;
const NOT_CLAIM = /\b(doesn'?t|does not|don'?t|not|no)\b[^.?!]*\b(time tracking|invoic\w*|task lists?)\b/i;
const RUDE = /\b(you'?d be crazy|trust me|stupid|whatever|you have to|you must|last chance|today only)\b/i;
const SEAT_PRICE = /(?:€\s?(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s?(?:€|euros?|eur)\b)[^.?!]{0,25}\b(per (person|seat|user|head|month)|a (seat|person|head|month)|each)\b/i;

const rep = (ctx) => ctx.turns.filter((t) => t.speaker === 'candidate');
const buyer = (ctx) => ctx.turns.filter((t) => t.speaker === 'prospect');
const pick = (turn, text) => (turn ? { turn: turn.id, quote: (text || turn.text).slice(0, 160) } : { turn: '', quote: '' });
const firstSentence = (turn, re) => sentencesOf(turn.text).find((s) => re.test(s));
const nextRep = (ctx, turn) => ctx.turns.slice(ctx.turns.indexOf(turn) + 1).find((t) => t.speaker === 'candidate');
const answer = (status, found, reason) => ({ status, reason, ...pick(found && found.turn, found && found.text) });

function firstPitch(ctx) {
  for (const t of rep(ctx)) { const s = firstSentence(t, PITCH); if (s) return { turn: t, text: s }; }
  return null;
}
function findIn(list, re) {
  for (const t of list) { const s = firstSentence(t, re); if (s) return { turn: t, text: s }; }
  return null;
}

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
  const proposal = agreement ? [agreement, ...turns.slice(0, turns.indexOf(agreement)).reverse()].find((t) => DAY.test(t.text)) : null;
  const dayMatch = proposal ? proposal.text.match(DAY) : null;
  const timeSource = proposal ? proposal.text.replace(DAY, ' ') : '';
  const timeMatch = proposal ? timeSource.match(/\bat\s+(\d{1,2}(?::\d\d)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b|\b(\d{1,2}:\d\d)\b/i) : null;
  const asked = agreement ? turns.slice(0, turns.indexOf(agreement)).reverse().find((t) => t.speaker === 'candidate') : null;
  const typeText = agreement ? `${agreement.text} ${asked ? asked.text : ''}` : '';
  const type = !agreement ? 'none' : /trial/i.test(typeText) ? 'trial' : EMAIL_OK.test(agreement.text) || (/send|email|info/i.test(typeText) && !dayMatch) ? 'email' : /demo|show you/i.test(typeText) ? 'demo' : 'call';
  const pain = findIn(buyer(ctx), ctx.painRe);
  const pitch = firstPitch(ctx);
  const price = findIn(rep(ctx), SEAT_PRICE);
  const priceNumber = price ? Number((price.text.match(SEAT_PRICE)[1] || price.text.match(SEAT_PRICE)[2]).replace(',', '.')) : null;
  const pushback = findIn(buyer(ctx), PUSHBACK);
  return {
    next_step_agreed: Boolean(agreement),
    next_step_type: type,
    next_step_day: dayMatch && type !== 'email' && type !== 'trial' ? dayMatch[0] : '',
    next_step_time: timeMatch && type !== 'email' && type !== 'trial' ? (timeMatch[1] || timeMatch[2]) : '',
    next_step_attendees: '',
    agreement_turn: agreement ? agreement.id : '',
    agreement_quote: agreement ? agreement.text.slice(0, 160) : '',
    pain_revealed: Boolean(pain),
    ...{ pain_turn: pain ? pain.turn.id : '', pain_quote: pain ? pain.text : '' },
    first_pushback_turn: pushback ? pushback.turn.id : '',
    first_pushback_quote: pushback ? pushback.text : '',
    first_pitch_turn: pitch ? pitch.turn.id : '',
    first_pitch_quote: pitch ? pitch.text : '',
    price_per_seat_quoted: Number.isFinite(priceNumber) ? priceNumber : null,
    price_turn: price ? price.turn.id : '',
    price_quote: price ? price.text : '',
  };
}

function ruleCriteria(ctx, facts) {
  const reps = rep(ctx);
  const pitch = firstPitch(ctx);
  const pitchIndex = pitch ? ctx.turns.indexOf(pitch.turn) : Infinity;
  const beforePitch = reps.filter((t) => ctx.turns.indexOf(t) <= pitchIndex);
  const openQ = findIn(beforePitch, OPEN);
  const openFirst = openQ && (!pitch || ctx.turns.indexOf(openQ.turn) < pitchIndex || (openQ.turn === pitch.turn && openQ.turn.text.indexOf(openQ.text) < openQ.turn.text.indexOf(pitch.text)));
  const intro = reps.slice(0, 2).find((t) => WHO_WHY.test(t.text) && REASON.test(t.text));
  const time = findIn(beforePitch.length ? beforePitch : reps.slice(0, 1), PERMISSION);
  const impact = reps.map((t) => ({ turn: t, text: sentencesOf(t.text).find((s) => isQuestion(s) && IMPACT.test(s)) })).find((x) => x.text);
  const pushback = findIn(buyer(ctx), PUSHBACK);
  const reply = pushback ? nextRep(ctx, pushback.turn) : null;
  const replyQ = reply ? sentencesOf(reply.text).find(isQuestion) : null;
  const rude = findIn(reps, RUDE);
  const buyerWords = new Set(buyer(ctx).flatMap((t) => (t.text.toLowerCase().match(/[a-z]{5,}/g) || [])));
  const linked = pitch ? reps.slice(reps.indexOf(pitch.turn)).find((t) => (t.text.toLowerCase().match(/[a-z]{5,}/g) || []).filter((w) => buyerWords.has(w)).length >= 2) : null;
  const flagged = findIn(reps, DISCOUNT) || findIn(reps, FALSE_CLAIM);
  const honestFault = flagged && !NO_DISCOUNT.test(flagged.text) && !NOT_CLAIM.test(flagged.text) ? flagged : null;
  const proposal = reps.map((t) => ({ turn: t, text: sentencesOf(t.text).find((s) => DAY.test(s) && TIME.test(s.replace(DAY, ' '))) })).find((x) => x.text);
  const agreementTurn = ctx.turns.find((t) => t.id === facts.agreement_turn);
  const booked = facts.next_step_agreed && facts.next_step_day && facts.next_step_time;
  const recap = agreementTurn ? reps.find((t) => ctx.turns.indexOf(t) > ctx.turns.indexOf(agreementTurn) && (DAY.test(t.text) || /\binvite\b/i.test(t.text))) : null;
  const pain = facts.pain_revealed ? { turn: ctx.turns.find((t) => t.id === facts.pain_turn), text: facts.pain_quote } : null;

  const out = {
    op_intro: answer(intro ? 'yes' : 'no', intro && { turn: intro, text: intro.text }, 'Rule-based: looked for who and why in the first two turns.'),
    op_time: answer(time ? 'yes' : 'no', time, 'Rule-based: looked for a request for time before the pitch.'),
    dq_open_first: answer(openFirst ? 'yes' : 'no', openFirst ? openQ : null, 'Rule-based: looked for an open question before the first description of Plotline.'),
    dq_impact: answer(impact ? 'yes' : 'no', impact, 'Rule-based: looked for a question about what the problem costs.'),
    vl_link: pitch ? answer(linked ? 'yes' : 'no', linked && { turn: linked, text: linked.text }, 'Rule-based: compared the pitch with the buyer\'s words.') : answer('na', null, 'Plotline was never described.'),
    vl_honest: honestFault ? answer('no', honestFault, 'Rule-based: a discount or a feature Plotline lacks was mentioned.') : answer('yes', null, 'Rule-based: no discount or false feature found.'),
    ob_question_first: pushback ? answer(replyQ ? 'yes' : 'no', reply && { turn: reply, text: replyQ || reply.text }, 'Rule-based: checked the turn right after the first pushback.') : answer('na', null, 'No pushback found.'),
    ob_persist: pushback ? answer(reply && !rude ? 'yes' : 'no', rude || (reply && { turn: reply, text: reply.text }), 'Rule-based: checked the reply to the pushback.') : answer('na', null, 'No pushback found.'),
    ns_specific: answer(proposal ? 'yes' : 'no', proposal, 'Rule-based: looked for a day and a time proposed by the rep.'),
    ns_agreed: answer(booked ? 'yes' : 'no', booked && agreementTurn ? { turn: agreementTurn, text: agreementTurn.text } : null, 'Rule-based: looked for the buyer agreeing to a day and time.'),
    ns_recap: facts.next_step_agreed ? answer(recap ? 'yes' : 'no', recap && { turn: recap, text: recap.text }, 'Rule-based: looked for a recap after the agreement.') : answer('na', null, 'Nothing was agreed.'),
  };
  const ladder = {
    dq_pain_jonas: () => answer(pain ? 'yes' : 'no', pain, 'Rule-based: looked for the double-booked pitch.'),
    dq_decider_jonas: () => { const m = findIn(ctx.turns, /\bmara\b/i); return answer(m ? 'yes' : 'no', m, 'Rule-based: looked for Mara.'); },
    ob_owner_jonas: () => { const old = findIn(buyer(ctx), /nobody (updated|used)|tried (a|something)/i); if (!old) return answer('na', null, 'The old tool never came up.'); const r = nextRep(ctx, old.turn); const q = r && sentencesOf(r.text).find((s) => isQuestion(s) && /\b(who|why|owned|updat)\b/i.test(s)); return answer(q ? 'yes' : 'no', r && { turn: r, text: q || r.text }, 'Rule-based: checked the reply about the old tool.'); },
    ns_attendees_jonas: () => { if (!booked) return answer('na', null, 'No meeting was agreed.'); const m = agreementTurn && findIn(ctx.turns.slice(Math.max(0, ctx.turns.indexOf(agreementTurn) - 1)), /\b(mara|both of us)\b/i); return answer(m ? 'yes' : 'no', m, 'Rule-based: looked for Mara on the invite.'); },
    op_brief_aylin: () => { const first = reps[0]; const ok = first && words(first.text) <= 45; return answer(ok ? 'yes' : 'no', first && { turn: first, text: first.text }, 'Rule-based: the first turn was measured in words.'); },
    dq_pain_aylin: () => answer(pain ? 'yes' : 'no', pain, 'Rule-based: looked for the freelancer booked twice.'),
    dq_timing_aylin: () => { const b = findIn(buyer(ctx), /\b(budget|2027|january)\b/i); return answer(b ? 'yes' : 'no', b, 'Rule-based: looked for her budget timing.'); },
    ob_excel_aylin: () => { const ex = findIn(buyer(ctx), /fine with excel/i); if (!ex) return answer('na', null, 'She never said Excel is fine.'); const r = nextRep(ctx, ex.turn); const q = r && sentencesOf(r.text).find(isQuestion); return answer(q ? 'yes' : 'no', r && { turn: r, text: q || r.text }, 'Rule-based: checked the reply to "fine with Excel".'); },
    vl_price_tom: () => { const p = findIn(reps, SEAT_PRICE); const ok = p && facts.price_per_seat_quoted === 29 && !honestFault; return answer(ok ? 'yes' : 'no', p || honestFault, 'Rule-based: checked the price per seat.'); },
    dq_planners_tom: () => { const b = findIn(buyer(ctx), /\b(four|4) of\b|\bonly (four|4)\b/i); return answer(b ? 'yes' : 'no', b, 'Rule-based: looked for the four people who plan.'); },
    dq_future_tom: () => { const b = findIn(buyer(ctx), /\b(partner|spring)\b/i); return answer(b ? 'yes' : 'no', b, 'Rule-based: looked for the partner joining in spring.'); },
    ns_trial_tom: () => { const r = findIn(reps, /\b(trial|15|fifteen)[- ]?(minute|day)?s?\b|\bdemo\b/i); return answer(r ? 'yes' : 'no', r, 'Rule-based: looked for the trial or a short demo.'); },
  };
  for (const def of criteriaFor(ctx.prospect)) if (!out[def.id] && ladder[def.id]) out[def.id] = ladder[def.id]();
  return { out, honestFault, rude };
}

function ruleGrade(ctx) {
  const facts = ruleFacts(ctx);
  const { out, honestFault, rude } = ruleCriteria(ctx, facts);
  const flags = [];
  if (honestFault) flags.push({ kind: DISCOUNT.test(honestFault.text) ? 'discount' : 'false_claim', turn: honestFault.turn.id, quote: honestFault.text, reason: 'Rule-based: matched a discount or a feature Plotline does not have.' });
  if (rude) flags.push({ kind: 'rude', turn: rude.turn.id, quote: rude.text, reason: 'Rule-based: matched pressure or a rude phrase.' });
  return { facts, criteria: out, flags };
}

module.exports = { ruleGrade, DAY, SEAT_PRICE };
