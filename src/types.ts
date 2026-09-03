export const categories = ['広告', '本', '会話', 'SNS', '日記', 'note', 'アプリ設計', '仕事', '生活', 'その他'] as const
export const usages = ['SNS', 'note', '日記', 'アプリ文言', '自己理解', '仕事', '未定'] as const
export const favoriteLevels = ['ふつう', '好き', 'かなり好き'] as const
export const statuses = ['拾っただけ', '育てたい', '使った', '保留'] as const
export const views = ['create', 'list', 'settings'] as const
export const favoriteRank: Record<string, number> = { 'かなり好き': 0, 好き: 1, ふつう: 2 }

export type View = (typeof views)[number]
export type SortMode = 'created' | 'updated' | 'favorite'

export type Fragment = {
  id: string
  text: string
  memo: string
  source: string
  category: string
  usage: string
  favoriteLevel: string
  status: string
  createdAt: string
  updatedAt: string
}

export type FragmentInput = Pick<Fragment, 'text' | 'memo' | 'source' | 'category' | 'usage' | 'favoriteLevel' | 'status'>

export type StoredData = {
  fragments: Fragment[]
}

export type ImportPreview = {
  fileName: string
  validFragments: Fragment[]
  readCount: number
  newCount: number
  duplicateCount: number
  errorCount: number
  warningCount: number
  errors: string[]
  warnings: string[]
}
