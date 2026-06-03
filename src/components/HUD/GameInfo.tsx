import type { GamePhase } from '../../engine/types';

interface Props {
  phase: GamePhase;
  handNumber: number;
  smallBlind: number;
  bigBlind: number;
}

const PHASE_NAMES: Record<GamePhase, string> = {
  idle: '等待开始',
  preflop: '翻牌前',
  flop: '翻牌',
  turn: '转牌',
  river: '河牌',
  showdown: '摊牌',
};

export function GameInfo({ phase, handNumber, smallBlind, bigBlind }: Props) {
  return (
    <div className="game-info">
      <span className="game-phase">{PHASE_NAMES[phase]}</span>
      <span className="blinds-info">盲注 {smallBlind}/{bigBlind}</span>
      {handNumber > 0 && (
        <span className="blinds-info">第 {handNumber} 手</span>
      )}
    </div>
  );
}
