import type { Player } from '../../engine/types';
import { PlayerHand } from './PlayerHand';

interface Props {
  player: Player;
  isCurrent: boolean;
  isHuman: boolean;
  style: React.CSSProperties;
  dealerStyle?: React.CSSProperties;
  flipReveal?: boolean;   // showdown: flip AI cards face-up
  isWinner?: boolean;
}

export function PlayerSeat({ player, isCurrent, isHuman, style, dealerStyle, flipReveal = false, isWinner = false }: Props) {
  const cls = [
    'player-seat',
    player.folded ? 'folded' : '',
    player.isEliminated ? 'eliminated' : '',
    isCurrent ? 'active' : '',
    isWinner ? 'winner' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={cls} style={style}>
      {/* Dealer button */}
      {player.isDealer && dealerStyle && (
        <div className="dealer-btn" style={dealerStyle}>D</div>
      )}

      {/* Name */}
      <span className={`player-name ${isHuman ? 'human' : ''}`}>
        {player.name}
        {isCurrent && ' ◀'}
      </span>

      {/* Chips */}
      <span className="player-chips">
        {player.chips > 0 ? `$${player.chips}` : '淘汰'}
        {player.currentBet > 0 && ` | 押$${player.currentBet}`}
      </span>

      {/* Cards */}
      {!player.isEliminated && (
        <PlayerHand
          cards={player.holeCards}
          faceDown={!isHuman}
          small={!isHuman}
          dealIndex={player.seatIndex}
          flipReveal={flipReveal && !isHuman}
        />
      )}

      {/* Status badges */}
      {player.folded && <span className="action-badge" style={{ top: 0 }}>弃牌</span>}
      {player.allIn && !player.folded && <span className="action-badge" style={{ top: 0 }}>全下</span>}
      {player.lastAction && !player.folded && !player.allIn && (
        <span className="action-badge" style={{ top: 0 }}>{player.lastAction}</span>
      )}
    </div>
  );
}

// Calculate seat positions around the oval table
export function getSeatPosition(seatIndex: number): React.CSSProperties {
  // 9 seats around the oval
  // Seat 0 (human) at bottom center
  // Seats 1-8 go clockwise from bottom-left
  const positions: { top: string; left: string }[] = [
    { top: '92%', left: '50%' },   // 0: human, bottom center
    { top: '78%', left: '12%' },   // 1: bottom left
    { top: '50%', left: '5%' },    // 2: middle left
    { top: '22%', left: '12%' },   // 3: top left
    { top: '8%', left: '28%' },    // 4: top left-center
    { top: '5%', left: '50%' },    // 5: top center
    { top: '8%', left: '72%' },    // 6: top right-center
    { top: '22%', left: '88%' },   // 7: top right
    { top: '50%', left: '95%' },   // 8: middle right
  ];

  const pos = positions[seatIndex] || positions[0];
  return {
    top: pos.top,
    left: pos.left,
  };
}

export function getDealerPosition(seatIndex: number): React.CSSProperties {
  // Position dealer button slightly offset from player
  const pos = getSeatPosition(seatIndex);
  const topPct = parseFloat(pos.top as string);
  const leftPct = parseFloat(pos.left as string);

  return {
    top: `${topPct - 8}%`,
    left: `${leftPct + 8}%`,
  };
}
