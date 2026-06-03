// ===== Card Types =====
export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
  suit: Suit;
  rank: Rank;
}

// ===== Player =====
export interface Player {
  id: number;
  name: string;
  seatIndex: number;        // 0-8, position on table
  chips: number;
  holeCards: Card[] | null;
  currentBet: number;       // total bet in current round
  totalBet: number;         // total bet in current hand
  folded: boolean;
  allIn: boolean;
  isDealer: boolean;
  isEliminated: boolean;
  hasLooked: boolean;
  lastAction: string | null; // for display: "folded", "called 20", "raised to 50"
}

export type GameMode = 'lobby' | 'holdem' | 'zhajinhua';

// ===== Game Phases =====
export type GamePhase = 'idle' | 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

// ===== Actions =====
export type ActionType = 'fold' | 'check' | 'call' | 'raise' | 'allin';

export interface GameAction {
  type: ActionType;
  amount?: number;  // raise amount or all-in amount
}

// ===== Pot =====
export interface Pot {
  amount: number;
  eligiblePlayerIds: number[]; // players who can win this pot
}

// ===== Hand Evaluation =====
export enum HandRank {
  HighCard = 0,
  OnePair = 1,
  TwoPair = 2,
  ThreeOfAKind = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  FourOfAKind = 7,
  StraightFlush = 8,
  RoyalFlush = 9,
}

export interface HandResult {
  rank: HandRank;
  cards: Card[];         // the 5 best cards
  kickers: number[];     // for comparing hands of same rank
  description: string;   // e.g. "一对A"
}

// ===== Game State =====
export interface GameState {
  phase: GamePhase;
  players: Player[];
  communityCards: Card[];
  deck: Card[];
  pots: Pot[];
  dealerIndex: number;       // seat index of dealer
  currentPlayerIndex: number; // seat index of player whose turn it is
  smallBlind: number;
  bigBlind: number;
  currentBet: number;        // the current bet to match
  minRaise: number;          // minimum raise amount
  handNumber: number;
  messages: GameMessage[];
  winners: WinnerResult[] | null;
}

export interface GameMessage {
  text: string;
  timestamp: number;
}

export interface WinnerResult {
  playerId: number;
  handResult: HandResult;
  potAmount: number;
}

// ===== LLM Config =====
export interface LLMConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  timeout: number; // ms
}
