import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useGame } from './useGame.js';
import { AnswerText, BlackCard, isQuestion } from './cards.jsx';
import { MODE_LIST, modeInfo, useModeTheme } from './modes.js';

// If the TV page was opened via localhost, phones can't use that address: use the server's LAN address.
function siteUrl(state) {
  const local = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  return local && state?.lanUrl ? state.lanUrl : location.origin;
}

// The TV keeps its room across reloads, as long as the server still has it.
const ROOM_KEY = 'fl.tvroom';
function savedRoom() {
  try {
    return localStorage.getItem(ROOM_KEY);
  } catch {
    return null;
  }
}
function saveRoom(code) {
  try {
    localStorage.setItem(ROOM_KEY, code);
  } catch {}
}

function useQr(url) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 600, color: { dark: '#000000', light: '#ffffff' } })
      .then(setSrc)
      .catch(() => setSrc(null));
  }, [url]);
  return src;
}

// TV remotes send arrow keys: move focus between [data-nav] elements in page order.
function useArrowNav() {
  useEffect(() => {
    const onKey = (e) => {
      const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!dir) return;
      const items = [...document.querySelectorAll('[data-nav]:not([disabled])')];
      if (!items.length) return;
      const i = items.indexOf(document.activeElement);
      items[(i + dir + items.length) % items.length].focus();
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export default function Tv() {
  const { state, connected, send } = useGame((s) => s({ type: 'tv', room: savedRoom() }));
  const room = state?.room ?? '';
  useEffect(() => {
    if (room) saveRoom(room);
  }, [room]);
  const url = siteUrl(state);
  // The QR code carries the room code, so scanning it joins this room straight away.
  const qr = useQr(`${url}/?r=${room}`);
  useModeTheme(state?.mode);
  useArrowNav();

  if (!state) return <div className="tv center-all"><p className="tv-big">Kapcsolódás…</p></div>;

  const shortUrl = url.replace(/^https?:\/\//, '');
  const brand = modeInfo(state.mode).brand;
  const players = state.kind === 'players';
  return (
    <div className="tv">
      {!connected && <div className="banner">A kapcsolat megszakadt, újrakapcsolódás…</div>}
      {state.phase === 'lobby' ? (
        <Home state={state} qr={qr} url={shortUrl} room={room} send={send} />
      ) : state.phase === 'gameover' ? (
        <GameOver state={state} send={send} />
      ) : (
        <div className="tv-game">
          <section className="tv-stage" key={`${state.roundNo}-${state.phase}`}>
            {state.phase === 'submitting' && <Submitting state={state} brand={brand} />}
            {state.phase === 'voting' && (players ? <VotingPlayers state={state} brand={brand} /> : <Voting state={state} brand={brand} />)}
            {state.phase === 'results' &&
              (players ? <ResultsPlayers state={state} send={send} brand={brand} /> : <Results state={state} send={send} brand={brand} />)}
          </section>
          <aside className="tv-side">
            <p className="tv-mode-name">{modeInfo(state.mode).title}</p>
            <h3>{state.roundNo}. kör</h3>
            <Scores state={state} />
            <p className="tv-target">Cél: {state.target} pont</p>
            <MenuButton send={send} />
            <div className="tv-join">
              {qr && <img src={qr} alt="" />}
              <span>{shortUrl}</span>
              <span className="tv-room-small">Kód: <strong>{room}</strong></span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

// ---------- home / lobby ----------

function Home({ state, qr, url, room, send }) {
  const online = state.players.filter((p) => p.connected);
  const enough = online.length >= state.minPlayers;
  return (
    <div className="home">
      <FloatingCards />
      <header className="home-head">
        <h1 className="home-logo">Fekete <span>Lap</span></h1>
        <p>Válassz játékot</p>
      </header>
      <div className="home-body">
        <div className="mode-grid">
          {MODE_LIST.map((m, i) => (
            <button
              key={m.id}
              data-nav
              data-tile={m.id}
              className={`mode-tile ${state.mode === m.id ? 'active' : ''}`}
              style={{ animationDelay: `${i * 90}ms` }}
              onClick={() => send({ type: 'mode', mode: m.id })}
            >
              <div className="tile-cards" aria-hidden="true">
                <span className="mini white">{m.id === 'likely' ? 'Te.' : '…'}</span>
                <span className="mini black">{m.id === 'likely' ? 'Ki?' : '_____?'}</span>
              </div>
              <div className="tile-text">
                <span className="tile-tag">{m.tag}</span>
                <h2>{m.title}</h2>
                <p className="tile-sub">{m.subtitle}</p>
                <p className="tile-desc">{m.desc}</p>
              </div>
              {state.mode === m.id && <span className="tile-check" aria-label="kiválasztva">✓</span>}
            </button>
          ))}
        </div>
        <aside className="join-panel">
          {qr && <img className="tv-qr" src={qr} alt="QR-kód a csatlakozáshoz" />}
          <p className="join-hint">Olvasd be, vagy nyisd meg:</p>
          <p className="tv-url">{url}</p>
          <p className="join-hint">Szoba kód:</p>
          <p className="tv-room">{room}</p>
          <h3>Játékosok ({online.length})</h3>
          <ul className="tv-names">
            {online.map((p) => <li key={p.id}>{p.name}</li>)}
            {online.length === 0 && <li className="empty">Még senki…</li>}
          </ul>
          <button className="btn start-btn" data-nav disabled={!enough} onClick={() => send({ type: 'start' })}>
            {enough ? `${modeInfo(state.mode).title} indítása` : `Legalább ${state.minPlayers} játékos kell`}
          </button>
        </aside>
      </div>
    </div>
  );
}

function FloatingCards() {
  return (
    <div className="floaters" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={`floater f${i}`} />)}
    </div>
  );
}

function MenuButton({ send }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <button
      className={`menu-btn ${sure ? 'sure' : ''}`}
      data-nav
      onClick={() => (sure ? send({ type: 'menu' }) : setSure(true))}
    >
      {sure ? 'Biztos? A játék véget ér.' : '← Főmenü'}
    </button>
  );
}

// ---------- card games ----------

function Submitting({ state, brand }) {
  const online = state.players.filter((p) => p.connected);
  return (
    <div className="tv-submitting">
      <div className="deal-in"><BlackCard black={state.black} size="huge" brand={brand} /></div>
      <div>
        <p className="tv-mid">
          Válasszatok lapot a telefonotokon! <strong>{state.submittedCount}/{online.length}</strong>
        </p>
        <Status players={online} flag="submitted" />
      </div>
    </div>
  );
}

function Voting({ state, brand }) {
  const online = state.players.filter((p) => p.connected);
  return (
    <div className="tv-voting">
      <p className="tv-mid">
        Szavazzatok a telefonotokon a legviccesebbre! <strong>{state.votedCount}/{online.length}</strong>
      </p>
      {isQuestion(state.black) && <BlackCard black={state.black} size="wide compact" brand={brand} />}
      <Entries state={state} />
      <Status players={online} flag="voted" />
    </div>
  );
}

function Results({ state, send, brand }) {
  const sorted = [...state.entries].sort((a, b) => b.votes - a.votes);
  const names = state.entries.filter((e) => e.winner).map((e) => e.playerName);
  return (
    <div className="tv-voting">
      <p className="tv-mid">
        {names.length ? <>A kört nyerte: <strong>{names.join(', ')}</strong></> : 'Ebben a körben senki sem kapott szavazatot.'}
      </p>
      {isQuestion(state.black) && <BlackCard black={state.black} size="wide compact" brand={brand} />}
      <Entries state={{ ...state, entries: sorted }} reveal />
      <NextButton state={state} send={send} />
    </div>
  );
}

function Entries({ state, reveal }) {
  return (
    <div className={`tv-entries n${Math.min(state.entries.length, 9)}`}>
      {state.entries.map((e, i) => (
        <div
          key={e.id}
          className={`card white answer deal-in ${reveal && e.winner ? 'winner' : ''}`}
          style={{ animationDelay: `${i * 80}ms` }}
        >
          <span className="badge">{e.id}</span>
          <div className="card-text"><AnswerText black={state.black} answers={e.cards} /></div>
          {reveal && (
            <div className="tag">
              {e.playerName} · <strong>{e.votes}</strong> szavazat
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------- "most likely" ----------

function VotingPlayers({ state, brand }) {
  const online = state.players.filter((p) => p.connected);
  return (
    <div className="tv-voting">
      <div className="deal-in"><BlackCard black={state.black} size="wide" brand={brand} /></div>
      <p className="tv-mid">
        Szavazzatok a telefonotokon! <strong>{state.votedCount}/{online.length}</strong>
      </p>
      <Status players={online} flag="voted" />
    </div>
  );
}

function ResultsPlayers({ state, send, brand }) {
  const sorted = [...state.entries].sort((a, b) => b.votes - a.votes || a.cards[0].localeCompare(b.cards[0], 'hu'));
  const max = Math.max(1, ...sorted.map((e) => e.votes));
  const voted = sorted.filter((e) => e.votes > 0);
  const none = sorted.filter((e) => e.votes === 0).map((e) => e.cards[0]);
  return (
    <div className="tv-voting">
      <BlackCard black={state.black} size="wide compact" brand={brand} />
      <ol className="likely-results">
        {voted.map((e, i) => (
          <li key={e.id} className={`deal-in ${e.winner ? 'winner' : ''}`} style={{ animationDelay: `${i * 90}ms` }}>
            <div className="lr-head">
              <span className="lr-name">{e.cards[0]}</span>
              <span className="lr-votes">{e.votes}</span>
            </div>
            <div className="lr-bar"><span style={{ width: `${(e.votes / max) * 100}%` }} /></div>
            {e.voters?.length > 0 && <p className="lr-voters">Rá szavazott: {e.voters.join(', ')}</p>}
          </li>
        ))}
      </ol>
      {none.length > 0 && <p className="lr-none">Senki sem szavazott rájuk: {none.join(', ')}</p>}
      <p className="tv-mid">
        {state.scorers.length ? <>Eltalálta a többséget, +1 pont: <strong>{state.scorers.join(', ')}</strong></> : 'Ebben a körben senki sem kapott pontot.'}
      </p>
      <NextButton state={state} send={send} />
    </div>
  );
}

// ---------- shared ----------

function Status({ players, flag }) {
  return (
    <ul className="tv-status">
      {players.map((p) => (
        <li key={p.id} className={p[flag] ? 'done' : ''}>{p[flag] ? '✓' : '…'} {p.name}</li>
      ))}
    </ul>
  );
}

function NextButton({ state, send }) {
  return (
    <button className="btn tv-next" data-nav onClick={() => send({ type: 'next' })}>
      {state.gameOver ? 'Végeredmény' : 'Következő kör'}
    </button>
  );
}

function Scores({ state }) {
  return (
    <ol className="scores tv-scores">
      {state.players.map((p) => (
        <li key={p.id} className={p.connected ? '' : 'offline'}>
          <span>{p.name}</span>
          <span>{p.score}</span>
        </li>
      ))}
    </ol>
  );
}

function GameOver({ state, send }) {
  return (
    <div className="tv-over">
      <FloatingCards />
      <p className="tv-mid">Vége a játéknak! · {modeInfo(state.mode).title}</p>
      <h1 className="tv-champ">
        {state.champions.join(' és ')} {state.champions.length > 1 ? 'nyertek' : 'nyert'}!
      </h1>
      <Scores state={state} />
      <div className="row">
        <button className="btn" data-nav onClick={() => send({ type: 'start' })}>Új játék</button>
        <button className="btn ghost" data-nav onClick={() => send({ type: 'menu' })}>Főmenü</button>
      </div>
    </div>
  );
}
