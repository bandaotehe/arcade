import type { Card, Player, GameMessage } from './types';
import type { ZjhGameState, ZjhGameAction, ZjhWinnerResult, ZjhGamePhase } from './zjh-types';
import { createDeck, shuffle, dealCards } from './deck';
import { evaluateZjhHand, compareZjhHands } from './zjh-evaluator';
import { ZjhHandRank } from './zjh-types';
import { play } from '../audio/soundManager';

const AI_CHIP_MIN = 1500;
const AI_CHIP_MAX = 3000;
const DEFAULT_BASE_BET = 10;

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

export function createZjhGame(humanGold?: number): ZjhGameState {
  const hg = humanGold ?? 1500;
  const usedNames: string[] = ['你'];
  const aiPlayers: Player[] = [];
  for (let i = 0; i < 8; i++) {
    const name = pickAIName(usedNames);
    usedNames.push(name);
    aiPlayers.push(createZjhPlayer(i + 1, name, i + 1));
  }

  const players: Player[] = [
    createZjhPlayer(0, '你', 0, hg),
    ...aiPlayers,
  ];

  return {
    phase: 'idle',
    players,
    deck: [],
    pot: 0,
    currentPlayerIndex: -1,
    currentBet: DEFAULT_BASE_BET,
    minRaise: DEFAULT_BASE_BET,
    baseBet: DEFAULT_BASE_BET,
    handNumber: 0,
    turnVersion: 0,
    messages: [],
    winners: null,
  };
}

