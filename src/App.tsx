import { useEffect, useRef, useState } from 'react';
import { SnakesAndLadders3D, type DiceThrowState } from './game/components/SnakesAndLadders3D';
import { BOARD_SIZE } from './game/data/board';
import { QUESTIONS, type Question } from './game/questions';
import { rollDie, shuffle, walk } from './game/rules';
import type { Player } from './game/types';
import { sound } from './game/utils/sound';
import { useRelease } from './useRelease';

const START: Player[] = [
  { id: 'you', name: 'Anda', avatar: '', color: '#e11d48', position: 1, finished: false, isCurrentUser: true },
  { id: 'sari', name: 'Sari Komputer', avatar: '', color: '#2563eb', position: 1, finished: false, isBot: true },
  { id: 'bima', name: 'Bima Komputer', avatar: '', color: '#d97706', position: 1, finished: false, isBot: true },
];
const BOT_KNOWS = 0.6;   // how often a computer player answers right
const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

interface Asked { question: Question; options: string[] }
const deal = (): Asked[] => shuffle(QUESTIONS).map((question) => ({ question, options: shuffle(question.options) }));

export function App() {
  const [players, setPlayers] = useState(START);
  const [deck, setDeck] = useState(deal);
  const [turn, setTurn] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [status, setStatus] = useState('');
  const [dice, setDice] = useState<DiceThrowState | null>(null);
  const [winner, setWinner] = useState<Player | null>(null);
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);

  const { question, options } = deck[turn % deck.length];
  const right = chosen === question.options[0];

  const choose = (option: string) => {
    if (chosen) return;
    setChosen(option);
    if (option === question.options[0]) sound.correct(); else sound.wrong();
  };

  /** Everyone who knew the answer throws one die, one after the other; the first at the finish wins */
  const play = async () => {
    setMoving(true);
    const now = players.map((p) => ({ ...p }));
    for (const p of now) {
      if (!(p.isBot ? Math.random() < BOT_KNOWS : right)) continue;
      const value = rollDie();
      setStatus(`${p.name} melempar dadu`);
      sound.dice();
      setDice({ value, rolling: true, rollIndex: 1, totalRolls: 1, label: p.name });
      await sleep(900);
      setDice({ value, rolling: false, rollIndex: 1, totalRolls: 1, label: p.name });
      await sleep(900);
      if (!open.current) return;
      setDice(null);
      const { steps, jump, end } = walk(p.position, value);
      for (const tile of steps) {
        p.position = tile;
        sound.step();
        setPlayers(now.map((x) => ({ ...x })));
        await sleep(300);
      }
      if (jump) {
        setStatus(jump === 'ladder' ? `${p.name} naik tangga ke petak ${end}` : `${p.name} digigit ular, turun ke petak ${end}`);
        if (jump === 'ladder') sound.ladder(); else sound.snake();
        await sleep(400);
        p.position = end;
        setPlayers(now.map((x) => ({ ...x })));
        await sleep(700);
      }
      if (!open.current) return;
      if (p.position >= BOARD_SIZE) {
        p.finished = true;
        setPlayers(now.map((x) => ({ ...x })));
        sound.win();
        setStatus('');
        setWinner(p);
        setMoving(false);
        return;
      }
    }
    setStatus('');
    setChosen(null);
    setTurn((t) => t + 1);
    setMoving(false);
  };

  const again = () => { setPlayers(START); setDeck(deal()); setTurn(0); setChosen(null); setWinner(null); };

  return (
    <div className="page">
      <main className="board"><SnakesAndLadders3D players={players} personalDice={dice} height="100%" /></main>
      <aside className="side">
        <h1>Ular Tangga</h1>
        <ReleaseCard />
        <section className="card" aria-live="polite">
          {winner ? (
            <>
              <h2>{winner.isCurrentUser ? 'Selamat, Anda menang!' : `${winner.name} menang`}</h2>
              <button type="button" className="primary" onClick={again}>Main lagi</button>
            </>
          ) : moving ? <p className="status">{status || 'Bersiap...'}</p> : (
            <>
              <h2>{question.text}</h2>
              <div className="options">
                {options.map((o) => (
                  <button key={o} type="button" disabled={chosen !== null} onClick={() => choose(o)}
                    className={chosen === null ? '' : o === question.options[0] ? 'right' : o === chosen ? 'wrong' : ''}>{o}</button>
                ))}
              </div>
              {chosen && (
                <>
                  <p><b>{right ? 'Benar!' : 'Belum tepat.'}</b> {question.why}</p>
                  <button type="button" className="primary" onClick={() => void play()}>{right ? 'Lempar dadu' : 'Lanjut'}</button>
                </>
              )}
            </>
          )}
        </section>
        <section className="card">
          <h3>Posisi</h3>
          <ol className="players">
            {[...players].sort((a, b) => b.position - a.position).map((p) => (
              <li key={p.id}><i style={{ background: p.color }} />{p.name}<span>petak {p.position}</span></li>
            ))}
          </ol>
        </section>
      </aside>
    </div>
  );
}

/** Which container answers; one dot per answer */
function ReleaseCard() {
  const { release, answers } = useRelease();
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    const end = Date.now() + 10 * 60_000;
    const worker = async () => { while (Date.now() < end) await fetch('/api/load', { cache: 'no-store' }).catch(() => sleep(1000)); };
    await Promise.all([worker(), worker(), worker()]);
    setBusy(false);
  };
  return (
    <section className="card release" style={{ borderColor: release?.color }}>
      <h3>Dijawab oleh versi <b style={{ background: release?.color }}>{release?.version ?? '...'}</b></h3>
      <div className="dots" aria-hidden="true">
        {answers.map((a, i) => <i key={i} title={a} className={a === 'error' ? 'bad' : a === release?.version ? 'same' : 'other'} style={a === release?.version ? { background: release.color } : undefined} />)}
      </div>
      <dl>
        <dt>Task</dt><dd>{release?.task ?? '-'}</dd>
        <dt>Zona</dt><dd>{release?.zone ?? '-'}</dd>
        <dt>Commit</dt><dd>{release?.commit ?? '-'}</dd>
      </dl>
      <button type="button" onClick={() => void load()} disabled={busy}>{busy ? 'Memberi beban...' : 'Beri beban 10 menit'}</button>
    </section>
  );
}
