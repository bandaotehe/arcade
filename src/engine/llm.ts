import type { GameState, GameAction, LLMConfig } from './types';
import { getAvailableActions } from './game';
import { cardToString } from './deck';

const DEFAULT_CONFIG: LLMConfig = {
  endpoint: '	https://api.deepseek.com',
  apiKey: 'sk-aab38f8115b94f7baec4128057e01c00',
  model: 'deepseek-v4-flash',
  timeout: 30000,
};

let config: LLMConfig = { ...DEFAULT_CONFIG };

export function getLLMConfig(): LLMConfig {
  return { ...config };
}

export function setLLMConfig(partial: Partial<LLMConfig>): void {
  config = { ...config, ...partial };
}

export function isLLMConfigured(): boolean {
  return config.apiKey.length > 0;
}

export async function decide(state: GameState, playerIndex: number): Promise<GameAction> {
  const player = state.players[playerIndex];
  if (!player.holeCards) return { type: 'fold' };

  const availableActions = getAvailableActions(state, playerIndex);
  const prompt = buildPrompt(state, playerIndex, availableActions);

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
        max_tokens: 100,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.error('LLM API error:', response.status, await response.text());
      return fallbackAction(availableActions);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    return parseResponse(content, availableActions);
  } catch (err) {
    console.error('LLM call failed:', err);
    return fallbackAction(availableActions);
  }
}

function buildPrompt(state: GameState, playerIndex: number, availableActions: GameAction[]): string {
  const player = state.players[playerIndex];
  const toCall = state.currentBet - player.currentBet;

  const phaseNames: Record<string, string> = {
    preflop: '翻牌前',
    flop: '翻牌',
    turn: '转牌',
    river: '河牌',
  };

  const actionDesc = availableActions.map(a => {
    switch (a.type) {
      case 'fold': return '弃牌(fold)';
      case 'check': return '过牌(check)';
      case 'call': return `跟注(call) ${toCall > 0 ? toCall : ''}`;
      case 'raise': return `加注(raise) 到至少${a.amount}`;
      case 'allin': return `全下(allin) ${a.amount}`;
    }
  }).join('、');

  let prompt = `你是德州扑克玩家"${player.name}"。请根据当前局势做出最佳决策。

## 当前局面
- 阶段: ${phaseNames[state.phase] || state.phase}
- 你的手牌: ${player.holeCards!.map(cardToString).join(' ')}
- 公共牌: ${state.communityCards.length > 0 ? state.communityCards.map(cardToString).join(' ') : '(无)'}
- 底池: ${state.players.reduce((s, p) => s + p.totalBet, 0)}
- 当前下注额: ${state.currentBet}
- 你需要跟注: ${toCall > 0 ? toCall : 0}
- 你的筹码: ${player.chips}
- 你的位置: 庄位前${(state.dealerIndex - playerIndex + 9) % 9}位

## 其他玩家状态
`;

  for (const p of state.players) {
    if (p.id === player.id || p.isEliminated) continue;
    prompt += `- ${p.name}: 筹码${p.chips}`;
    if (p.folded) prompt += ' (已弃牌)';
    else if (p.allIn) prompt += ' (已全下)';
    else if (p.lastAction) prompt += ` (${p.lastAction})`;
    else prompt += ' (等待行动)';
    prompt += '\n';
  }

  prompt += `\n## 可选操作\n${actionDesc}\n`;
  prompt += `\n请只返回JSON格式的决策，不要包含其他内容:\n{"action": "<action>", "amount": <number>}\n`;
  prompt += `action可选值: fold, check, call, raise, allin\n`;
  prompt += `如果是raise，amount为你要加注到的总额；如果是allin，amount为你的总筹码数。`;

  return prompt;
}

const SYSTEM_PROMPT = `你是一个德州扑克AI玩家。你需要根据手牌强度、底池赔率、位置和其他玩家的行动做出合理决策。
- 强牌（大对子、同花连牌等）应该加注
- 中等牌力可以跟注看牌
- 弱牌应该弃牌
- 考虑底池赔率：如果跟注金额相对底池较小，可以放宽范围
- 偶尔诈唬（约10-15%概率），尤其在位置好时
- 翻牌前紧凶风格，翻牌后根据牌面调整
- 你的目标是最大化长期收益`;

function parseResponse(content: string, availableActions: GameAction[]): GameAction {
  try {
    // Extract JSON from content (handle markdown code blocks)
    let jsonStr = content.trim();
    const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      jsonStr = jsonMatch[0];
    }
    const parsed = JSON.parse(jsonStr);

    const actionType = parsed.action?.toLowerCase();
    const amount = typeof parsed.amount === 'number' ? parsed.amount : undefined;

    // Validate action is available
    const validAction = availableActions.find(a => {
      if (a.type !== actionType) return false;
      if (actionType === 'raise' && amount !== undefined) {
        return amount >= (a.amount || 0);
      }
      return true;
    });

    if (validAction) {
      if (actionType === 'raise' || actionType === 'allin') {
        return { type: actionType, amount };
      }
      return { type: actionType };
    }

    return fallbackAction(availableActions);
  } catch {
    return fallbackAction(availableActions);
  }
}

function fallbackAction(availableActions: GameAction[]): GameAction {
  // Prefer call/check over fold, raise over call
  const callOrCheck = availableActions.find(a => a.type === 'check' || a.type === 'call');
  if (callOrCheck) return callOrCheck;
  return availableActions[0] || { type: 'fold' };
}
