import type { Card, GameAction, GameState, Player, Pot, WinnerResult } from './types';
import type { GamePhase } from './types';
import type { GameMessage } from './types';
import { createDeck, shuffle, dealCards } from './deck';
import { evaluateBestHand, compareHands } from './evaluator';
import { HandRank } from './types';
import { rankToValue } from './deck';
import { play } from '../audio/soundManager';

const AI_CHIP_MIN = 1500;
const AI_CHIP_MAX = 3000;
const DEFAULT_SB = 10;
const DEFAULT_BB = 20;

function randomAIChips(): number {
  return AI_CHIP_MIN + Math.floor(Math.random() * (AI_CHIP_MAX - AI_CHIP_MIN + 1));
}

const AI_NAME_POOL = [
  'Lucky', 'Ace', 'BluffKing', 'RiverRat',
  'CardShark', 'ChipLeader', 'SlowRoll', 'PocketRocket',
  'DiamondDog', 'SpadeAce', 'HeartQueen', 'ClubKing',
  'AllInAl', 'BettyBluff', 'CoolHand', 'Maverick',
];

let aiNameCounter = 0;

function pickAIName(used: string[]): string {
  const available = AI_NAME_POOL.filter(n => !used.includes(n));
  if (available.length > 0) return available[Math.floor(Math.random() * available.length)];
  return `Player_${++aiNameCounter}`;
}

export function createGame(humanGold?: number): GameState {
  const hg = humanGold ?? 1500;
  const usedNames: string[] = ['你'];
  const aiPlayers: Player[] = [];
  for (let i = 0; i < 8; i++) {
    const name = pickAIName(usedNames);
    usedNames.push(name);
    aiPlayers.push(createPlayer(i + 1, name, i + 1));
  }

  const players: Player[] = [
    createPlayer(0, '你', 0, hg),
    ...aiPlayers,
  ];

  return {
    phase: 'idle',
    players,
    communityCards: [],
    deck: [],
    pots: [],
    dealerIndex: 8, // start with last seat as dealer
    currentPlayerIndex: -1,
    smallBlind: DEFAULT_SB,
    bigBlind: DEFAULT_BB,
    currentBet: 0,
    minRaise: DEFAULT_BB,
    handNumber: 0,
    messages: [],
    winners: null,
  };
}

function createPlayer(id: number, name: string, seatIndex: number, chipsOverride?: number): Player {
  const chips = id === 0 ? (chipsOverride ?? 1500) : randomAIChips();
  return {
    id,
    name,
    seatIndex,
    chips,
    holeCards: null,
    currentBet: 0,
    totalBet: 0,
    folded: false,
    allIn: false,
    isDealer: false,
    isEliminated: false,
    hasLooked: false,
    lastAction: null,
  };
}

// ===== New Hand =====
export function startNewHand(state: GameState): GameState {
  let s: GameState = { ...state, communityCards: [], pots: [], currentBet: 0, minRaise: state.bigBlind, winners: null };
  s.messages = [];
  s.handNumber = state.handNumber + 1;

  // Reset players for new hand
  s.players = s.players.map(p => ({
    ...p,
    holeCards: null,
    currentBet: 0,
    totalBet: 0,
    folded: false,
    allIn: false,
    isDealer: false,
    lastAction: null,
  }));

  // Move dealer button
  s.dealerIndex = nextActivePlayer(s.players, s.dealerIndex);
  s.players = s.players.map(p => ({ ...p }));
  s.players[s.dealerIndex] = { ...s.players[s.dealerIndex], isDealer: true };

  // Shuffle and deal
  const freshDeck = shuffle(createDeck());
  let deck = freshDeck;

  // Deal 2 cards to each active player
  for (const p of activePlayers(s.players)) {
    const { cards, remaining } = dealCards(deck, 2);
    const idx = s.players.findIndex(pl => pl.id === p.id);
    s.players[idx] = { ...s.players[idx], holeCards: [cards[0], cards[1]] };
    deck = remaining;
  }
  s.deck = deck;

  // Post blinds
  const sbIndex = nextActivePlayer(s.players, s.dealerIndex);
  const bbIndex = nextActivePlayer(s.players, sbIndex);

  s = postBlind(s, sbIndex, state.smallBlind);
  s = postBlind(s, bbIndex, state.bigBlind);
  s.currentBet = state.bigBlind;
  s.minRaise = state.bigBlind;

  // First to act preflop: player after BB
  s.currentPlayerIndex = nextActivePlayer(s.players, bbIndex);
  s.phase = 'preflop';

  s.messages.push({ text: `--- 第 ${s.handNumber} 手牌 ---`, timestamp: Date.now() });
  s.messages.push({ text: `庄位: ${s.players[s.dealerIndex].name}`, timestamp: Date.now() });
  s.messages.push({ text: `小盲 ${s.smallBlind} / 大盲 ${s.bigBlind}`, timestamp: Date.now() });

  return s;
}

