import { DATA_KEY } from './constants'
import { categories, favoriteLevels, statuses, usages } from './types'
import type { Fragment, StoredData } from './types'

export function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function localDateParts(date = new Date()) {
  return {
    year: date.getFullYear(),
    month: pad(date.getMonth() + 1),
    day: pad(date.getDate()),
    hour: pad(date.getHours()),
    minute: pad(date.getMinutes()),
    second: pad(date.getSeconds()),
  }
}

export function toLocalIso(date = new Date()) {
  const parts = localDateParts(date)
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const absolute = Math.abs(offsetMinutes)
  const offsetHour = pad(Math.floor(absolute / 60))
  const offsetMinute = pad(absolute % 60)
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${sign}${offsetHour}:${offsetMinute}`
}

export function localDateString(date = new Date()) {
  const parts = localDateParts(date)
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function localDateTimeLabel(date = new Date()) {
  const parts = localDateParts(date)
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`
}

export function makeId() {
  const parts = localDateParts()
  const random = Math.random().toString(36).slice(2, 8)
  return `${parts.year}-${parts.month}-${parts.day}-${Date.now().toString(36)}-${random}`
}

export function safeParseStorage(): StoredData {
  try {
    const raw = localStorage.getItem(DATA_KEY)
    if (!raw) return { fragments: [] }
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.fragments)) return { fragments: [] }
    return { fragments: parsed.fragments.filter(isUsableFragment).map(normalizeFragment) }
  } catch {
    return { fragments: [] }
  }
}

export function isUsableFragment(value: unknown): value is Fragment {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return typeof item.id === 'string' && typeof item.text === 'string' && item.text.trim() !== ''
}

export function normalizeChoice(value: unknown, options: readonly string[], fallback: string) {
  return typeof value === 'string' && options.includes(value) ? value : fallback
}

export function isKnownChoice(value: unknown, options: readonly string[]) {
  return typeof value === 'string' && options.includes(value)
}

export function normalizeFragment(value: Record<string, unknown>): Fragment {
  const now = toLocalIso()
  return {
    id: typeof value.id === 'string' && value.id ? value.id : makeId(),
    text: typeof value.text === 'string' ? value.text.trim() : '',
    memo: typeof value.memo === 'string' ? value.memo : '',
    source: typeof value.source === 'string' ? value.source : '',
    category: normalizeChoice(value.category, categories, 'その他'),
    usage: normalizeChoice(value.usage, usages, '未定'),
    favoriteLevel: normalizeChoice(value.favoriteLevel, favoriteLevels, '好き'),
    status: normalizeChoice(value.status, statuses, '拾っただけ'),
    createdAt: typeof value.createdAt === 'string' && value.createdAt ? value.createdAt : now,
    updatedAt: typeof value.updatedAt === 'string' && value.updatedAt ? value.updatedAt : now,
  }
}

export function isDuplicate(candidate: Fragment, existing: Fragment[]) {
  return existing.some(
    (item) =>
      item.id === candidate.id ||
      (item.text === candidate.text && item.memo === candidate.memo && item.createdAt === candidate.createdAt),
  )
}

export function downloadText(fileName: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

export function countBy(fragments: Fragment[], field: keyof Fragment, order: readonly string[]) {
  const counts = new Map<string, number>()
  fragments.forEach((fragment) => counts.set(String(fragment[field]), (counts.get(String(fragment[field])) ?? 0) + 1))
  return order.filter((label) => counts.has(label)).map((label) => `- ${label}：${counts.get(label)}件`)
}

export function buildMarkdown(fragments: Fragment[]) {
  const sorted = [...fragments].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const lines = [
    '# 言葉のかけら エクスポート',
    '',
    `出力日時：${localDateTimeLabel()}`,
    `総件数：${fragments.length}件`,
    '',
    '## 集計',
    '',
    '### カテゴリ別',
    '',
    ...(countBy(fragments, 'category', categories).length ? countBy(fragments, 'category', categories) : ['- なし：0件']),
    '',
    '### 使い道別',
    '',
    ...(countBy(fragments, 'usage', usages).length ? countBy(fragments, 'usage', usages) : ['- なし：0件']),
    '',
    '### 好き度別',
    '',
    ...(countBy(fragments, 'favoriteLevel', favoriteLevels).length
      ? countBy(fragments, 'favoriteLevel', favoriteLevels)
      : ['- なし：0件']),
    '',
    '### 状態別',
    '',
    ...(countBy(fragments, 'status', statuses).length ? countBy(fragments, 'status', statuses) : ['- なし：0件']),
    '',
    '---',
    '',
  ]

  sorted.forEach((fragment, index) => {
    lines.push(
      `## ${index + 1}. ${fragment.text}`,
      '',
      `- メモ：${fragment.memo}`,
      `- 出会った場所：${fragment.source}`,
      `- カテゴリ：${fragment.category}`,
      `- 使い道：${fragment.usage}`,
      `- 好き度：${fragment.favoriteLevel}`,
      `- 状態：${fragment.status}`,
      `- 作成日時：${fragment.createdAt}`,
      `- 更新日時：${fragment.updatedAt}`,
      '',
    )
  })

  lines.push(
    '## Markdown出力の注意',
    '',
    'Markdownには保存した言葉やメモが含まれます。個人データとして扱ってください。',
    '',
  )
  return lines.join('\n')
}
