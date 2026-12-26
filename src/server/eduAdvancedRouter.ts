import express from 'express';
import crypto from 'crypto';
import { db, nowIso } from './commerceDb';
import { optionalAuth, type AuthedRequest } from './authService';
import {
  ALL_CBT_QUESTIONS,
  ENRICHED_SUBJECT_CATALOG,
  getQuestionsForExam,
  type CbtQuestion,
  type ExamBoard,
} from './examBank';

// Safe additive migration for topic-level weakness tracking
try {
  db.exec(`ALTER TABLE eco_quizverse_attempts ADD COLUMN topic_breakdown_json TEXT DEFAULT '{}'`);
} catch {
  // column already exists
}

db.exec(`
  CREATE TABLE IF NOT EXISTS eco_quiz_rooms (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    host_name TEXT NOT NULL,
    host_user_id TEXT,
    exam_board TEXT NOT NULL DEFAULT 'ALL',
    subjects_json TEXT NOT NULL,
    question_ids_json TEXT NOT NULL,
    duration_sec INTEGER NOT NULL DEFAULT 300,
    status TEXT NOT NULL DEFAULT 'lobby', -- lobby | active | finished
    started_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_quiz_room_players (
    id TEXT PRIMARY KEY,
    room_code TEXT NOT NULL,
    player_token TEXT NOT NULL,
    player_name TEXT NOT NULL,
    user_id TEXT,
    answers_json TEXT NOT NULL DEFAULT '{}',
    correct_count INTEGER NOT NULL DEFAULT 0,
    answered_count INTEGER NOT NULL DEFAULT 0,
    score INTEGER NOT NULL DEFAULT 0,
    finished INTEGER NOT NULL DEFAULT 0,
    joined_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(room_code, player_token)
  );
`);

// In-memory SSE subscriber registry per room code
const roomClients = new Map<string, Set<express.Response>>();

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateRoomCode(): string {
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return code;
}

function sanitizeQuestions(questions: CbtQuestion[]) {
  return questions.map(({ correctIndex: _c, explanation: _e, workingSteps: _w, ...q }) => q);
}

interface RoomRow {
  id: string;
  code: string;
  title: string;
  host_name: string;
  host_user_id: string | null;
  exam_board: string;
  subjects_json: string;
  question_ids_json: string;
  duration_sec: number;
  status: 'lobby' | 'active' | 'finished';
  started_at: string | null;
  created_at: string;
}

interface PlayerRow {
  id: string;
  room_code: string;
  player_token: string;
  player_name: string;
  answers_json: string;
  correct_count: number;
  answered_count: number;
  score: number;
  finished: number;
  updated_at: string;
}

function buildRoomSnapshot(code: string, includeQuestions = true) {
  const room = db.prepare('SELECT * FROM eco_quiz_rooms WHERE code = ?').get(code) as RoomRow | undefined;
  if (!room) return null;

  const players = db
    .prepare(
      `SELECT id, room_code, player_name, correct_count, answered_count, score, finished, updated_at
       FROM eco_quiz_room_players
       WHERE room_code = ?
       ORDER BY score DESC, correct_count DESC, updated_at ASC`
    )
    .all(code) as Array<Omit<PlayerRow, 'player_token'>>;

  const questionIds: string[] = JSON.parse(room.question_ids_json || '[]');
  const rawQuestions = getQuestionsForExam({ questionIds });
  const totalQuestions = rawQuestions.length;

  return {
    id: room.id,
    code: room.code,
    title: room.title,
    hostName: room.host_name,
    examBoard: room.exam_board,
    subjects: JSON.parse(room.subjects_json || '[]') as string[],
    durationSec: room.duration_sec,
    status: room.status,
    startedAt: room.started_at,
    createdAt: room.created_at,
    totalQuestions,
    players: players.map((p, idx) => ({
      rank: idx + 1,
      id: p.id,
      name: p.player_name,
      correctCount: p.correct_count,
      answeredCount: p.answered_count,
      score: p.score,
      finished: Boolean(p.finished),
      accuracy: p.answered_count > 0 ? Math.round((p.correct_count / p.answered_count) * 100) : 0,
      updatedAt: p.updated_at,
    })),
    questions: includeQuestions ? sanitizeQuestions(rawQuestions) : undefined,
    revealSolutions:
      room.status === 'finished'
        ? rawQuestions.map((q) => ({
            id: q.id,
            subject: q.subject,
            topic: q.topic,
            question: q.question,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
          }))
        : undefined,
  };
}