function postBlind(state: GameState, playerIndex: number, amount: number): GameState {
  const p = state.players[playerIndex];
  const actual = Math.min(amount, p.chips);
  const newPlayers = state.players.map((pl, i) => {
    if (i !== playerIndex) return pl;
    return {
      ...pl,
      chips: pl.chips - actual,
      currentBet: actual,
      totalBet: actual,
      allIn: actual === pl.chips && actual > 0,
    };
  });
  return { ...state, players: newPlayers };
}

// ===== Available Actions =====
export function getAvailableActions(state: GameState, playerIndex: number): GameAction[] {
  const player = state.players[playerIndex];
  const toCall = state.currentBet - player.currentBet;

  const actions: GameAction[] = [];

  if (toCall <= 0) {
    actions.push({ type: 'check' });
  } else if (toCall >= player.chips) {
    // Can only call all-in or fold
    actions.push({ type: 'fold' });
    actions.push({ type: 'allin', amount: player.chips });
    return actions;
  } else {
    actions.push({ type: 'fold' });
    actions.push({ type: 'call' });
  }

  // Raise — needs at least minRaise more than current bet
  const minTotal = state.currentBet + state.minRaise;
  const minRaiseTo = Math.min(minTotal, player.chips);
  if (player.chips > toCall && player.chips > 0) {
    actions.push({ type: 'raise', amount: minRaiseTo });
    if (player.chips > minRaiseTo) {
      actions.push({ type: 'allin', amount: player.chips });
    } else {
      // exactly all-in
      actions.push({ type: 'allin', amount: player.chips });
    }
  }

  return actions;
}

// ===== Process Action =====
export function processAction(state: GameState, playerIndex: number, action: GameAction): GameState {
  const newState = { ...state, players: state.players.map(p => ({ ...p })) };
  const player = newState.players[playerIndex];

  let actionText = '';

  switch (action.type) {
    case 'fold': {
      newState.players[playerIndex] = { ...player, folded: true, lastAction: '弃牌' };
      actionText = `${player.name} 弃牌`;
      play('fold');
      break;
    }
    case 'check': {
      newState.players[playerIndex] = { ...player, lastAction: '过牌' };
      actionText = `${player.name} 过牌`;
      play('check');
      break;
    }
    case 'call': {
      const toCall = state.currentBet - player.currentBet;
      const actual = Math.min(toCall, player.chips);
      newState.players[playerIndex] = {
        ...player,
        chips: player.chips - actual,
        currentBet: player.currentBet + actual,
        totalBet: player.totalBet + actual,
        allIn: player.chips - actual === 0 && actual > 0,
        lastAction: `跟注 ${actual}`,
      };
      actionText = `${player.name} 跟注${actual}`;
      play('chip');
      break;
    }
    case 'raise': {
      const amount = action.amount || 0;
      const extra = amount - player.currentBet;
      const actual = Math.min(extra, player.chips);
      const newBet = player.currentBet + actual;
      newState.players[playerIndex] = {
        ...player,
        chips: player.chips - actual,
        currentBet: newBet,
        totalBet: player.totalBet + actual,
        allIn: player.chips - actual === 0 && actual > 0,
        lastAction: `加注到 ${newBet}`,
      };
      newState.currentBet = newBet;
      newState.minRaise = newBet - state.currentBet;
      actionText = `${player.name} 加注到 ${newBet}`;
      play('chip');
      break;
    }
    case 'allin': {
      const allInAmount = player.chips;
      const newBet = player.currentBet + allInAmount;
      newState.players[playerIndex] = {
        ...player,
        chips: 0,
        currentBet: newBet,
        totalBet: player.totalBet + allInAmount,
        allIn: true,
        lastAction: `全下 ${newBet}`,
      };
      if (newBet > newState.currentBet) {
        newState.currentBet = newBet;
        newState.minRaise = newBet - state.currentBet;
      }
      actionText = `${player.name} 全下 ${newBet}`;
      play('allin');
      break;
    }
  }

  newState.messages = [...state.messages, { text: actionText, timestamp: Date.now() }];
  return newState;
}

// ===== Advance to next player =====
export function advanceToNextPlayer(state: GameState): GameState {
  const nextIndex = nextActivePlayer(state.players, state.currentPlayerIndex);
  return { ...state, currentPlayerIndex: nextIndex };
}