function createZjhPlayer(id: number, name: string, seatIndex: number, chipsOverride?: number): Player {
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

export function startZjhHand(state: ZjhGameState): ZjhGameState {
  let s: ZjhGameState = {
    ...state,
    phase: 'betting',
    pot: 0,
    currentBet: state.baseBet,
    minRaise: state.baseBet,
    winners: null,
    messages: [],
    handNumber: state.handNumber + 1,
    turnVersion: 0,
  };

  // Reset players
  s.players = s.players.map(p => ({
    ...p,
    holeCards: null,
    currentBet: 0,
    totalBet: 0,
    folded: false,
    allIn: false,
    hasLooked: false,
    lastAction: null,
  }));

  // Shuffle and deal 3 cards each
  const freshDeck = shuffle(createDeck());
  let deck = freshDeck;

  for (const p of activeZjhPlayers(s.players)) {
    const { cards, remaining } = dealCards(deck, 3);
    const idx = s.players.findIndex(pl => pl.id === p.id);
    s.players[idx] = { ...s.players[idx], holeCards: cards };
    deck = remaining;
  }
  s.deck = deck;

  // Post antes: each player antes baseBet
  for (let i = 0; i < s.players.length; i++) {
    const p = s.players[i];
    if (p.folded || p.isEliminated) continue;
    const ante = Math.min(state.baseBet, p.chips);
    s.players[i] = {
      ...p,
      chips: p.chips - ante,
      currentBet: ante,
      totalBet: ante,
      allIn: ante === p.chips && ante > 0,
    };
    s.pot += ante;
  }

  // First player to act: seat after dealer (or seat 0 if no dealer concept)
  s.currentPlayerIndex = nextActiveZjhPlayer(s.players, -1);
  s.players = s.players.map(p => ({ ...p, isDealer: false }));
  s.players[s.currentPlayerIndex] = { ...s.players[s.currentPlayerIndex], isDealer: true };

  s.messages.push({ text: `--- 第 ${s.handNumber} 手牌 ---`, timestamp: Date.now() });
  s.messages.push({ text: `底注: ${state.baseBet}`, timestamp: Date.now() });

  return s;
}

export function getZjhAvailableActions(state: ZjhGameState, playerIndex: number): ZjhGameAction[] {
  const player = state.players[playerIndex];
  if (player.folded || player.isEliminated) return [];

  const actions: ZjhGameAction[] = [];
  const nonFolded = activeZjhPlayers(state.players).filter(p => p.id !== player.id);

  actions.push({ type: 'fold' });

  // Look: only when blind
  if (!player.hasLooked) {
    actions.push({ type: 'look' });
  }

  // Call
  const callCost = getZjhCallAmount(state, playerIndex);
  if (callCost <= 0) {
    // Already matched current bet
  } else if (callCost >= player.chips) {
    // Can only fold or go all-in (treat as call for now)
    actions.push({ type: 'call' });
  } else {
    actions.push({ type: 'call' });
  }

  // Raise: can raise if has chips
  const minRaiseTotal = state.currentBet + state.minRaise;
  if (player.chips > callCost) {
    actions.push({ type: 'raise', amount: minRaiseTotal });
  }

  // Compare: need at least 1 opponent
  if (nonFolded.length >= 1) {
    for (const opp of nonFolded) {
      actions.push({ type: 'compare', targetPlayerIndex: opp.seatIndex });
    }
  }

  return actions;
}

export function getZjhCallAmount(state: ZjhGameState, playerIndex: number): number {
  const player = state.players[playerIndex];
  const multiplier = player.hasLooked ? 2 : 1;
  const target = state.currentBet * multiplier;
  return Math.max(0, target - player.currentBet);
}

function getZjhRaiseCost(state: ZjhGameState, playerIndex: number, newBetLevel: number): number {
  const player = state.players[playerIndex];
  const multiplier = player.hasLooked ? 2 : 1;
  const target = newBetLevel * multiplier;
  return Math.max(0, target - player.currentBet);
}

export function processZjhAction(state: ZjhGameState, playerIndex: number, action: ZjhGameAction): ZjhGameState {
  const newState: ZjhGameState = {
    ...state,
    players: state.players.map(p => ({ ...p })),
    messages: [...state.messages],
  };
  const player = newState.players[playerIndex];
  let actionText = '';

  switch (action.type) {
    case 'fold': {
      newState.players[playerIndex] = { ...player, folded: true, lastAction: '弃牌' };
      actionText = `${player.name} 弃牌`;
      play('fold');
      break;
    }
    case 'look': {
      newState.players[playerIndex] = { ...player, hasLooked: true, lastAction: '看牌' };
      actionText = `${player.name} 看牌`;
      play('look');
      break;
    }
    case 'call': {
      const cost = Math.min(getZjhCallAmount(state, playerIndex), player.chips);
      newState.players[playerIndex] = {
        ...player,
        chips: player.chips - cost,
        currentBet: player.currentBet + cost,
        totalBet: player.totalBet + cost,
        allIn: cost === player.chips && cost > 0,
        lastAction: `跟注 ${cost}`,
      };
      newState.pot += cost;
      actionText = `${player.name} 跟注${cost}`;
      play('chip');
      break;
    }
    case 'raise': {
      const newLevel = action.amount || (state.currentBet + state.minRaise);
      const cost = Math.min(getZjhRaiseCost(state, playerIndex, newLevel), player.chips);
      const newBet = player.currentBet + cost;
      newState.players[playerIndex] = {
        ...player,
        chips: player.chips - cost,
        currentBet: newBet,
        totalBet: player.totalBet + cost,
        allIn: cost === player.chips && cost > 0,
        lastAction: `加注到 ${newLevel}`,
      };
      newState.pot += cost;
      newState.currentBet = newLevel;
      newState.minRaise = newLevel - state.currentBet;
      actionText = `${player.name} 加注到 ${newLevel} (赢付${newLevel * (player.hasLooked ? 2 : 1)})`;
      play('chip');
      break;
    }
    case 'compare': {
      return processCompare(newState, playerIndex, action.targetPlayerIndex!);
    }
  }

  newState.messages.push({ text: actionText, timestamp: Date.now() });
  newState.turnVersion = state.turnVersion + 1;
  return newState;
}

function processCompare(state: ZjhGameState, challengerIdx: number, targetIdx: number): ZjhGameState {
  const challenger = state.players[challengerIdx];
  const target = state.players[targetIdx];

  if (!target || target.folded || target.isEliminated) {
    return state; // invalid target
  }

  // Both players now have looked
  const newPlayers = state.players.map(p => ({ ...p }));
  newPlayers[challengerIdx] = { ...newPlayers[challengerIdx], hasLooked: true };
  newPlayers[targetIdx] = { ...newPlayers[targetIdx], hasLooked: true };

  // Evaluate hands
  const challengerHand = evaluateZjhHand(challenger.holeCards!);
  const targetHand = evaluateZjhHand(target.holeCards!);
  const cmp = compareZjhHands(challengerHand, targetHand);

  const newMessages = [...state.messages];
  play('compare');

  if (cmp > 0) {
    // Challenger wins
    newPlayers[targetIdx] = { ...newPlayers[targetIdx], folded: true, lastAction: '比牌输' };
    newMessages.push({
      text: `${challenger.name} 比牌战胜 ${target.name}: ${challengerHand.description} vs ${targetHand.description}`,
      timestamp: Date.now(),
    });
  } else if (cmp < 0) {
    // Target wins
    newPlayers[challengerIdx] = { ...newPlayers[challengerIdx], folded: true, lastAction: '比牌输' };
    newMessages.push({
      text: `${target.name} 比牌战胜 ${challenger.name}: ${targetHand.description} vs ${challengerHand.description}`,
      timestamp: Date.now(),
    });
  } else {
    // Tie: challenger loses (standard rule)
    newPlayers[challengerIdx] = { ...newPlayers[challengerIdx], folded: true, lastAction: '比牌输' };
    newMessages.push({
      text: `${challenger.name} 比牌平局(挑战者输): ${challengerHand.description} vs ${targetHand.description}`,
      timestamp: Date.now(),
    });
  }

  const newState: ZjhGameState = {
    ...state,
    players: newPlayers,
    messages: newMessages,
    turnVersion: state.turnVersion + 1,
  };

  // Check if only one player remains
  const remaining = activeZjhPlayers(newPlayers);
  if (remaining.length === 1) {
    return endZjhHand(newState, remaining[0].id);
  }

  return newState;
}

function endZjhHand(state: ZjhGameState, winnerId: number): ZjhGameState {
  const winner = state.players.find(p => p.id === winnerId)!;
  const potAmount = state.pot;

  const newPlayers = state.players.map(p => {
    if (p.id === winnerId) return { ...p, chips: p.chips + potAmount };
    return p;
  });

  const winners: ZjhWinnerResult[] = [{
    playerId: winnerId,
    handResult: winner.holeCards
      ? evaluateZjhHand(winner.holeCards)
      : { rank: ZjhHandRank.HighCard, cards: [], kickers: [], description: '唯一存活' },
    potAmount,
  }];

  const newMessages = [
    ...state.messages,
    { text: `${winner.name} 赢得 ${potAmount}!`, timestamp: Date.now() },
  ];

  // Eliminate 0-chip players
  const finalPlayers = newPlayers.map(p => ({
    ...p,
    isEliminated: p.chips === 0 ? true : p.isEliminated,
  }));

  play('win');
  return {
    ...state,
    phase: 'showdown',
    players: finalPlayers,
    pot: 0,
    winners,
    messages: newMessages,
  };
}

export function tryAdvanceZjhPhase(state: ZjhGameState): { state: ZjhGameState; phaseChanged: boolean } {
  // Don't process if hand is already over
  if (state.phase !== 'betting') {
    return { state, phaseChanged: false };
  }

  // Check for auto-win (only one remaining)
  const remaining = activeZjhPlayers(state.players);
  if (remaining.length === 1) {
    return { state: endZjhHand(state, remaining[0].id), phaseChanged: true };
  }

  if (remaining.length === 0) {
    return { state, phaseChanged: false };
  }

  // If current player just looked, let them act again
  const currentPlayer = state.players[state.currentPlayerIndex];
  if (currentPlayer && currentPlayer.lastAction === '看牌') {
    return { state, phaseChanged: false };
  }

  // Advance to next player
  const nextIdx = nextActiveZjhPlayer(state.players, state.currentPlayerIndex);
  if (nextIdx === state.currentPlayerIndex) {
    // Nobody else to act — showdown
    return { state: showdownAll(state), phaseChanged: true };
  }

  return { state: { ...state, currentPlayerIndex: nextIdx }, phaseChanged: false };
}

function showdownAll(state: ZjhGameState): ZjhGameState {
  const remaining = activeZjhPlayers(state.players);

  const evaluations = remaining.map(p => ({
    player: p,
    handResult: evaluateZjhHand(p.holeCards!),
  }));

  evaluations.sort((a, b) => compareZjhHands(b.handResult, a.handResult));

  const best = evaluations[0];
  const tied = evaluations.filter(
    e => compareZjhHands(e.handResult, best.handResult) === 0
  );

  const splitAmount = Math.floor(state.pot / tied.length);
  let remainder = state.pot - splitAmount * tied.length;

  const allWinners: ZjhWinnerResult[] = [];
  let newPlayers = state.players.map(p => ({ ...p }));

  for (const { player } of tied) {
    const award = splitAmount + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    allWinners.push({
      playerId: player.id,
      handResult: best.handResult,
      potAmount: award,
    });
    newPlayers = newPlayers.map(p =>
      p.id === player.id ? { ...p, chips: p.chips + award } : p
    );
  }

  // Reveal all cards
  newPlayers = newPlayers.map(p => {
    if (!p.folded && !p.isEliminated) return { ...p, hasLooked: true };
    return p;
  });

  // Eliminate 0-chip players
  newPlayers = newPlayers.map(p => ({
    ...p,
    isEliminated: p.chips === 0 ? true : p.isEliminated,
  }));

  const messages = [
    ...state.messages,
    { text: '--- 全比 ---', timestamp: Date.now() },
    ...evaluations.map(e =>
      ({ text: `${e.player.name}: ${e.handResult.description}`, timestamp: Date.now() })
    ),
    ...allWinners.map(w => {
      const winner = remaining.find(p => p.id === w.playerId)!;
      return { text: `${winner.name} 赢得 ${w.potAmount}`, timestamp: Date.now() };
    }),
  ];

  play('win');
  return {
    ...state,
    phase: 'showdown',
    players: newPlayers,
    pot: 0,
    winners: allWinners,
    messages,
  };
}

export function activeZjhPlayers(players: Player[]): Player[] {
  return players.filter(p => !p.folded && !p.isEliminated);
}

export function nextActiveZjhPlayer(players: Player[], fromIndex: number): number {
  for (let i = 1; i <= players.length; i++) {
    const idx = (fromIndex + i) % players.length;
    const p = players[idx];
    if (!p.folded && !p.isEliminated) return idx;
  }
  return fromIndex;
}

export function isZjhHumanPlayer(playerIndex: number): boolean {
  return playerIndex === 0;
}

export function replaceBankruptZjhAI(state: ZjhGameState): ZjhGameState {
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
      return createZjhPlayer(p.id, newName, p.seatIndex);
    }
    return { ...p };
  });

  if (!changed) return state;
  return { ...state, players: newPlayers, messages: newMessages };
}
