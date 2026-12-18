// noteSuggestions.ts
// 备注联想（用户 2026-12-18：输入到之前写过的字就带出历史备注，点一下直接复用整句）。
//
// 规则：
//   - 只在同类型的历史里找（支出备注不混进收入；转账/兑换各自是 'transfer'），手续费伴随行不算；
//   - 不区分大小写，去掉首尾空白；与当前输入完全相同的不再提示（已经是它了）；
//   - 排序：开头就匹配的优先 → 再按用过的次数 → 再按最近一次使用时间；
//   - 去重按规范化后的文本，展示用最近一次的原文写法。
import type { Transaction } from '../types';

export interface NoteSuggestionOptions {
  type: Transaction['type'];
  limit?: number;
}

interface Bucket {
  text: string;
  count: number;
  lastAt: number;
}

export function getNoteSuggestions(
  transactions: readonly Transaction[] | null | undefined,
  query: string,
  { type, limit = 5 }: NoteSuggestionOptions
): string[] {
  const q = query.trim().toLowerCase();
  if (!q || !transactions?.length) return [];

  const buckets = new Map<string, Bucket>();
  for (const tx of transactions) {
    if (tx.type !== type || tx.feeForTxId) continue;
    const text = (tx.note ?? '').trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (key === q || !key.includes(q)) continue;
    const at = tx.createdAt ?? 0;
    const b = buckets.get(key);
    if (!b) buckets.set(key, { text, count: 1, lastAt: at });
    else {
      b.count += 1;
      if (at >= b.lastAt) {
        b.lastAt = at;
        b.text = text;
      }
    }
  }

  return [...buckets.entries()]
    .sort(([ka, a], [kb, b]) => {
      const pa = ka.startsWith(q) ? 0 : 1;
      const pb = kb.startsWith(q) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (a.count !== b.count) return b.count - a.count;
      return b.lastAt - a.lastAt;
    })
    .slice(0, limit)
    .map(([, b]) => b.text);
}