// ===== Check if betting round is complete =====
export function isBettingRoundComplete(state: GameState): boolean {
  const active = activePlayers(state.players).filter(p => !p.allIn);

  if (active.length <= 1) return true;

  // All active players must have acted and bets must be equal
  return active.every(p => p.currentBet === state.currentBet && p.lastAction !== null);
}

// ===== Try to advance phase =====
export function tryAdvancePhase(state: GameState): { state: GameState; phaseChanged: boolean } {
  if (!isBettingRoundComplete(state)) {
    return { state, phaseChanged: false };
  }

  // If only one player remains (not folded), they win automatically
  const nonFolded = state.players.filter(p => !p.folded);
  if (nonFolded.length === 1) {
    // Collect all bets and award to remaining player
    const totalPot = state.players.reduce((sum, p) => sum + p.totalBet, 0);
    const newState = collectBetsAndAward(state, [nonFolded[0].id], totalPot);
    play('win');
    return { state: { ...newState, phase: 'idle', winners: newState.winners }, phaseChanged: true };
  }

  const newPhase = nextPhase(state.phase);
  if (!newPhase) return { state, phaseChanged: false };

  let s = { ...state, phase: newPhase };

  // Reset bets for new round
  s.players = s.players.map(p => ({ ...p, currentBet: 0, lastAction: null }));
  s.currentBet = 0;
  s.minRaise = state.bigBlind;

  // Deal community cards
  if (newPhase === 'flop') {
    const { cards, remaining } = dealCards(state.deck, 3);
    s.communityCards = cards;
    s.deck = remaining;
    s.messages = [...s.messages, { text: '--- 翻牌 ---', timestamp: Date.now() }];
    play('flip');
  } else if (newPhase === 'turn') {
    const { cards, remaining } = dealCards(state.deck, 1);
    s.communityCards = [...s.communityCards, ...cards];
    s.deck = remaining;
    s.messages = [...s.messages, { text: '--- 转牌 ---', timestamp: Date.now() }];
    play('flip');
  } else if (newPhase === 'river') {
    const { cards, remaining } = dealCards(state.deck, 1);
    s.communityCards = [...s.communityCards, ...cards];
    s.deck = remaining;
    s.messages = [...s.messages, { text: '--- 河牌 ---', timestamp: Date.now() }];
    play('flip');
  } else if (newPhase === 'showdown') {
    return { state: handleShowdown(s), phaseChanged: true };
  }

  // First to act postflop: first active player after dealer
  s.currentPlayerIndex = nextActivePlayer(s.players, s.dealerIndex);
  return { state: s, phaseChanged: true };
}

function nextPhase(phase: GamePhase): GamePhase | null {
  const order: GamePhase[] = ['preflop', 'flop', 'turn', 'river', 'showdown'];
  const idx = order.indexOf(phase);
  if (idx < 0 || idx >= order.length - 1) return null;
  return order[idx + 1];
}

// ===== Showdown =====
function handleShowdown(state: GameState): GameState {
  let s = { ...state };
  s.messages = [...s.messages, { text: '--- 摊牌 ---', timestamp: Date.now() }];

  const nonFolded = s.players.filter(p => !p.folded);
  const allInPlayers = nonFolded.filter(p => p.allIn);

  // Calculate pots (including side pots)
  const pots = calculatePots(s.players, nonFolded.map(p => p.id));

  const allWinners: WinnerResult[] = [];

  for (const pot of pots) {
    const eligible = pot.eligiblePlayerIds
      .map(id => nonFolded.find(p => p.id === id)!)
      .filter(Boolean);

    if (eligible.length === 0) continue;
    if (eligible.length === 1) {
      // Single eligible player takes pot
      const winner = eligible[0];
      allWinners.push({
        playerId: winner.id,
        handResult: { rank: HandRank.HighCard, cards: [], kickers: [], description: '唯一存活' },
        potAmount: pot.amount,
      });
      s.players = s.players.map(p =>
        p.id === winner.id ? { ...p, chips: p.chips + pot.amount } : p
      );
      continue;
    }

    // Evaluate hands for all eligible players
    const evaluations = eligible
      .filter(p => p.holeCards)
      .map(p => ({
        player: p,
        handResult: evaluateBestHand(p.holeCards!, s.communityCards),
      }));

    if (evaluations.length === 0) continue;

    evaluations.sort((a, b) => compareHands(b.handResult, a.handResult));

    const best = evaluations[0];
    const tiedPlayers = evaluations.filter(
      e => compareHands(e.handResult, best.handResult) === 0
    );

    const splitAmount = Math.floor(pot.amount / tiedPlayers.length);
    let remainder = pot.amount - splitAmount * tiedPlayers.length;

    for (const { player } of tiedPlayers) {
      const award = splitAmount + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
      allWinners.push({
        playerId: player.id,
        handResult: best.handResult,
        potAmount: award,
      });
      s.players = s.players.map(p =>
        p.id === player.id ? { ...p, chips: p.chips + award } : p
      );

      const name = player.name;
      const desc = best.handResult.description;
      s.messages = [...s.messages, { text: `${name}: ${desc} — 赢得 ${award}`, timestamp: Date.now() }];
    }
  }

  // Eliminate players with 0 chips
  s.players = s.players.map(p => ({
    ...p,
    isEliminated: p.chips === 0 && !p.isEliminated,
  }));
  for (const p of s.players) {
    if (p.isEliminated && !state.players.find(op => op.id === p.id)?.isEliminated) {
      s.messages = [...s.messages, { text: `${p.name} 被淘汰!`, timestamp: Date.now() }];
    }
  }

  play('win');
  return { ...s, pots, winners: allWinners };
}

