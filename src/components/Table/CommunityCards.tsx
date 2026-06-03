import { useState, useEffect, useRef } from 'react';
import type { Card } from '../../engine/types';
import { cardToString } from '../../engine/deck';

interface Props {
  cards: Card[];
  phase: string;  // current game phase — used to trigger flip animation
}

export function CommunityCards({ cards, phase }: Props) {
  // Track which cards are revealed (flipped face-up)
  const [revealedCount, setRevealedCount] = useState(cards.length);
  const prevPhase = useRef(phase);

  useEffect(() => {
    // When phase changes to a community card phase, animate the reveal
    if (phase === 'flop' && prevPhase.current !== 'flop') {
      setRevealedCount(0);
      // Flip flop cards one by one
      const t1 = setTimeout(() => setRevealedCount(1), 400);
      const t2 = setTimeout(() => setRevealedCount(2), 700);
      const t3 = setTimeout(() => setRevealedCount(3), 1000);
      return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    } else if (phase === 'turn' && prevPhase.current !== 'turn') {
      setRevealedCount(Math.min(3, cards.length - 1));
      const t = setTimeout(() => setRevealedCount(4), 400);
      return () => clearTimeout(t);
    } else if (phase === 'river' && prevPhase.current !== 'river') {
      setRevealedCount(Math.min(4, cards.length - 1));
      const t = setTimeout(() => setRevealedCount(5), 400);
      return () => clearTimeout(t);
    } else if (phase === 'showdown') {
      setRevealedCount(cards.length);
    } else if (phase === 'idle' || phase === 'preflop') {
      setRevealedCount(0);
    }
    prevPhase.current = phase;
  }, [phase, cards.length]);

  return (
    <div className="community-cards">
      {[0, 1, 2, 3, 4].map(i => {
        const card = cards[i];
        if (!card) {
          return <div key={i} className="card-placeholder" />;
        }
        const revealed = i < revealedCount;
        const cls = [
          'card',
          card.suit === 'hearts' || card.suit === 'diamonds' ? 'red' : 'black',
          !revealed ? 'face-down' : '',
          revealed && i === revealedCount - 1 && phase !== 'idle' && phase !== 'preflop' ? 'flipping' : '',
        ].filter(Boolean).join(' ');

        return (
          <div key={i} className={cls}>
            {revealed ? cardToString(card) : ''}
          </div>
        );
      })}
    </div>
  );
}
