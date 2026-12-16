// Card rendering shared by the phone and TV views.

const BLANK = /_{3,}/g;

// Answer text as it reads inside a sentence: no trailing period.
const inline = (s) => s.replace(/[.]+$/, '');

// The black card's text with the answers filled into the blanks (or listed after it).
export function Filled({ black, answers }) {
  const parts = black.text.split(BLANK);
  if (parts.length === 1) {
    return (
      <>
        {black.text}{' '}
        {answers.map((a, i) => (
          <strong key={i} className="fill">{a}{' '}</strong>
        ))}
      </>
    );
  }
  return parts.map((part, i) => (
    <span key={i}>
      {part}
      {i < parts.length - 1 &&
        (answers[i] ? (
          // Keep the card's own capitalisation: many answers are names.
          <strong className="fill">{inline(answers[i])}</strong>
        ) : (
          <span className="blank">_____</span>
        ))}
    </span>
  ));
}

export function BlackCard({ black, answers = [], size = '' }) {
  return (
    <div className={`card black ${size}`}>
      <div className="card-text">
        <Filled black={black} answers={answers} />
      </div>
      {black.pick > 1 && <div className="pick">Válassz {black.pick} lapot</div>}
      <div className="brand">Fekete Lap</div>
    </div>
  );
}

export function WhiteCard({ text, className = '', badge, onClick, disabled, children }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`card white ${className}`} onClick={onClick} disabled={disabled}>
      {badge != null && <span className="badge">{badge}</span>}
      <div className="card-text">{text}</div>
      {children}
    </Tag>
  );
}
