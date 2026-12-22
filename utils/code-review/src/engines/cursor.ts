import { Agent, CursorAgentError } from '@cursor/sdk';
import { parseEngineFindings } from './parse.js';
import type { EngineInput, EngineResult, ReviewEngine } from './types.js';

function buildPrompt(input: EngineInput): string {
  const files = input.diff.files.map((file) => `- ${file.status} ${file.path}`).join('\n') || '- （无文件）';
  const rules = input.ruleFindings
    .slice(0, 30)
    .map((item) => `- [${item.severity}] ${item.file}:${item.line} ${item.title}`)
    .join('\n');
  return [
    '你是代码审查助手。只读仓库，不要修改任何文件，不要执行会改工作区的命令。',
    '只根据当前工作区文件报告问题。diff 里已经删掉的旧写法如果当前文件里已经不存在，不要再报成未修复。',
    '密钥如果已经从当前仓库删除，最多给 P3 提醒轮换，不要标 P1/P2。不要把 .env.local 这类本地密钥文件的内容写进报告。',
    '仓库已经删除的配置名不要再建议兼容回退。ARK_API_KEY 已下线，不要再报缺少该变量。',
    '只报告这次 diff 引入的缺陷、安全问题和明显回归。不要报纯风格问题，不要重复下面静态规则已经报过的内容。',
    '每条问题必须标严重级别，只能是 P1、P2、P3：',
    '- P1：必须处理。安全、密钥泄露、明显逻辑错误、功能损坏、审查或发布流程失效。',
    '- P2：应当处理。行为缺失、边界错误、通知或流程不完整，但不会立刻造成安全问题或主流程失败。',
    '- P3：备注。格式、文案、摘要省略、可选改进，不阻塞。',
    '无法确定时标 P2。P1、P2 要写清当前改动和改后写法；P3 可以更短。',
    '最后单独一行输出 FINDINGS_JSON: 然后给出 JSON 数组。没有问题就输出 []。',
    '数组元素字段：severity(P1|P2|P3)、file、line、title、detail、snippet、suggestion。',
    'detail 说明当前这行代码有什么问题。snippet 必须是出问题的那一行原文。',
    'suggestion 给出改后的写法；能写成代码就直接给代码，不要只说“请修复”。说明或代码超过一行时换行，不要写成一整行。',
    '如果这一行含密钥，snippet 里把密钥值打码成 ***。',
    '',
    `比较范围：${input.diff.base} -> ${input.diff.head}`,
    '变更文件：',
    files,
    '',
    '静态规则已发现问题：',
    rules || '- 无',
    '',
    'diff 摘要（可能被截断）：',
    input.diff.patch.slice(0, 60_000),
  ].join('\n');
}

export const cursorEngine: ReviewEngine = {
  id: 'cursor',
  async review(input: EngineInput): Promise<EngineResult> {
    const apiKey = process.env.CURSOR_API_KEY?.trim();
    if (!apiKey) {
      return { findings: [], skippedReason: '未设置 CURSOR_API_KEY，已跳过 AI 审查' };
    }
    if (input.diff.files.length === 0) {
      return { findings: [], skippedReason: undefined };
    }
    try {
      const result = await Agent.prompt(buildPrompt(input), {
        apiKey,
        model: { id: process.env.CURSOR_REVIEW_MODEL?.trim() || 'composer-2.5' },
        local: { cwd: input.cwd },
      });
      if (result.status !== 'finished') {
        return { findings: [], skippedReason: `Cursor 审查未完成：${result.status}` };
      }
      return { findings: parseEngineFindings(result.result ?? ''), skippedReason: undefined };
    } catch (err) {
      if (err instanceof CursorAgentError) {
        return { findings: [], skippedReason: `Cursor 启动失败：${err.message}` };
      }
      throw err;
    }
  },
};
