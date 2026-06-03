import type { Card } from './types';
import { HandRank } from './types';
import type { HandResult } from './types';
import { rankToValue } from './deck';

// Generate all C(n,5) 5-card combinations from cards
function* combinations5(cards: Card[]): Generator<Card[]> {
  const n = cards.length;
  for (let a = 0; a < n - 4; a++)
    for (let b = a + 1; b < n - 3; b++)
      for (let c = b + 1; c < n - 2; c++)
        for (let d = c + 1; d < n - 1; d++)
          for (let e = d + 1; e < n; e++)
            yield [cards[a], cards[b], cards[c], cards[d], cards[e]];
}

// Score a 5-card hand — returns [rank, ...kickers] arrays for comparison
function score5(cards: Card[]): { rank: HandRank; kickers: number[]; description: string } {
  const values = cards.map(c => rankToValue(c.rank)).sort((a, b) => b - a);
  const suits = cards.map(c => c.suit);
  const isFlush = new Set(suits).size === 1;

  // Check straight
  let isStraight = false;
  let straightHigh = 0;
  if (new Set(values).size === 5) {
    if (values[0] - values[4] === 4) {
      isStraight = true;
      straightHigh = values[0];
    } else if (values[0] === 14 && values[1] === 5 && values[2] === 4 && values[3] === 3 && values[4] === 2) {
      // A-2-3-4-5 wheel
      isStraight = true;
      straightHigh = 5;
    }
  }

  // Count ranks
  const countMap = new Map<number, number>();
  for (const v of values) {
    countMap.set(v, (countMap.get(v) || 0) + 1);
  }
  const counts = [...countMap.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  const rankNames = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

  // Royal flush
  if (isFlush && isStraight && straightHigh === 14) {
    return { rank: HandRank.RoyalFlush, kickers: [14], description: '皇家同花顺' };
  }
  // Straight flush
  if (isFlush && isStraight) {
    return { rank: HandRank.StraightFlush, kickers: [straightHigh], description: `${rankNames[straightHigh]}高同花顺` };
  }
  // Four of a kind
  if (counts[0][1] === 4) {
    return { rank: HandRank.FourOfAKind, kickers: [counts[0][0], counts[1][0]], description: `四条${rankNames[counts[0][0]]}` };
  }
  // Full house
  if (counts[0][1] === 3 && counts[1][1] === 2) {
    return { rank: HandRank.FullHouse, kickers: [counts[0][0], counts[1][0]], description: `${rankNames[counts[0][0]]}葫芦` };
  }
  // Flush
  if (isFlush) {
    return { rank: HandRank.Flush, kickers: values, description: `${rankNames[values[0]]}高同花` };
  }
  // Straight
  if (isStraight) {
    return { rank: HandRank.Straight, kickers: [straightHigh], description: `${rankNames[straightHigh]}高顺子` };
  }
  // Three of a kind
  if (counts[0][1] === 3) {
    const kickers = [counts[0][0], counts[1][0], counts[2][0]];
    return { rank: HandRank.ThreeOfAKind, kickers, description: `三条${rankNames[counts[0][0]]}` };
  }
  // Two pair
  if (counts[0][1] === 2 && counts[1][1] === 2) {
    const kickers = [counts[0][0], counts[1][0], counts[2][0]];
    return { rank: HandRank.TwoPair, kickers, description: `${rankNames[counts[0][0]]}${rankNames[counts[1][0]]}两对` };
  }
  // One pair
  if (counts[0][1] === 2) {
    const kickers = [counts[0][0], counts[1][0], counts[2][0], counts[3][0]];
    return { rank: HandRank.OnePair, kickers, description: `一对${rankNames[counts[0][0]]}` };
  }
  // High card
  return { rank: HandRank.HighCard, kickers: values, description: `${rankNames[values[0]]}高牌` };
}

export function evaluateBestHand(holeCards: Card[], communityCards: Card[]): HandResult {
  const allCards = [...holeCards, ...communityCards];
  let best: HandResult | null = null;
  let bestScore: { rank: HandRank; kickers: number[]; description: string } | null = null;

  for (const combo of combinations5(allCards)) {
    const score = score5(combo);
    if (!best || compareScores(score, bestScore!) > 0) {
      best = { rank: score.rank, cards: [...combo], kickers: score.kickers, description: score.description };
      bestScore = score;
    }
  }

  return best!;
}

// Returns >0 if a beats b, <0 if b beats a, 0 if tie
function compareScores(
  a: { rank: HandRank; kickers: number[] },
  b: { rank: HandRank; kickers: number[] },
): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  for (let i = 0; i < Math.min(a.kickers.length, b.kickers.length); i++) {
    if (a.kickers[i] !== b.kickers[i]) return a.kickers[i] - b.kickers[i];
  }
  return 0;
}

export function compareHands(a: HandResult, b: HandResult): number {
  return compareScores(
    { rank: a.rank, kickers: a.kickers },
    { rank: b.rank, kickers: b.kickers },
  );
}
