import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useGame } from './useGame.js';
import { BlackCard, Filled } from './cards.jsx';

// If the TV page was opened via localhost, phones can't use that address: use the server's LAN address.
function joinUrl(state) {
  const local = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  return local && state?.lanUrl ? state.lanUrl : location.origin;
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

export default function Tv() {
  const { state, connected, send } = useGame((s) => s({ type: 'tv' }));
  const url = joinUrl(state);
  const qr = useQr(url);

  if (!state) return <div className="tv center-all"><p className="tv-big">Kapcsolódás…</p></div>;

  const shortUrl = url.replace(/^https?:\/\//, '');
  return (
    <div className="tv">
      {!connected && <div className="banner">A kapcsolat megszakadt, újrakapcsolódás…</div>}
      {state.phase === 'lobby' ? (
        <Lobby state={state} qr={qr} url={shortUrl} send={send} />
      ) : state.phase === 'gameover' ? (
        <GameOver state={state} send={send} />
      ) : (
        <div className="tv-game">
          <section className="tv-stage">
            {state.phase === 'submitting' && <Submitting state={state} />}
            {state.phase === 'voting' && <Voting state={state} />}
            {state.phase === 'results' && <Results state={state} send={send} />}
          </section>
          <aside className="tv-side">
            <h3>{state.roundNo}. kör</h3>
            <Scores state={state} />
            <p className="tv-target">Cél: {state.target} pont</p>
            <div className="tv-join">
              {qr && <img src={qr} alt="" />}
              <span>{shortUrl}</span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function Lobby({ state, qr, url, send }) {
  const online = state.players.filter((p) => p.connected);
  const enough = online.length >= state.minPlayers;
  return (
    <div className="tv-lobby">
      <div className="tv-lobby-left">
        <h1 className="logo tv-logo">Fekete<br />Lap</h1>
        <p className="tv-mid">Olvasd be a kódot a telefonoddal, vagy nyisd meg:</p>
        <p className="tv-url">{url}</p>
        {qr && <img className="tv-qr" src={qr} alt="QR-kód a csatlakozáshoz" />}
      </div>
      <div className="tv-lobby-right">
        <h2>Játékosok ({online.length})</h2>
        <ul className="tv-names">
          {online.map((p) => <li key={p.id}>{p.name}</li>)}
          {online.length === 0 && <li className="muted">Még senki…</li>}
        </ul>
        <p className="tv-mid muted">
          {enough
            ? 'Bárki elindíthatja a játékot a telefonjáról.'
            : `Legalább ${state.minPlayers} játékos kell az induláshoz.`}
        </p>
        {enough && <button className="btn" onClick={() => send({ type: 'start' })}>Játék indítása</button>}
      </div>
    </div>
  );
}

function Submitting({ state }) {
  const online = state.players.filter((p) => p.connected);
  return (
    <div className="tv-submitting">
      <BlackCard black={state.black} size="huge" />
      <div>
        <p className="tv-mid">
          Válasszatok lapot a telefonotokon! <strong>{state.submittedCount}/{online.length}</strong>
        </p>
        <ul className="tv-status">
          {online.map((p) => (
            <li key={p.id} className={p.submitted ? 'done' : ''}>{p.submitted ? '✓' : '…'} {p.name}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Voting({ state }) {
  const online = state.players.filter((p) => p.connected);
  return (
    <div className="tv-voting">
      <p className="tv-mid">
        Szavazzatok a telefonotokon a legviccesebbre! <strong>{state.votedCount}/{online.length}</strong>
      </p>
      <Entries state={state} />
      <ul className="tv-status">
        {online.map((p) => (
          <li key={p.id} className={p.voted ? 'done' : ''}>{p.voted ? '✓' : '…'} {p.name}</li>
        ))}
      </ul>
    </div>
  );
}

function Results({ state, send }) {
  const sorted = [...state.entries].sort((a, b) => b.votes - a.votes);
  const names = state.entries.filter((e) => e.winner).map((e) => e.playerName);
  return (
    <div className="tv-voting">
      <p className="tv-mid">
        {names.length ? <>A kört nyerte: <strong>{names.join(', ')}</strong></> : 'Ebben a körben senki sem kapott szavazatot.'}
      </p>
      <Entries state={{ ...state, entries: sorted }} reveal />
      <button className="btn tv-next" onClick={() => send({ type: 'next' })}>
        {state.gameOver ? 'Végeredmény' : 'Következő kör'}
      </button>
    </div>
  );
}

function Entries({ state, reveal }) {
  return (
    <div className={`tv-entries n${Math.min(state.entries.length, 9)}`}>
      {state.entries.map((e) => (
        <div key={e.id} className={`card white answer ${reveal && e.winner ? 'winner' : ''}`}>
          <span className="badge">{e.id}</span>
          <div className="card-text"><Filled black={state.black} answers={e.cards} /></div>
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
      <p className="tv-mid">Vége a játéknak!</p>
      <h1 className="tv-champ">
        {state.champions.join(' és ')} {state.champions.length > 1 ? 'nyertek' : 'nyert'}!
      </h1>
      <Scores state={state} />
      <button className="btn" onClick={() => send({ type: 'start' })}>Új játék</button>
    </div>
  );
}
