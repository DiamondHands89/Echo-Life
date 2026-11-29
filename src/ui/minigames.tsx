// Mini-games shown before effort-based actions. Each game reports a score
// from 0 to 1, which scales the boost the action gives (see perfMult).

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  gameExhausted, gameFor, makeColorRounds, makeQuiz, perfLabel, perfMult, say, type GameState, type MiniGameSpec,
} from '../engine';
import { random } from '../engine/rng';
import { Button } from './components';
import { store } from './store';
import { useTheme, type Theme } from './theme';

type Done = (score: number) => void;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** requestAnimationFrame loop that re-renders while `on`. */
function useFrame(on: boolean, cb: (t: number) => void) {
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  });
  useEffect(() => {
    if (!on) return;
    let id = 0;
    const start = Date.now();
    const loop = () => {
      ref.current((Date.now() - start) / 1000);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [on]);
}

// ------------------------------------------------------------------ games

function TimingGame({ spec, onDone, t }: { spec: MiniGameSpec; onDone: Done; t: Theme }) {
  const ROUNDS = 3;
  const [round, setRound] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [pos, setPos] = useState(0);
  const zone = useMemo(() => ({ center: 0.2 + random() * 0.6, width: 0.24 - round * 0.05 }), [round]);
  useFrame(round < ROUNDS, (s) => setPos((Math.sin(s * (1.6 + round * 0.7)) + 1) / 2));
  const tap = () => {
    const d = Math.abs(pos - zone.center);
    const half = zone.width / 2;
    const sc = d <= half ? 1 - (d / half) * 0.25 : clamp01(0.6 - (d - half) * 3);
    const next = [...scores, sc];
    setScores(next);
    if (next.length >= ROUNDS) onDone(avg(next));
    else setRound(round + 1);
  };
  return (
    <View style={{ gap: 18 }}>
      <Text style={[styles.status, { color: t.sub }]}>Rep {Math.min(round + 1, ROUNDS)} of {ROUNDS}{scores.length ? ` · last: ${perfLabel(scores[scores.length - 1])}` : ''}</Text>
      <View style={[styles.track, { backgroundColor: t.border }]}>
        <View style={[styles.zone, { left: `${(zone.center - zone.width / 2) * 100}%`, width: `${zone.width * 100}%`, backgroundColor: t.success }]} />
        <View style={[styles.marker, { left: `${pos * 100}%`, backgroundColor: t.text }]} />
      </View>
      <Pressable onPress={tap} style={[styles.bigBtn, { backgroundColor: t.accent }]} accessibilityRole="button" accessibilityLabel="Tap now">
        <Text style={styles.bigBtnText}>{spec.emoji} NOW!</Text>
      </Pressable>
    </View>
  );
}

function MashGame({ spec, onDone, t }: { spec: MiniGameSpec; onDone: Done; t: Theme }) {
  const DURATION = 5;
  const [taps, setTaps] = useState(0);
  const [started, setStarted] = useState(false);
  const [left, setLeft] = useState(DURATION);
  const tapsRef = useRef(0);
  const doneRef = useRef(false);
  useFrame(started && left > 0, (s) => {
    const l = Math.max(0, DURATION - s);
    setLeft(l);
    if (l <= 0 && !doneRef.current) {
      doneRef.current = true;
      onDone(clamp01(tapsRef.current / (spec.target ?? 30)));
    }
  });
  const tap = () => {
    if (left <= 0) return;
    if (!started) setStarted(true);
    tapsRef.current += 1;
    setTaps(tapsRef.current);
  };
  return (
    <View style={{ gap: 18, alignItems: 'stretch' }}>
      <Text style={[styles.status, { color: t.sub }]}>{started ? `${left.toFixed(1)}s left` : 'The clock starts on your first tap'} · {taps} taps</Text>
      <View style={[styles.track, { backgroundColor: t.border }]}>
        <View style={{ width: `${clamp01(taps / (spec.target ?? 30)) * 100}%`, height: '100%', backgroundColor: t.success, borderRadius: 8 }} />
      </View>
      <Pressable onPress={tap} style={[styles.bigBtn, { backgroundColor: t.accent, paddingVertical: 44 }]} accessibilityRole="button" accessibilityLabel="Tap">
        <Text style={styles.bigBtnText}>{spec.emoji} TAP!</Text>
      </Pressable>
    </View>
  );
}

function SequenceGame({ spec, onDone, t }: { spec: MiniGameSpec; onDone: Done; t: Theme }) {
  const pads = spec.pads ?? ['1', '2', '3', '4'];
  const LEVELS = [3, 4, 5, 6];
  const makeSeq = (lv: number) => Array.from({ length: LEVELS[lv] }, () => Math.floor(random() * pads.length));
  const [level, setLevel] = useState(0);
  const [seq, setSeq] = useState<number[]>(() => makeSeq(0));
  const [lit, setLit] = useState<number | null>(null);
  const [phase, setPhase] = useState<'show' | 'input'>('show');
  const [input, setInput] = useState<number[]>([]);
  // Play the sequence back whenever a new one is dealt.
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    seq.forEach((p, i) => {
      timers.push(setTimeout(() => setLit(p), 400 + i * 650));
      timers.push(setTimeout(() => setLit(null), 400 + i * 650 + 450));
    });
    timers.push(setTimeout(() => setPhase('input'), 400 + seq.length * 650));
    return () => timers.forEach(clearTimeout);
  }, [seq]);
  const press = (i: number) => {
    if (phase !== 'input') return;
    const next = [...input, i];
    if (seq[next.length - 1] !== i) {
      onDone(clamp01((level + (input.length / seq.length) * 0.5) / LEVELS.length));
      return;
    }
    setInput(next);
    if (next.length === seq.length) {
      if (level + 1 >= LEVELS.length) onDone(1);
      else {
        setLevel(level + 1);
        setInput([]);
        setPhase('show');
        setSeq(makeSeq(level + 1));
      }
    }
  };
  return (
    <View style={{ gap: 16 }}>
      <Text style={[styles.status, { color: t.sub }]}>
        Round {level + 1} of {LEVELS.length} · {phase === 'show' ? 'Watch…' : `Your turn (${input.length}/${seq.length})`}
      </Text>
      <View style={styles.padGrid}>
        {pads.map((p, i) => (
          <Pressable
            key={p + i}
            onPress={() => press(i)}
            accessibilityRole="button"
            accessibilityLabel={p}
            style={[styles.pad, { backgroundColor: lit === i ? t.accent : t.cardAlt, borderColor: t.border }]}
          >
            <Text style={[styles.padText, { color: lit === i ? t.accentText : t.text }]}>{p}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function ReactionGame({ spec, onDone, t }: { spec: MiniGameSpec; onDone: Done; t: Theme }) {
  const TRIES = 3;
  const [tryN, setTryN] = useState(0);
  const [phase, setPhase] = useState<'wait' | 'go' | 'result'>('wait');
  const [scores, setScores] = useState<number[]>([]);
  const [msg, setMsg] = useState('Wait for it…');
  const goAt = useRef(0);
  useEffect(() => {
    if (phase !== 'wait') return;
    const id = setTimeout(() => {
      goAt.current = Date.now();
      setPhase('go');
    }, 1000 + random() * 2200);
    return () => clearTimeout(id);
  }, [phase, tryN]);
  const record = (sc: number, m: string) => {
    const next = [...scores, sc];
    setScores(next);
    setMsg(m);
    setPhase('result');
    setTimeout(() => {
      if (next.length >= TRIES) onDone(avg(next));
      else {
        setTryN((n) => n + 1);
        setMsg('Wait for it…');
        setPhase('wait');
      }
    }, 700);
  };
  const tap = () => {
    if (phase === 'wait') record(0, 'Too early!');
    else if (phase === 'go') {
      const ms = Date.now() - goAt.current;
      record(clamp01(1 - (ms - 200) / 600), `${ms} ms`);
    }
  };
  const go = phase === 'go';
  return (
    <View style={{ gap: 16 }}>
      <Text style={[styles.status, { color: t.sub }]}>Try {Math.min(tryN + 1, TRIES)} of {TRIES}</Text>
      <Pressable
        onPress={tap}
        accessibilityRole="button"
        accessibilityLabel="React"
        style={[styles.bigBtn, { backgroundColor: go ? t.success : t.cardAlt, paddingVertical: 56, borderWidth: 1, borderColor: t.border }]}
      >
        <Text style={[styles.bigBtnText, { color: go ? '#fff' : t.text }]}>{go ? `${spec.emoji} NOW!` : msg}</Text>
      </Pressable>
    </View>
  );
}

function QuizGame({ spec, onDone, t }: { spec: MiniGameSpec; onDone: Done; t: Theme }) {
  const questions = useMemo(() => makeQuiz(spec.bank ?? 'trivia', 5), [spec.bank]);
  const PER_Q = 10;
  const [i, setI] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(PER_Q);
  const answeredRef = useRef(-1);
  const answer = useCallback((choice: number) => {
    if (picked !== null || answeredRef.current === i) return;
    answeredRef.current = i;
    setPicked(choice);
    const ok = choice === questions[i].answer;
    const total = correct + (ok ? 1 : 0);
    setCorrect(total);
    setTimeout(() => {
      if (i + 1 >= questions.length) onDone(total / questions.length);
      else {
        setI(i + 1);
        setPicked(null);
      }
    }, 600);
  }, [picked, questions, i, correct, onDone]);
  useFrame(picked === null, (s) => {
    const l = Math.max(0, PER_Q - s);
    setLeft(l);
    if (l <= 0) answer(-1);
  });
  const q = questions[i];
  return (
    <View style={{ gap: 12 }}>
      <Text style={[styles.status, { color: t.sub }]}>Question {i + 1} of {questions.length} · {Math.ceil(left)}s</Text>
      <View style={[styles.track, { backgroundColor: t.border, height: 6 }]}>
        <View style={{ width: `${(left / PER_Q) * 100}%`, height: '100%', backgroundColor: t.accent, borderRadius: 3 }} />
      </View>
      <Text style={[styles.question, { color: t.text }]}>{q.q}</Text>
      {q.options.map((o, k) => {
        const show = picked !== null;
        const bg = show && k === q.answer ? t.success : show && k === picked ? t.danger : t.cardAlt;
        return (
          <Pressable key={k} onPress={() => answer(k)} accessibilityRole="button" style={[styles.option, { backgroundColor: bg, borderColor: t.border }]}>
            <Text style={{ color: show && (k === q.answer || k === picked) ? '#fff' : t.text, fontSize: 16, fontWeight: '600' }}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function BreathGame({ spec, onDone, t }: { spec: MiniGameSpec; onDone: Done; t: Theme }) {
  const BREATHS = 3;
  const FILL_SECONDS = 3.2;
  const [n, setN] = useState(0);
  const [holding, setHolding] = useState(false);
  const [fill, setFill] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const fillRef = useRef(0);
  useFrame(holding, (s) => {
    fillRef.current = s / FILL_SECONDS;
    setFill(fillRef.current);
  });
  const release = () => {
    if (!holding) return;
    setHolding(false);
    const v = fillRef.current;
    const sc = v <= 1 ? (v >= 0.85 ? 1 : (v / 0.85) * 0.8) : clamp01(1 - (v - 1) * 2.5);
    const next = [...scores, sc];
    setScores(next);
    setFill(0);
    if (next.length >= BREATHS) onDone(avg(next));
    else setN(n + 1);
  };
  const size = 80 + Math.min(fill, 1.3) * 150;
  return (
    <View style={{ gap: 16, alignItems: 'center' }}>
      <Text style={[styles.status, { color: t.sub }]}>Breath {Math.min(n + 1, BREATHS)} of {BREATHS}{scores.length ? ` · last: ${perfLabel(scores[scores.length - 1])}` : ''}</Text>
      <View style={{ height: 250, justifyContent: 'center', alignItems: 'center' }}>
        <View style={{ position: 'absolute', width: 230, height: 230, borderRadius: 115, borderWidth: 2, borderColor: t.success, borderStyle: 'dashed' }} />
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: fill > 1 ? t.danger : t.accent, opacity: 0.85 }} />
      </View>
      <Pressable
        onPressIn={() => {
          fillRef.current = 0;
          setHolding(true);
        }}
        onPressOut={release}
        accessibilityRole="button"
        accessibilityLabel="Hold to breathe in"
        style={[styles.bigBtn, { backgroundColor: holding ? t.success : t.accent, alignSelf: 'stretch' }]}
      >
        <Text style={styles.bigBtnText}>{holding ? 'Breathe in… let go at the line' : `${spec.emoji} Hold to breathe in`}</Text>
      </Pressable>
    </View>
  );
}

function TargetGame({ spec, onDone, t }: { spec: MiniGameSpec; onDone: Done; t: Theme }) {
  const SPAWNS = spec.target ?? 8;
  const randomPos = () => ({ x: 0.1 + random() * 0.8, y: 0.1 + random() * 0.8 });
  const [spawn, setSpawn] = useState(0);
  const [pos, setPos] = useState(randomPos);
  const [hits, setHits] = useState(0);
  const [visible, setVisible] = useState(true);
  const hitsRef = useRef(0);
  useEffect(() => {
    if (spawn >= SPAWNS) {
      onDone(clamp01(hitsRef.current / SPAWNS));
      return;
    }
    // Each target stays up briefly, then the next one appears elsewhere.
    const id = setTimeout(() => {
      setPos(randomPos());
      setVisible(true);
      setSpawn((s) => s + 1);
    }, Math.max(650, 1000 - spawn * 40));
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spawn]);
  return (
    <View style={{ gap: 12 }}>
      <Text style={[styles.status, { color: t.sub }]}>{hits} of {SPAWNS} · {Math.max(0, SPAWNS - spawn)} left</Text>
      <View style={[styles.arena, { backgroundColor: t.cardAlt, borderColor: t.border }]}>
        {visible && spawn < SPAWNS ? (
          <Pressable
            onPress={() => {
              hitsRef.current += 1;
              setHits(hitsRef.current);
              setVisible(false);
            }}
            accessibilityRole="button"
            accessibilityLabel="Target"
            style={[styles.target, { left: `${pos.x * 100}%`, top: `${pos.y * 100}%`, backgroundColor: t.accentSoft, borderColor: t.accent }]}
          >
            <Text style={{ fontSize: 30 }}>{spec.emoji}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function ColorGame({ onDone, t }: { spec: MiniGameSpec; onDone: Done; t: Theme }) {
  const rounds = useMemo(() => makeColorRounds(5), []);
  const [i, setI] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const r = rounds[i];
  const pick = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    const total = correct + (k === r.answer ? 1 : 0);
    setCorrect(total);
    setTimeout(() => {
      if (i + 1 >= rounds.length) onDone(total / rounds.length);
      else {
        setI(i + 1);
        setPicked(null);
      }
    }, 600);
  };
  return (
    <View style={{ gap: 14 }}>
      <Text style={[styles.status, { color: t.sub }]}>Round {i + 1} of {rounds.length} · match this color</Text>
      <View style={{ height: 80, borderRadius: 14, backgroundColor: r.target, borderWidth: 1, borderColor: t.border }} />
      <View style={styles.padGrid}>
        {r.options.map((c, k) => (
          <Pressable
            key={k}
            onPress={() => pick(k)}
            accessibilityRole="button"
            accessibilityLabel={`Swatch ${k + 1}`}
            style={[styles.pad, { backgroundColor: c, borderColor: picked !== null && k === r.answer ? t.success : picked === k ? t.danger : t.border, borderWidth: picked !== null && (k === r.answer || k === picked) ? 4 : 1 }]}
          />
        ))}
      </View>
    </View>
  );
}

const GAME_COMPONENTS = {
  timing: TimingGame,
  mash: MashGame,
  sequence: SequenceGame,
  reaction: ReactionGame,
  quiz: QuizGame,
  breath: BreathGame,
  target: TargetGame,
  color: ColorGame,
};

// ---------------------------------------------------------------- provider

type Play = (spec: MiniGameSpec) => Promise<number | null>;
const Ctx = createContext<Play>(async () => null);

export function MiniGameProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [req, setReq] = useState<{ spec: MiniGameSpec; resolve: (v: number | null) => void } | null>(null);
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [score, setScore] = useState(0);
  const play = useCallback<Play>((spec) => new Promise((resolve) => {
    setPhase('intro');
    setReq({ spec, resolve });
  }), []);
  const finish = (v: number | null) => {
    req?.resolve(v);
    setReq(null);
  };
  const Game = req ? GAME_COMPONENTS[req.spec.type] : null;
  return (
    <Ctx.Provider value={play}>
      {children}
      <Modal visible={!!req} animationType="slide" transparent onRequestClose={() => finish(null)}>
        <View style={[styles.overlay, { backgroundColor: t.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: t.card, paddingBottom: insets.bottom + 20 }]}>
            {req && Game ? (
              <>
                <Text style={[styles.title, { color: t.text }]}>{req.spec.emoji} {req.spec.title}</Text>
                {phase === 'intro' ? (
                  <View style={{ gap: 10 }}>
                    <Text style={[styles.body, { color: t.text }]}>{req.spec.instructions}</Text>
                    <Text style={[styles.hint, { color: t.sub }]}>Your score sets the boost: from ×0.3 for a poor run up to ×1.5 for a perfect one.</Text>
                    <Button title="Play" onPress={() => setPhase('play')} style={{ marginTop: 8 }} />
                    <Button title="Quick practice (50% score)" kind="secondary" onPress={() => finish(0.5)} />
                    <Pressable onPress={() => finish(null)} style={{ padding: 12, alignItems: 'center' }} accessibilityRole="button">
                      <Text style={{ color: t.sub, fontWeight: '600' }}>Cancel</Text>
                    </Pressable>
                  </View>
                ) : phase === 'play' ? (
                  <Game spec={req.spec} t={t} onDone={(s: number) => {
                    setScore(clamp01(s));
                    setPhase('done');
                  }} />
                ) : (
                  <View style={{ gap: 10, alignItems: 'center' }}>
                    <Text style={[styles.score, { color: t.accent }]}>{Math.round(score * 100)}%</Text>
                    <Text style={[styles.body, { color: t.text }]}>{perfLabel(score)} · boost ×{perfMult(score).toFixed(2)}</Text>
                    <Button title="Collect" onPress={() => finish(score)} style={{ alignSelf: 'stretch', marginTop: 8 }} />
                  </View>
                )}
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </Ctx.Provider>
  );
}

export function useMiniGame(): Play {
  return useContext(Ctx);
}

/**
 * Run an engine action behind its mini-game (if it has one). The score is
 * passed to the action and noted in the result popup.
 */
export function usePlayAction() {
  const play = useMiniGame();
  return useCallback(async (gameKey: string | undefined, fn: (g: GameState, perf?: number) => void) => {
    const g = store.g;
    const spec = gameKey ? gameFor(gameKey) : undefined;
    if (!g || !spec || gameExhausted(g, gameKey!)) {
      store.act((gg) => fn(gg));
      return;
    }
    const score = await play(spec);
    if (score === null) return;
    store.act((gg) => {
      say(gg, `🎮 ${spec.title}: ${Math.round(score * 100)}% — ${perfLabel(score)}`);
      fn(gg, score);
    });
  }, [play]);
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, width: '100%', maxWidth: 640, alignSelf: 'center', gap: 12 },
  title: { fontSize: 22, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 23 },
  hint: { fontSize: 13, lineHeight: 18 },
  score: { fontSize: 56, fontWeight: '900' },
  status: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  track: { height: 32, borderRadius: 8, overflow: 'hidden', position: 'relative' },
  zone: { position: 'absolute', top: 0, bottom: 0, opacity: 0.8 },
  marker: { position: 'absolute', top: -2, bottom: -2, width: 6, marginLeft: -3, borderRadius: 3 },
  bigBtn: { borderRadius: 16, paddingVertical: 22, alignItems: 'center', justifyContent: 'center' },
  bigBtnText: { color: '#fff', fontSize: 20, fontWeight: '900' },
  padGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  pad: { width: '46%', aspectRatio: 1.8, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  padText: { fontSize: 24, fontWeight: '800' },
  question: { fontSize: 18, fontWeight: '700', marginVertical: 4 },
  option: { borderRadius: 12, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 14 },
  arena: { height: 300, borderRadius: 16, borderWidth: 1, position: 'relative', overflow: 'hidden' },
  target: { position: 'absolute', width: 60, height: 60, marginLeft: -30, marginTop: -30, borderRadius: 30, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