function calculatePots(players: Player[], eligibleIds: number[]): Pot[] {
  // Get unique bet levels from ALL players (including folded — their money stays)
  const allBets = [...new Set(players.map(p => p.totalBet))]
    .filter(b => b > 0)
    .sort((a, b) => a - b);

  const pots: Pot[] = [];
  let prevAmount = 0;

  for (const betLevel of allBets) {
    const increment = betLevel - prevAmount;
    if (increment <= 0) continue;

    // All players (including folded) count toward pot amount
    const contributors = players.filter(pl => pl.totalBet >= betLevel);
    // Only non-folded, non-eliminated can win
    const eligible = contributors
      .filter(pl => !pl.folded && !pl.isEliminated)
      .map(pl => pl.id)
      .filter(id => eligibleIds.includes(id));

    const amount = increment * contributors.length;

    if (eligible.length > 0 && amount > 0) {
      // Merge with existing pot with same eligible players
      const existing = pots.find(
        m => arraysEqual(m.eligiblePlayerIds.sort(), eligible.sort())
      );
      if (existing) {
        existing.amount += amount;
      } else {
        pots.push({ amount, eligiblePlayerIds: eligible });
      }
    }

    prevAmount = betLevel;
  }

  return pots;
}

function collectBetsAndAward(state: GameState, winnerIds: number[], totalPot: number): GameState {
  const split = Math.floor(totalPot / winnerIds.length);
  const remainder = totalPot - split * winnerIds.length;

  const winners: WinnerResult[] = winnerIds.map((id, i) => ({
    playerId: id,
    handResult: { rank: HandRank.HighCard, cards: [], kickers: [], description: '其他玩家弃牌' },
    potAmount: split + (i === 0 ? remainder : 0),
  }));

  let newState = { ...state, winners };
  for (const w of winners) {
    newState.players = newState.players.map(p =>
      p.id === w.playerId ? { ...p, chips: p.chips + w.potAmount } : p
    );
    const name = newState.players.find(p => p.id === w.playerId)!.name;
    newState.messages = [...newState.messages, { text: `${name} 赢得 ${w.potAmount}`, timestamp: Date.now() }];
  }

  return newState;
}

// ===== Helpers =====
export function activePlayers(players: Player[]): Player[] {
  return players.filter(p => !p.folded && !p.isEliminated);
}

function nextActivePlayer(players: Player[], fromIndex: number): number {
  for (let i = 1; i <= players.length; i++) {
    const idx = (fromIndex + i) % players.length;
    const p = players[idx];
    if (!p.folded && !p.isEliminated && !p.allIn) return idx;
  }
  // No active non-all-in player — try any non-folded non-eliminated (may be all-in)
  const fallback = players.find(p => !p.folded && !p.isEliminated && !p.allIn);
  if (fallback) return fallback.seatIndex;
  return fromIndex; // everyone is folded or eliminated
}

function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

// Check if player is human (seat 0)
export function isHumanPlayer(playerIndex: number): boolean {
  return playerIndex === 0;
}

export function replaceBankruptAI(state: GameState): GameState {
  const usedNames = state.players.map(p => p.name);
  let changed = false;
  const newMessages = [...state.messages];

  const newPlayers = state.players.map(p => {
    if (p.id !== 0 && p.chips === 0 && p.isEliminated) {
      changed = true;
      const oldName = p.name;
      const newName = pickAIName(usedNames.filter(n => n !== oldName));
      usedNames.push(newName);
      newMessages.push({ text: `${oldName} 已离开`, timestamp: Date.now() });
      newMessages.push({ text: `${newName} 加入了牌桌`, timestamp: Date.now() + 1 });
      return createPlayer(p.id, newName, p.seatIndex);
    }
    return { ...p };
  });

  if (!changed) return state;
  return { ...state, players: newPlayers, messages: newMessages };
}
