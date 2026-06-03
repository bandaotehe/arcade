import type { ZjhGameState } from '../../engine/zjh-types';
import type { Player } from '../../engine/types';
import { PlayerSeat, getSeatPosition, getDealerPosition } from '../Player/PlayerSeat';

interface Props {
  gameState: ZjhGameState;
  compareMode: boolean;
  onCompareTarget: (targetIndex: number) => void;
}

export function ZjhTable({ gameState, compareMode, onCompareTarget }: Props) {
  const hideCards = gameState.phase === 'idle';

  return (
    <div className="poker-table">
      <div className="table-felt">
        {/* Phase announcement */}
        {gameState.phase !== 'idle' && (
          <div className="phase-announce zjh">
            {gameState.phase === 'showdown' ? '摊牌' : gameState.phase === 'betting' ? '下注中' : ''}
          </div>
        )}

        {/* Pot display in center */}
        {!hideCards && (
          <div
            style={{
              position: 'absolute',
              top: '42%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              color: '#ffd700',
              fontSize: 16,
              fontWeight: 'bold',
              textShadow: '0 0 10px rgba(255,215,0,0.5)',
              zIndex: 10,
            }}
          >
            底池: {gameState.pot}
          </div>
        )}

        {/* Player seats */}
        {gameState.players.map(player => {
          const seatPos = getSeatPosition(player.seatIndex);
          const dealerPos = getDealerPosition(player.seatIndex);
          const isCurrent = gameState.currentPlayerIndex === player.seatIndex;
          const isHuman = player.id === 0;
          const isShowdown = gameState.phase === 'showdown';
          const isWinner = gameState.winners?.some(w => w.playerId === player.id) ?? false;

          const isCompareTarget = compareMode && !player.folded && !player.isEliminated && !isHuman;

          const seatCls = [
            'player-seat',
            player.folded ? 'folded' : '',
            player.isEliminated ? 'eliminated' : '',
            isCurrent ? 'active' : '',
            isWinner ? 'winner' : '',
            isCompareTarget ? 'compare-target' : '',
          ].filter(Boolean).join(' ');

          return (
            <div
              key={player.id}
              className={seatCls}
              style={seatPos}
              onClick={() => {
                if (isCompareTarget) onCompareTarget(player.seatIndex);
              }}
            >
              {player.isDealer && (
                <div className="dealer-btn" style={dealerPos}>D</div>
              )}

              <span className={`player-name ${isHuman ? 'human' : ''}`}>
                {player.name}
                {isCurrent && ' ◀'}
                {player.hasLooked && !hideCards && (
                  <span className="status-looked">看</span>
                )}
                {!player.hasLooked && !player.folded && !hideCards && (
                  <span className="status-blind">闷</span>
                )}
              </span>

              <span className="player-chips">
                {player.chips > 0 ? `$${player.chips}` : '淘汰'}
                {player.currentBet > 0 && ` | 押$${player.currentBet}`}
              </span>

              {!player.isEliminated && !hideCards && (
                <PlayerHandWrapper
                  player={player}
                  isHuman={isHuman}
                  isShowdown={isShowdown}
                />
              )}

              {player.folded && <span className="action-badge" style={{ top: 0 }}>弃牌</span>}
              {player.lastAction && !player.folded && (
                <span className="action-badge" style={{ top: 0 }}>{player.lastAction}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PlayerHandWrapper({ player, isHuman, isShowdown }: { player: Player; isHuman: boolean; isShowdown: boolean }) {
  // For human, always show cards. For AI, show only at showdown or if looked.
  const showCards = isHuman || (player.hasLooked && isShowdown);
  const faceDown = !showCards;

  if (!player.holeCards) return null;

  return (
    <div className="card-row">
      {player.holeCards.map((card, i) => {
        const suit = card.suit;
        const rank = card.rank;
        const isRed = suit === 'hearts' || suit === 'diamonds';
        const suitChars: Record<string, string> = {
          hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠',
        };

        const cls = [
          'card',
          isRed ? 'red' : 'black',
          faceDown ? 'face-down' : '',
          !isHuman ? 'card-small' : '',
        ].filter(Boolean).join(' ');

        if (faceDown) {
          return <div key={i} className={cls} />;
        }

        return (
          <div key={i} className={cls}>
            {rank}{suitChars[suit]}
          </div>
        );
      })}
    </div>
  );
}
