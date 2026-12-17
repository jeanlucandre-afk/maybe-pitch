// Call stats measured by code from the turns, never by the AI and never part of the score.
// The transcript only has the start time of each turn, so durations are estimates: a turn lasts until the next
// one starts, but never longer than its words take to say at a slow pace. Shown as "approx.".

const WORD = /[\p{L}\p{N}€$%]+(?:['’]\p{L}+)?/gu;
const words = (text) => (String(text || '').match(WORD) || []).length;
const sentencesOf = (text) => (String(text || '').match(/[^.?!]+[.?!]*/g) || []).map((s) => s.trim()).filter(Boolean);
const QUESTION = /\?\s*$|^(how|what|why|when|who|where|which|do|does|did|are|is|have|has|can|could|would|will|shall)\b/i;
const isQuestion = (sentence) => QUESTION.test(sentence.trim());
const FILLER = /\b(um+|uh+|erm|you know|i mean|basically)\b/gi;
// What counts as describing the product (the first "pitch"), for "questions before the first pitch".
const PITCH = /\b(plotline (is|does|shows|imports|lets|helps|puts|gives|has|can|will)|we help|it (shows|imports|puts|warns|lets you)|imports? (your|the) (sheet|spreadsheet)|one board|capacity (view|planning)|freelancer board|holds and confirmations|slack alerts?)\b/i;

const SLOW_WPS = 1.6; // about 95 words a minute: slower than anyone talks, so longer gaps are silence
const NORMAL_WPS = 2.5; // 150 words a minute, used for the last turn

function turnSeconds(turns, i) {
  const t = turns[i];
  // With the real end of the turn (chat A sends endMs when it has it), no estimate is needed.
  if (Number.isFinite(t.endMs) && t.endMs > t.atMs) return Math.min(120, (t.endMs - t.atMs) / 1000);
  const n = words(t.text);
  const next = turns[i + 1];
  const gap = next ? Math.max(0, (next.atMs - t.atMs) / 1000) : n / NORMAL_WPS;
  return Math.max(0.5, Math.min(gap, n / SLOW_WPS + 1));
}

function callStats(turns, durationMs) {
  const list = (turns || []).filter((t) => t && typeof t.text === 'string' && t.text.trim());
  let repWords = 0, buyerWords = 0, repSec = 0, buyerSec = 0, questions = 0, fillers = 0;
  let longest = { sec: 0, atMs: 0, turnId: null };
  let run = null;
  let firstQuestion = null, firstPitch = null, questionsBeforePitch = 0;

  list.forEach((t, i) => {
    const n = words(t.text);
    const sec = turnSeconds(list, i);
    if (t.speaker === 'candidate') {
      repWords += n; repSec += sec;
      fillers += (t.text.match(FILLER) || []).length;
      run = run ? { ...run, sec: run.sec + sec } : { sec, atMs: t.atMs, turnId: t.id };
      if (run.sec > longest.sec) longest = { ...run };
      for (const s of sentencesOf(t.text)) {
        if (!firstPitch && PITCH.test(s)) firstPitch = { atMs: t.atMs, turnId: t.id };
        if (isQuestion(s)) {
          questions += 1;
          if (!firstQuestion) firstQuestion = { atMs: t.atMs, turnId: t.id };
          if (!firstPitch) questionsBeforePitch += 1;
        }
      }
    } else {
      buyerWords += n; buyerSec += sec;
      run = null;
    }
  });

  const lastMs = list.length ? list[list.length - 1].atMs + turnSeconds(list, list.length - 1) * 1000 : 0;
  const duration = Math.max(Number(durationMs) || 0, lastMs);
  const total = repSec + buyerSec;
  const minutes = repSec / 60;
  return {
    durationSec: Math.round(duration / 1000),
    turns: list.length,
    repWords,
    buyerWords,
    talkPct: total ? Math.round((repSec / total) * 100) : 0, // share of speaking time, approx.
    longestMonologueSec: Math.round(longest.sec),
    longestMonologueAtMs: longest.atMs,
    longestMonologueTurnId: longest.turnId,
    questions,
    questionsBeforePitch: firstPitch ? questionsBeforePitch : questions,
    pitched: Boolean(firstPitch),
    firstPitchAtMs: firstPitch ? firstPitch.atMs : null,
    firstQuestionSec: firstQuestion ? Math.round(firstQuestion.atMs / 1000) : null,
    wpm: minutes > 0.05 ? Math.round(repWords / minutes) : null,
    fillersPerMin: minutes > 0.05 ? Math.round((fillers / minutes) * 10) / 10 : 0,
    fillers,
    approx: !list.every((t) => Number.isFinite(t.endMs) && t.endMs > t.atMs), // no real end times: estimates
  };
}

module.exports = { callStats, words, sentencesOf, isQuestion, PITCH };
