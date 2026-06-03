import { useState } from 'react';
import type { ZjhGameState, ZjhGameAction } from '../../engine/zjh-types';
import { getZjhAvailableActions, getZjhCallAmount } from '../../engine/zjh-game';
import { RaiseSlider } from '../Controls/RaiseSlider';

interface Props {
  gameState: ZjhGameState;
  onAction: (action: ZjhGameAction) => void;
  onLook: () => void;
  isProcessing: boolean;
}

export function ZjhActionPanel({ gameState, onAction, onLook, isProcessing }: Props) {
  const player = gameState.players[0];
  const availableActions = getZjhAvailableActions(gameState, 0);
  const callCost = getZjhCallAmount(gameState, 0);
  const multiplier = player.hasLooked ? 2 : 1;

  const raiseAction = availableActions.find(a => a.type === 'raise');
  const minRaiseTotal = raiseAction?.amount || gameState.currentBet + gameState.minRaise;
  const maxRaise = Math.floor((player.chips + player.currentBet) / multiplier);
  const [raiseAmount, setRaiseAmount] = useState(Math.min(minRaiseTotal, maxRaise));

  const hasAction = (type: string) => availableActions.some(a => a.type === type);
  const hasCompare = availableActions.some(a => a.type === 'compare');

  if (isProcessing) return null;

  return (
    <div className="action-buttons">
      {hasAction('look') && (
        <button className="btn btn-call" onClick={onLook}>
          看牌
        </button>
      )}
      {hasAction('fold') && (
        <button className="btn btn-fold" onClick={() => onAction({ type: 'fold' })}>
          弃牌
        </button>
      )}
      {hasAction('call') && (
        <button className="btn btn-check" onClick={() => onAction({ type: 'call' })}>
          跟注 {callCost > 0 ? callCost : ''}{' '}
          <span style={{ fontSize: 10 }}>
            ({player.hasLooked ? '2倍' : '1倍'})
          </span>
        </button>
      )}
      {hasAction('raise') && (
        <>
          <RaiseSlider
            min={minRaiseTotal}
            max={Math.max(minRaiseTotal, maxRaise)}
            value={Math.min(raiseAmount, Math.max(minRaiseTotal, maxRaise))}
            onChange={setRaiseAmount}
          />
          <button
            className="btn btn-raise"
            onClick={() => onAction({ type: 'raise', amount: raiseAmount })}
          >
            加注到 {raiseAmount}（付{raiseAmount * multiplier}）
          </button>
        </>
      )}
      {hasCompare && (
        <button
          className="btn btn-compare"
          onClick={() => onAction({ type: 'compare' })}
        >
          比牌
        </button>
      )}
    </div>
  );
}
