import type { Card, Player, GameMessage } from './types';

export type ZjhGamePhase = 'idle' | 'betting' | 'showdown';

export enum ZjhHandRank {
  HighCard = 1,
  Pair = 2,
  Straight = 3,
  Flush = 4,
  StraightFlush = 5,
  BaoZi = 6,
}

export type ZjhActionType = 'fold' | 'call' | 'raise' | 'look' | 'compare';

export interface ZjhGameAction {
  type: ZjhActionType;
  amount?: number;
  targetPlayerIndex?: number;
}

export interface ZjhHandResult {
  rank: ZjhHandRank;
  cards: Card[];
  kickers: number[];
  description: string;
}

export interface ZjhWinnerResult {
  playerId: number;
  handResult: ZjhHandResult;
  potAmount: number;
}

export interface ZjhGameState {
  phase: ZjhGamePhase;
  players: Player[];
  deck: Card[];
  pot: number;
  currentPlayerIndex: number;
  currentBet: number;
  minRaise: number;
  baseBet: number;
  handNumber: number;
  turnVersion: number;
  messages: GameMessage[];
  winners: ZjhWinnerResult[] | null;
}
