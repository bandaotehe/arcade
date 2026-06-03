import type { Card } from './types';
import { ZjhHandRank } from './zjh-types';
import type { ZjhHandResult } from './zjh-types';
import { rankToValue } from './deck';

function isStraight(values: number[]): boolean {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted[0] + 1 === sorted[1] && sorted[1] + 1 === sorted[2]) return true;
  // A-2-3 wheel
  if (sorted[0] === 2 && sorted[1] === 3 && sorted[2] === 14) return true;
  return false;
}

function getStraightHigh(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted[0] === 2 && sorted[1] === 3 && sorted[2] === 14) return 3; // A-2-3, high is 3
  return sorted[2];
}

export function evaluateZjhHand(cards: Card[]): ZjhHandResult {
  const values = cards.map(c => rankToValue(c.rank)).sort((a, b) => b - a);
  const suits = cards.map(c => c.suit);

  const isFlush = suits[0] === suits[1] && suits[1] === suits[2];
  const isTriple = values[0] === values[1] && values[1] === values[2];
  const straight = isStraight(values);
  const straightHigh = straight ? getStraightHigh(values) : 0;

  if (isTriple) {
    return {
      rank: ZjhHandRank.BaoZi,
      cards: [...cards],
      kickers: [values[0]],
      description: `豹子${cards[0].rank}`,
    };
  }

  if (straight && isFlush) {
    return {
      rank: ZjhHandRank.StraightFlush,
      cards: [...cards],
      kickers: [straightHigh],
      description: `同花顺${straightHigh === 14 ? 'A' : ''}`,
    };
  }

  if (isFlush) {
    return {
      rank: ZjhHandRank.Flush,
      cards: [...cards],
      kickers: values,
      description: '同花',
    };
  }

  if (straight) {
    return {
      rank: ZjhHandRank.Straight,
      cards: [...cards],
      kickers: [straightHigh],
      description: '顺子',
    };
  }

  // Pair
  if (values[0] === values[1] || values[1] === values[2] || values[0] === values[2]) {
    let pairValue: number;
    let kicker: number;
    if (values[0] === values[1]) {
      pairValue = values[0];
      kicker = values[2];
    } else if (values[1] === values[2]) {
      pairValue = values[1];
      kicker = values[0];
    } else {
      pairValue = values[0];
      kicker = values[1];
    }
    const rankLabels: Record<number, string> = { 14: 'A', 13: 'K', 12: 'Q', 11: 'J' };
    const label = rankLabels[pairValue] || String(pairValue);
    return {
      rank: ZjhHandRank.Pair,
      cards: [...cards],
      kickers: [pairValue, kicker],
      description: `对子${label}`,
    };
  }

  // High card
  return {
    rank: ZjhHandRank.HighCard,
    cards: [...cards],
    kickers: values,
    description: '散牌',
  };
}

export function compareZjhHands(a: ZjhHandResult, b: ZjhHandResult): number {
  // Special rule: 2-3-5 mixed suits beats AAA (BaoZi A)
  const aIs235 = isTwoThreeFiveMixed(a.cards);
  const bIs235 = isTwoThreeFiveMixed(b.cards);
  const aIsBaoziA = a.rank === ZjhHandRank.BaoZi && a.kickers[0] === 14;
  const bIsBaoziA = b.rank === ZjhHandRank.BaoZi && b.kickers[0] === 14;

  if (aIs235 && bIsBaoziA) return 1;
  if (bIs235 && aIsBaoziA) return -1;

  // Higher rank wins
  if (a.rank !== b.rank) return a.rank - b.rank;

  // Same rank: compare kickers
  for (let i = 0; i < Math.min(a.kickers.length, b.kickers.length); i++) {
    if (a.kickers[i] !== b.kickers[i]) return a.kickers[i] - b.kickers[i];
  }
  return 0;
}

function isTwoThreeFiveMixed(cards: Card[]): boolean {
  const values = cards.map(c => rankToValue(c.rank)).sort((a, b) => a - b);
  const suits = new Set(cards.map(c => c.suit));
  return values[0] === 2 && values[1] === 3 && values[2] === 5 && suits.size > 1;
}
