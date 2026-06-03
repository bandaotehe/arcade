import type { Pot } from '../../engine/types';

interface Props {
  pots: Pot[];
  playersTotalBet: number;
}

export function PotDisplay({ pots, playersTotalBet }: Props) {
  const totalPot = pots.reduce((sum, p) => sum + p.amount, 0);
  const display = totalPot || playersTotalBet;
  if (!display) return null;

  return (
    <div className="pot-display">
      <span className="pot-label">底池</span>
      <span className="pot-amount">{display}</span>
    </div>
  );
}
