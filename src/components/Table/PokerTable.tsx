import { useState, useEffect } from 'react';
import type { GameState } from '../../engine/types';
import { PlayerSeat, getSeatPosition, getDealerPosition } from '../Player/PlayerSeat';
import { CommunityCards } from './CommunityCards';
import { PotDisplay } from './PotDisplay';

interface Props {
  gameState: GameState;
}

const PHASE_NAMES: Record<string, string> = {
  flop: '翻牌 FLOP',
  turn: '转牌 TURN',
  river: '河牌 RIVER',
};

export function PokerTable({ gameState }: Props) {
  const [phaseAnnounce, setPhaseAnnounce] = useState<string | null>(null);
  const [showdownReveal, setShowdownReveal] = useState(false);

  // Phase announcement animation
  useEffect(() => {
    if (gameState.phase === 'flop' || gameState.phase === 'turn' || gameState.phase === 'river') {
      setPhaseAnnounce(PHASE_NAMES[gameState.phase] || gameState.phase);
      const t = setTimeout(() => setPhaseAnnounce(null), 1200);
      return () => clearTimeout(t);
    }
    if (gameState.phase === 'showdown') {
      setShowdownReveal(false);
      const t = setTimeout(() => setShowdownReveal(true), 800);
      return () => clearTimeout(t);
    }
    if (gameState.phase === 'idle') {
      setShowdownReveal(false);
    }
  }, [gameState.phase, gameState.handNumber]);

  // Get winner IDs from showdown
  const winnerIds = new Set(
    gameState.winners?.map(w => w.playerId) || []
  );

  return (
    <div className="table-area">
      <div className="poker-table">
        <div className="table-felt" />

        {/* Community cards */}
        <CommunityCards cards={gameState.communityCards} phase={gameState.phase} />

        {/* Pot */}
        <PotDisplay
          pots={gameState.pots}
          playersTotalBet={gameState.players.reduce((s, p) => s + p.totalBet, 0)}
        />

        {/* Phase announcement */}
        {phaseAnnounce && (
          <div className="phase-announce">{phaseAnnounce}</div>
        )}

        {/* Player seats */}
        {gameState.players.map(player => (
          <PlayerSeat
            key={player.id}
            player={player}
            isCurrent={player.seatIndex === gameState.currentPlayerIndex}
            isHuman={player.id === 0}
            style={getSeatPosition(player.seatIndex)}
            dealerStyle={player.isDealer ? getDealerPosition(player.seatIndex) : undefined}
            flipReveal={showdownReveal && !player.folded}
            isWinner={winnerIds.has(player.id)}
          />
        ))}
      </div>
    </div>
  );
}
