import type { ZjhGamePhase } from '../../engine/zjh-types';

const PHASE_NAMES: Record<ZjhGamePhase, string> = {
  idle: '等待开始',
  betting: '下注中',
  showdown: '摊牌',
};

interface Props {
  phase: ZjhGamePhase;
  handNumber: number;
  pot: number;
  currentBet: number;
}

export function ZjhGameInfo({ phase, handNumber, pot, currentBet }: Props) {
  return (
    <span className="game-info" style={{ color: '#ffd700', fontSize: 13, margin: '0 12px' }}>
      阶段: {PHASE_NAMES[phase] || phase}
      {' | '}手牌 #{handNumber}
      {' | '}底池: {pot}
      {' | '}当前注: {currentBet}
    </span>
  );
}
