import { isDuplicate, isKnownChoice, normalizeFragment } from './helpers'
import { categories, favoriteLevels, statuses, usages } from './types'
import type { Fragment, ImportPreview } from './types'

export function createImportPreview(fileName: string, rawFragments: unknown[], existing: Fragment[]): ImportPreview {
  const validFragments: Fragment[] = []
  const errors: string[] = []
  const warnings: string[] = []
  let duplicateCount = 0

  rawFragments.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') {
      errors.push(`${index + 1}件目：データ形式が不正です。`)
      return
    }
    const item = raw as Record<string, unknown>
    if (typeof item.id !== 'string') {
      errors.push(`${index + 1}件目：id が文字列ではありません。`)
      return
    }
    if (typeof item.text !== 'string' || item.text.trim() === '') {
      errors.push(`${index + 1}件目：text が空、または文字列ではありません。`)
      return
    }
    if (typeof item.createdAt !== 'string') {
      errors.push(`${index + 1}件目：createdAt が文字列ではありません。`)
      return
    }
    if (typeof item.updatedAt !== 'string') {
      errors.push(`${index + 1}件目：updatedAt が文字列ではありません。`)
      return
    }

    ;(['memo', 'source'] as const).forEach((field) => {
      if (typeof item[field] !== 'string') warnings.push(`${index + 1}件目：${field} を空文字として補完しました。`)
    })
    if (!isKnownChoice(item.category, categories)) warnings.push(`${index + 1}件目：category を「その他」として補完しました。`)
    if (!isKnownChoice(item.usage, usages)) warnings.push(`${index + 1}件目：usage を「未定」として補完しました。`)
    if (!isKnownChoice(item.favoriteLevel, favoriteLevels)) warnings.push(`${index + 1}件目：favoriteLevel を「好き」として補完しました。`)
    if (!isKnownChoice(item.status, statuses)) warnings.push(`${index + 1}件目：status を「拾っただけ」として補完しました。`)

    const normalized = normalizeFragment(item)
    if (isDuplicate(normalized, [...existing, ...validFragments])) {
      duplicateCount += 1
      return
    }
    validFragments.push(normalized)
  })

  return {
    fileName,
    validFragments,
    readCount: rawFragments.length,
    newCount: validFragments.length,
    duplicateCount,
    errorCount: errors.length,
    warningCount: warnings.length,
    errors,
    warnings,
  }
}
