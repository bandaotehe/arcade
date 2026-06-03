import type { ZjhGameState, ZjhGameAction } from './zjh-types';
import { getZjhAvailableActions, activeZjhPlayers } from './zjh-game';
import { cardToString } from './deck';
import { getLLMConfig } from './llm';

const SYSTEM_PROMPT = `你是一个炸金花AI玩家。你需要根据手牌强度、底池、是否看牌和其他玩家的行动做出合理决策。

## 规则
- 豹子（三张相同）最强，其次是同花顺、同花、顺子、对子、散牌
- 2-3-5不同花是特殊牌型，可以打败豹子A
- 闷牌（未看牌）时下注成本是1倍，看牌后下注成本翻倍为2倍
- 比牌是高风险操作：选择一名对手比大小，输家直接出局

## 策略要点
- 豹子和同花顺是强牌，应该加注
- 同花和顺子是中等牌，可以跟注或适度加注
- 对子和散牌是弱牌，应考虑弃牌或偶尔诈唬
- 闷牌时加注可以给对手压力（他们需要付双倍跟注）
- 看牌后决策更准确，但下注成本翻倍
- 比牌只在你认为能打败对方时使用
- 如果对手筹码很少，可以对其比牌将其淘汰
- 你的目标是最大化长期收益`;

export async function decideZjh(state: ZjhGameState, playerIndex: number): Promise<ZjhGameAction> {
  const player = state.players[playerIndex];
  if (player.folded || player.isEliminated) return { type: 'fold' };

  const availableActions = getZjhAvailableActions(state, playerIndex);
  const prompt = buildZjhPrompt(state, playerIndex, availableActions);
  const config = getLLMConfig();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    const response = await fetch(`${config.endpoint}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 150,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.error('LLM API error:', response.status, await response.text());
      return fallbackZjhAction(availableActions);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    return parseZjhResponse(content, availableActions);
  } catch (err) {
    console.error('LLM call failed:', err);
    return fallbackZjhAction(availableActions);
  }
}

function buildZjhPrompt(state: ZjhGameState, playerIndex: number, availableActions: ZjhGameAction[]): string {
  const player = state.players[playerIndex];
  const hasLooked = player.hasLooked;
  const callCost = computeCallCost(state, playerIndex);
  const nonFolded = activeZjhPlayers(state.players);

  const actionDesc = availableActions.map(a => {
    switch (a.type) {
      case 'fold': return '弃牌(fold)';
      case 'look': return '看牌(look)';
      case 'call': return `跟注(call) ${callCost}筹码`;
      case 'raise': return `加注(raise) 到至少${a.amount}`;
      case 'compare': return `比牌(compare) 选手${a.targetPlayerIndex}`;
    }
  }).join('、');

  let prompt = `你是炸金花玩家"${player.name}"。请根据当前局势做出最佳决策。

## 当前局面
- 你的状态: ${hasLooked ? '已看牌' : '闷牌中（未看牌）'}
- 你的手牌: ${hasLooked && player.holeCards ? player.holeCards.map(cardToString).join(' ') : '(未知，闷牌中)'}
- 底池: ${state.pot}
- 当前注额: ${state.currentBet}
- 跟注需要: ${callCost}筹码${hasLooked ? '(2倍)' : '(1倍)'}
- 你的筹码: ${player.chips}
- 剩余玩家: ${nonFolded.length}人

## 其他玩家状态
`;

  for (const p of state.players) {
    if (p.id === player.id || p.isEliminated) continue;
    prompt += `- ${p.name}: 筹码${p.chips}`;
    if (p.folded) prompt += ' (已弃牌)';
    else if (p.hasLooked) prompt += ' (已看牌)';
    else prompt += ' (闷牌)';
    if (p.lastAction && !p.folded) prompt += ` (${p.lastAction})`;
    prompt += '\n';
  }

  prompt += `\n## 可选操作\n${actionDesc}\n`;
  prompt += `\n请只返回JSON格式的决策，不要包含其他内容:\n`;
  prompt += `{"action": "<action>", "amount": <number>, "targetPlayerIndex": <number>}\n`;
  prompt += `action可选值: fold, look, call, raise, compare\n`;
  prompt += `比牌(compare)时必须指定targetPlayerIndex（对手的座位号）。加注(raise)时amount为新的注额级别。`;

  return prompt;
}

function computeCallCost(state: ZjhGameState, playerIndex: number): number {
  const player = state.players[playerIndex];
  const multiplier = player.hasLooked ? 2 : 1;
  const target = state.currentBet * multiplier;
  return Math.max(0, target - player.currentBet);
}

function parseZjhResponse(content: string, availableActions: ZjhGameAction[]): ZjhGameAction {
  try {
    let jsonStr = content.trim();
    const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      jsonStr = jsonMatch[0];
    }
    const parsed = JSON.parse(jsonStr);

    const actionType = parsed.action?.toLowerCase();
    const amount = typeof parsed.amount === 'number' ? parsed.amount : undefined;
    const targetPlayerIndex = typeof parsed.targetPlayerIndex === 'number' ? parsed.targetPlayerIndex : undefined;

    const validAction = availableActions.find(a => {
      if (a.type !== actionType) return false;
      if (actionType === 'compare' && targetPlayerIndex !== undefined) {
        return a.targetPlayerIndex === targetPlayerIndex;
      }
      if (actionType === 'raise' && amount !== undefined) {
        return amount >= (a.amount || 0);
      }
      return true;
    });

    if (validAction) {
      if (actionType === 'raise') {
        return { type: 'raise', amount };
      }
      if (actionType === 'compare') {
        return { type: 'compare', targetPlayerIndex };
      }
      return { type: actionType };
    }

    return fallbackZjhAction(availableActions);
  } catch {
    return fallbackZjhAction(availableActions);
  }
}

function fallbackZjhAction(availableActions: ZjhGameAction[]): ZjhGameAction {
  const look = availableActions.find(a => a.type === 'look');
  if (look) return look;

  const call = availableActions.find(a => a.type === 'call');
  if (call) return call;

  return availableActions[0] || { type: 'fold' };
}
