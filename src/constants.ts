import type { FragmentInput } from './types'

export const DATA_KEY = 'yuki-word-fragments-data'
export const ACTIVE_VIEW_KEY = 'yuki-word-fragments-active-view'

export const emptyInput = (): FragmentInput => ({
  text: '',
  memo: '',
  source: '',
  category: 'その他',
  usage: '未定',
  favoriteLevel: '好き',
  status: '拾っただけ',
})
