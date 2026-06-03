import type { Card } from '../../engine/types';
import { cardToString } from '../../engine/deck';

interface Props {
  cards: Card[] | null;
  faceDown?: boolean;
  small?: boolean;
  dealIndex?: number;       // seat index for staggered deal animation
  flipReveal?: boolean;     // flip from face-down to face-up at showdown
}

export function PlayerHand({ cards, faceDown = false, small = false, dealIndex = 0, flipReveal = false }: Props) {
  if (!cards) return null;

  return (
    <div className="card-row">
      {cards.map((card, i) => (
        <CardView
          key={i}
          card={card}
          faceDown={faceDown}
          small={small}
          dealDelay={dealIndex * 0.06 + i * 0.03}
          flipReveal={flipReveal}
        />
      ))}
    </div>
  );
}

interface CardViewProps {
  card: Card;
  faceDown: boolean;
  small: boolean;
  dealDelay?: number;
  flipReveal?: boolean;
}

export function CardView({ card, faceDown, small, dealDelay = 0, flipReveal = false }: CardViewProps) {
  const cls = [
    'card',
    card.suit === 'hearts' || card.suit === 'diamonds' ? 'red' : 'black',
    faceDown && !flipReveal ? 'face-down' : '',
    small ? 'card-small' : '',
    dealDelay > 0 ? 'dealing' : '',
    flipReveal ? 'flipping' : '',
  ].filter(Boolean).join(' ');

  const style: React.CSSProperties = dealDelay > 0
    ? { animationDelay: `${dealDelay}s` }
    : {};

  if (faceDown && !flipReveal) {
    return <div className={cls} style={style} />;
  }

  return <div className={cls} style={style}>{cardToString(card)}</div>;
}
