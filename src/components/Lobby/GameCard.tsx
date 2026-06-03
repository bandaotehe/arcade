interface Props {
  title: string;
  suits?: string[];
  locked?: boolean;
  onClick?: () => void;
}

export function GameCard({ title, suits, locked = false, onClick }: Props) {
  const cls = ['game-card', locked ? 'locked' : ''].filter(Boolean).join(' ');

  return (
    <div className={cls} onClick={locked ? undefined : onClick}>
      {suits && (
        <div className="game-card-suits">
          {suits.map((s, i) => (
            <span key={i} className={s === '♥' || s === '♦' ? 'red' : 'black'}>
              {s}
            </span>
          ))}
        </div>
      )}
      <div className="game-card-title">{title}</div>
      <div className="game-card-btn">
        {locked ? '??? 敬请期待' : '进 入 游 戏'}
      </div>
    </div>
  );
}
