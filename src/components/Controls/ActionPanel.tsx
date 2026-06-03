import { useState } from 'react';
import type { GameAction } from '../../engine/types';
import { getAvailableActions } from '../../engine/game';
import type { GameState } from '../../engine/types';
import { RaiseSlider } from './RaiseSlider';

interface Props {
  gameState: GameState;
  onAction: (action: GameAction) => void;
  isProcessing: boolean;
}

export function ActionPanel({ gameState, onAction, isProcessing }: Props) {
  const player = gameState.players[0]; // human is always seat 0
  const availableActions = getAvailableActions(gameState, 0);
  const toCall = gameState.currentBet - player.currentBet;

  const raiseAction = availableActions.find(a => a.type === 'raise');
  const minRaise = raiseAction?.amount || gameState.currentBet + gameState.minRaise;
  const [raiseAmount, setRaiseAmount] = useState(Math.min(minRaise, player.chips));

  const hasAction = (type: string) => availableActions.some(a => a.type === type);

  if (isProcessing) {
    return (
      <div className="waiting-indicator">
        AI思考中<span className="dots">...</span>
      </div>
    );
  }

  return (
    <div className="action-buttons">
      {hasAction('fold') && (
        <button className="btn btn-fold" onClick={() => onAction({ type: 'fold' })}>
          弃牌
        </button>
      )}
      {hasAction('check') && (
        <button className="btn btn-check" onClick={() => onAction({ type: 'check' })}>
          过牌
        </button>
      )}
      {hasAction('call') && (
        <button className="btn btn-call" onClick={() => onAction({ type: 'call' })}>
          跟注 {toCall > 0 ? toCall : ''}
        </button>
      )}
      {hasAction('raise') && (
        <>
          <RaiseSlider
            min={minRaise}
            max={player.chips + player.currentBet}
            value={Math.min(raiseAmount, player.chips + player.currentBet)}
            onChange={setRaiseAmount}
          />
          <button
            className="btn btn-raise"
            onClick={() => onAction({ type: 'raise', amount: raiseAmount })}
          >
            加注到 {raiseAmount}
          </button>
        </>
      )}
      {hasAction('allin') && !hasAction('raise') && player.chips > 0 && (
        <button
          className="btn btn-raise"
          onClick={() => onAction({ type: 'allin', amount: player.chips + player.currentBet })}
        >
          全下 {player.chips + player.currentBet}
        </button>
      )}
    </div>
  );
}