function broadcastRoomUpdate(code: string) {
  const clients = roomClients.get(code);
  if (!clients || clients.size === 0) return;
  const snapshot = buildRoomSnapshot(code, true);
  if (!snapshot) return;
  const payload = `event: room_update\nid: ${Date.now()}\ndata: ${JSON.stringify(snapshot)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

export function attachEduAdvancedRoutes(router: express.Router) {
  // ================= 1. ADAPTIVE WEAK-TOPIC CBT GENERATOR =================
  router.post('/eduverse/adaptive', optionalAuth, (req: AuthedRequest, res) => {
    const requestedCount = Math.max(5, Math.min(30, Number(req.body?.count || 12)));
    const preferredBoardRaw = String(req.body?.board || '').toUpperCase();
    const preferredBoard: ExamBoard | undefined =
      preferredBoardRaw === 'JAMB' || preferredBoardRaw === 'WAEC' ? preferredBoardRaw : undefined;
    const focusSubjects = Array.isArray(req.body?.subjects)
      ? req.body.subjects.map(String).filter(Boolean)
      : [];

    // Gather attempts for this signed-in user, or recent local/global attempts if guest
    const attemptRows = (
      req.user?.id
        ? db
            .prepare(
              `SELECT breakdown_json, topic_breakdown_json, created_at
               FROM eco_quizverse_attempts
               WHERE user_id = ?
               ORDER BY created_at DESC LIMIT 40`
            )
            .all(req.user.id)
        : db
            .prepare(
              `SELECT breakdown_json, topic_breakdown_json, created_at
               FROM eco_quizverse_attempts
               ORDER BY created_at DESC LIMIT 25`
            )
            .all()
    ) as Array<{ breakdown_json: string; topic_breakdown_json?: string; created_at: string }>;

    const subjectStats: Record<string, { correct: number; total: number }> = {};
    const topicStats: Record<string, { subject: string; topic: string; correct: number; total: number }> = {};

    for (const row of attemptRows) {
      try {
        const subMap = JSON.parse(row.breakdown_json || '{}') as Record<string, { correct: number; total: number }>;
        for (const [sub, st] of Object.entries(subMap)) {
          if (!subjectStats[sub]) subjectStats[sub] = { correct: 0, total: 0 };
          subjectStats[sub].correct += Number(st.correct || 0);
          subjectStats[sub].total += Number(st.total || 0);
        }
      } catch {
        // ignore malformed row
      }
      try {
        const tpMap = JSON.parse(row.topic_breakdown_json || '{}') as Record<
          string,
          { subject: string; correct: number; total: number }
        >;
        for (const [key, st] of Object.entries(tpMap)) {
          const parts = key.split(' · ');
          const topicName = parts.slice(1).join(' · ') || key;
          if (!topicStats[key]) {
            topicStats[key] = { subject: st.subject || parts[0], topic: topicName, correct: 0, total: 0 };
          }
          topicStats[key].correct += Number(st.correct || 0);
          topicStats[key].total += Number(st.total || 0);
        }
      } catch {
        // ignore malformed row
      }
    }

    const weakSubjects = Object.entries(subjectStats)
      .filter(([, s]) => s.total > 0)
      .map(([subject, s]) => ({
        subject,
        correct: s.correct,
        total: s.total,
        accuracy: Math.round((s.correct / s.total) * 100),
      }))
      .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);

    const weakTopics = Object.values(topicStats)
      .filter((t) => t.total > 0)
      .map((t) => ({
        ...t,
        accuracy: Math.round((t.correct / t.total) * 100),
      }))
      .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);

    // Build adaptive candidate pool prioritized by weakest topics -> weakest subjects -> selected focus subjects -> balanced diagnostic
    let pool = ALL_CBT_QUESTIONS.filter((q) => {
      if (preferredBoard && q.board !== preferredBoard && q.board !== 'BOTH') return false;
      if (focusSubjects.length && !focusSubjects.includes(q.subject)) return false;
      return true;
    });
    if (pool.length < requestedCount) {
      pool = ALL_CBT_QUESTIONS;
    }

    const chosen: CbtQuestion[] = [];
    const used = new Set<string>();
    const addUnique = (q: CbtQuestion) => {
      if (used.has(q.id) || chosen.length >= requestedCount) return;
      used.add(q.id);
      chosen.push(q);
    };

    // 1. Prioritize weakest topics (< 75% accuracy)
    for (const wt of weakTopics.filter((t) => t.accuracy < 75)) {
      const matching = pool.filter((q) => q.subject === wt.subject && q.topic === wt.topic);
      for (const q of matching) addUnique(q);
      if (chosen.length >= requestedCount) break;
    }

    // 2. Prioritize weakest subjects (< 75% accuracy)
    for (const ws of weakSubjects.filter((s) => s.accuracy < 75)) {
      const matching = pool.filter((q) => q.subject === ws.subject);
      for (const q of matching) addUnique(q);
      if (chosen.length >= requestedCount) break;
    }

    // 3. Round-robin fill across core or remaining pool so set is well-balanced
    const corePriority = ['Use of English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Computer Studies'];
    const orderedFill = [...pool].sort((a, b) => {
      const ai = corePriority.indexOf(a.subject);
      const bi = corePriority.indexOf(b.subject);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
    for (const q of orderedFill) {
      addUnique(q);
      if (chosen.length >= requestedCount) break;
    }

    const mode: 'weak_targeted' | 'diagnostic' =
      weakTopics.some((t) => t.accuracy < 75) || weakSubjects.some((s) => s.accuracy < 75)
        ? 'weak_targeted'
        : 'diagnostic';

    res.json({
      success: true,
      mode,
      attemptCountAnalyzed: attemptRows.length,
      weakSubjects: weakSubjects.slice(0, 6),
      weakTopics: weakTopics.slice(0, 8),
      questions: sanitizeQuestions(chosen),
    });
  });

  // ================= 2. FULL-LENGTH JAMB / WAEC MOCK SIMULATOR =================
  router.post('/eduverse/mock', optionalAuth, (req: AuthedRequest, res) => {
    const boardRaw = String(req.body?.board || 'JAMB').toUpperCase();
    const board: ExamBoard = boardRaw === 'WAEC' ? 'WAEC' : 'JAMB';
    const requestedSubjects: string[] = Array.isArray(req.body?.subjects)
      ? Array.from(new Set(req.body.subjects.map((s: unknown) => String(s)).filter(Boolean)))
      : ['Use of English', 'Mathematics', 'Physics', 'Chemistry'];

    // Ensure compulsory English is first for JAMB 4-subject UTME simulation
    const subjects = requestedSubjects.slice(0, 4);
    if (board === 'JAMB' && !subjects.includes('Use of English')) {
      subjects.unshift('Use of English');
      if (subjects.length > 4) subjects.pop();
    }

    const perSubjectTarget = Math.max(3, Math.min(25, Number(req.body?.perSubject || 10)));
    const durationMin = Math.max(10, Math.min(180, Number(req.body?.durationMin || (subjects.length * 10))));

    const bySubject: Record<string, ReturnType<typeof sanitizeQuestions>> = {};
    const orderedAll: CbtQuestion[] = [];

    for (const sub of subjects) {
      let candidates = ALL_CBT_QUESTIONS.filter(
        (q) => q.subject === sub && (q.board === board || q.board === 'BOTH')
      );
      if (candidates.length === 0) {
        candidates = ALL_CBT_QUESTIONS.filter((q) => q.subject === sub);
      }
      // Deterministic shuffle using CSPRNG for authentic mock variety
      const shuffled = [...candidates].sort(() => crypto.randomInt(-100, 100));
      const picked = shuffled.slice(0, perSubjectTarget);
      bySubject[sub] = sanitizeQuestions(picked);
      orderedAll.push(...picked);
    }

    const mockId = `MOCK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    res.json({
      success: true,
      mockId,
      board,
      subjects,
      durationMin,
      totalQuestions: orderedAll.length,
      maxUtmeScore: board === 'JAMB' ? 400 : 100,
      questionsBySubject: bySubject,
      questions: sanitizeQuestions(orderedAll),
    });
  });

  // ================= 3. LIVE STUDY GROUPS & PEER QUIZ CHALLENGES (SSE + SQLITE) =================
  router.get('/eduverse/rooms', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT r.code, r.title, r.host_name, r.exam_board, r.subjects_json, r.duration_sec, r.status, r.created_at,
                (SELECT COUNT(*) FROM eco_quiz_room_players p WHERE p.room_code = r.code) AS player_count
         FROM eco_quiz_rooms r
         ORDER BY r.created_at DESC
         LIMIT 20`
      )
      .all() as Array<{
      code: string;
      title: string;
      host_name: string;
      exam_board: string;
      subjects_json: string;
      duration_sec: number;
      status: string;
      created_at: string;
      player_count: number;
    }>;

    res.json({
      success: true,
      rooms: rows.map((r) => ({
        code: r.code,
        title: r.title,
        hostName: r.host_name,
        examBoard: r.exam_board,
        subjects: JSON.parse(r.subjects_json || '[]') as string[],
        durationSec: r.duration_sec,
        status: r.status,
        playerCount: Number(r.player_count || 0),
        createdAt: r.created_at,
      })),
    });
  });

  router.post('/eduverse/rooms', optionalAuth, (req: AuthedRequest, res) => {
    const hostName = String(req.user?.full_name || req.body?.hostName || 'Host').trim().slice(0, 40) || 'Host';
    const title = String(req.body?.title || `${hostName}'s Study Battle`).trim().slice(0, 80);
    const examBoardRaw = String(req.body?.examBoard || 'ALL').toUpperCase();
    const examBoard = examBoardRaw === 'JAMB' || examBoardRaw === 'WAEC' ? examBoardRaw : 'ALL';
    const subjects = Array.isArray(req.body?.subjects) && req.body.subjects.length
      ? req.body.subjects.map(String).filter(Boolean).slice(0, 4)
      : ['Use of English', 'Mathematics'];
    const questionCount = Math.max(4, Math.min(20, Number(req.body?.questionCount || 8)));
    const durationSec = Math.max(60, Math.min(1800, Number(req.body?.durationSec || 300)));

    let pool = ALL_CBT_QUESTIONS.filter((q) => {
      if (examBoard !== 'ALL' && q.board !== examBoard && q.board !== 'BOTH') return false;
      return subjects.includes(q.subject);
    });
    if (pool.length < 4) pool = ALL_CBT_QUESTIONS.filter((q) => subjects.includes(q.subject));
    if (pool.length < 4) pool = ALL_CBT_QUESTIONS;

    const selected = [...pool]
      .sort(() => crypto.randomInt(-100, 100))
      .slice(0, questionCount);

    let code = generateRoomCode();
    while (db.prepare('SELECT 1 FROM eco_quiz_rooms WHERE code = ?').get(code)) {
      code = generateRoomCode();
    }

    const id = crypto.randomUUID();
    const t = nowIso();
    const playerToken = crypto.randomBytes(12).toString('hex');

    db.prepare(
      `INSERT INTO eco_quiz_rooms (id, code, title, host_name, host_user_id, exam_board, subjects_json, question_ids_json, duration_sec, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'lobby', ?)`
    ).run(
      id,
      code,
      title,
      hostName,
      req.user?.id || null,
      examBoard,
      JSON.stringify(subjects),
      JSON.stringify(selected.map((q) => q.id)),
      durationSec,
      t
    );

    // Auto-join creator as player 1
    db.prepare(
      `INSERT INTO eco_quiz_room_players (id, room_code, player_token, player_name, user_id, answers_json, correct_count, answered_count, score, finished, joined_at, updated_at)
       VALUES (?, ?, ?, ?, ?, '{}', 0, 0, 0, 0, ?, ?)`
    ).run(crypto.randomUUID(), code, playerToken, hostName, req.user?.id || null, t, t);

    res.status(201).json({
      success: true,
      code,
      playerToken,
      isHost: true,
      room: buildRoomSnapshot(code, true),
    });
  });

  router.get('/eduverse/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const snapshot = buildRoomSnapshot(code, true);
    if (!snapshot) return res.status(404).json({ success: false, message: 'Study room not found.' });
    res.json({ success: true, room: snapshot });
  });

  router.get('/eduverse/rooms/:code/stream', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const snapshot = buildRoomSnapshot(code, true);
    if (!snapshot) {
      res.status(404).json({ success: false, message: 'Study room not found.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clients = roomClients.get(code);
    if (!clients) {
      clients = new Set();
      roomClients.set(code, clients);
    }
    clients.add(res);

    // Initial authoritative sync immediately on connect / reconnect
    res.write(`event: room_update\nid: ${Date.now()}\ndata: ${JSON.stringify(snapshot)}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(`: ping\n\n`);
      } catch {
        clearInterval(keepAlive);
        clients?.delete(res);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      clients?.delete(res);
      if (clients && clients.size === 0) roomClients.delete(code);
    });
  });

  router.post('/eduverse/rooms/:code/join', optionalAuth, (req: AuthedRequest, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = db.prepare('SELECT * FROM eco_quiz_rooms WHERE code = ?').get(code) as RoomRow | undefined;
    if (!room) return res.status(404).json({ success: false, message: 'Room code not found. Check the 6-character code.' });

    const playerName = String(req.user?.full_name || req.body?.playerName || '').trim().slice(0, 40);
    if (!playerName) return res.status(400).json({ success: false, message: 'Enter your display name to join.' });

    const suppliedToken = String(req.body?.playerToken || '').trim();
    const playerToken = suppliedToken || crypto.randomBytes(12).toString('hex');
    const t = nowIso();

    const existing = db
      .prepare('SELECT * FROM eco_quiz_room_players WHERE room_code = ? AND player_token = ?')
      .get(code, playerToken) as PlayerRow | undefined;

    if (!existing) {
      db.prepare(
        `INSERT INTO eco_quiz_room_players (id, room_code, player_token, player_name, user_id, answers_json, correct_count, answered_count, score, finished, joined_at, updated_at)
         VALUES (?, ?, ?, ?, ?, '{}', 0, 0, 0, 0, ?, ?)`
      ).run(crypto.randomUUID(), code, playerToken, playerName, req.user?.id || null, t, t);
    }

    broadcastRoomUpdate(code);
    res.json({
      success: true,
      code,
      playerToken,
      isHost: room.host_name === playerName && existing?.id === (db.prepare('SELECT id FROM eco_quiz_room_players WHERE room_code = ? ORDER BY joined_at ASC LIMIT 1').get(code) as { id?: string } | undefined)?.id,
      room: buildRoomSnapshot(code, true),
    });
  });

  router.post('/eduverse/rooms/:code/start', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = db.prepare('SELECT * FROM eco_quiz_rooms WHERE code = ?').get(code) as RoomRow | undefined;
    if (!room) return res.status(404).json({ success: false, message: 'Room not found.' });

    if (room.status === 'lobby') {
      db.prepare(`UPDATE eco_quiz_rooms SET status = 'active', started_at = ? WHERE code = ?`).run(nowIso(), code);
      broadcastRoomUpdate(code);
    }
    res.json({ success: true, room: buildRoomSnapshot(code, true) });
  });

  router.post('/eduverse/rooms/:code/answer', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const playerToken = String(req.body?.playerToken || '').trim();
    const questionId = String(req.body?.questionId || '').trim();
    const choiceIndex = Number(req.body?.choiceIndex);
    const finishNow = Boolean(req.body?.finish);

    const room = db.prepare('SELECT * FROM eco_quiz_rooms WHERE code = ?').get(code) as RoomRow | undefined;
    if (!room) return res.status(404).json({ success: false, message: 'Room not found.' });

    const player = db
      .prepare('SELECT * FROM eco_quiz_room_players WHERE room_code = ? AND player_token = ?')
      .get(code, playerToken) as PlayerRow | undefined;
    if (!player) return res.status(403).json({ success: false, message: 'Join this room before submitting answers.' });

    const questionIds: string[] = JSON.parse(room.question_ids_json || '[]');
    const roomQuestions = getQuestionsForExam({ questionIds });
    const qMap = new Map(roomQuestions.map((q) => [q.id, q]));

    const answers = JSON.parse(player.answers_json || '{}') as Record<string, number>;
    let feedback: { isCorrect: boolean; correctIndex: number; explanation: string } | undefined;

    if (questionId && qMap.has(questionId) && Number.isInteger(choiceIndex) && choiceIndex >= 0 && choiceIndex <= 3) {
      // Idempotent scoring: only first recorded answer counts
      if (typeof answers[questionId] !== 'number') {
        answers[questionId] = choiceIndex;
      }
      const q = qMap.get(questionId)!;
      feedback = {
        isCorrect: answers[questionId] === q.correctIndex,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      };
    }

    // Recompute server-authoritative score from answers map
    let correctCount = 0;
    const answeredCount = Object.keys(answers).length;
    for (const [qid, picked] of Object.entries(answers)) {
      const q = qMap.get(qid);
      if (q && picked === q.correctIndex) correctCount += 1;
    }

    const score = correctCount * 100;
    const isFinished = finishNow || answeredCount >= roomQuestions.length ? 1 : 0;

    db.prepare(
      `UPDATE eco_quiz_room_players
       SET answers_json = ?, correct_count = ?, answered_count = ?, score = ?, finished = ?, updated_at = ?
       WHERE id = ?`
    ).run(JSON.stringify(answers), correctCount, answeredCount, score, isFinished, nowIso(), player.id);

    // Auto-finish room when every joined player finishes
    const pendingCount = (
      db
        .prepare('SELECT COUNT(*) AS c FROM eco_quiz_room_players WHERE room_code = ? AND finished = 0')
        .get(code) as { c: number }
    ).c;
    if (room.status === 'active' && pendingCount === 0 && answeredCount > 0) {
      db.prepare(`UPDATE eco_quiz_rooms SET status = 'finished' WHERE code = ?`).run(code);
    }

    broadcastRoomUpdate(code);
    res.json({
      success: true,
      feedback,
      playerState: {
        correctCount,
        answeredCount,
        score,
        finished: Boolean(isFinished),
      },
      room: buildRoomSnapshot(code, true),
    });
  });

  // Subjects helper for room/mock pickers
  router.get('/eduverse/meta', (_req, res) => {
    res.json({
      success: true,
      subjects: ENRICHED_SUBJECT_CATALOG.map((s) => ({
        name: s.name,
        category: s.category,
        boards: s.boards,
        questionCount: s.questionCount,
      })),
    });
  });
}
