import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react'

const DATA_KEY = 'yuki-word-fragments-data'
const ACTIVE_VIEW_KEY = 'yuki-word-fragments-active-view'

const categories = ['広告', '本', '会話', 'SNS', '日記', 'note', 'アプリ設計', '仕事', '生活', 'その他'] as const
const usages = ['SNS', 'note', '日記', 'アプリ文言', '自己理解', '仕事', '未定'] as const
const favoriteLevels = ['ふつう', '好き', 'かなり好き'] as const
const statuses = ['拾っただけ', '育てたい', '使った', '保留'] as const
const views = ['create', 'list', 'settings'] as const
const favoriteRank: Record<string, number> = { 'かなり好き': 0, 好き: 1, ふつう: 2 }

type View = (typeof views)[number]
type SortMode = 'created' | 'updated' | 'favorite'

type Fragment = {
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

type FragmentInput = Pick<Fragment, 'text' | 'memo' | 'source' | 'category' | 'usage' | 'favoriteLevel' | 'status'>

type StoredData = {
  fragments: Fragment[]
}

type ImportPreview = {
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

const emptyInput = (): FragmentInput => ({
  text: '',
  memo: '',
  source: '',
  category: 'その他',
  usage: '未定',
  favoriteLevel: '好き',
  status: '拾っただけ',
})

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function localDateParts(date = new Date()) {
  return {
    year: date.getFullYear(),
    month: pad(date.getMonth() + 1),
    day: pad(date.getDate()),
    hour: pad(date.getHours()),
    minute: pad(date.getMinutes()),
    second: pad(date.getSeconds()),
  }
}

function toLocalIso(date = new Date()) {
  const parts = localDateParts(date)
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const absolute = Math.abs(offsetMinutes)
  const offsetHour = pad(Math.floor(absolute / 60))
  const offsetMinute = pad(absolute % 60)
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${sign}${offsetHour}:${offsetMinute}`
}

function localDateString(date = new Date()) {
  const parts = localDateParts(date)
  return `${parts.year}-${parts.month}-${parts.day}`
}

function localDateTimeLabel(date = new Date()) {
  const parts = localDateParts(date)
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`
}

function makeId() {
  const parts = localDateParts()
  const random = Math.random().toString(36).slice(2, 8)
  return `${parts.year}-${parts.month}-${parts.day}-${Date.now().toString(36)}-${random}`
}

function safeParseStorage(): StoredData {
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

function isUsableFragment(value: unknown): value is Fragment {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return typeof item.id === 'string' && typeof item.text === 'string' && item.text.trim() !== ''
}

function normalizeChoice(value: unknown, options: readonly string[], fallback: string) {
  return typeof value === 'string' && options.includes(value) ? value : fallback
}

function isKnownChoice(value: unknown, options: readonly string[]) {
  return typeof value === 'string' && options.includes(value)
}

function normalizeFragment(value: Record<string, unknown>): Fragment {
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

function isDuplicate(candidate: Fragment, existing: Fragment[]) {
  return existing.some(
    (item) =>
      item.id === candidate.id ||
      (item.text === candidate.text && item.memo === candidate.memo && item.createdAt === candidate.createdAt),
  )
}

function downloadText(fileName: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

function countBy(fragments: Fragment[], field: keyof Fragment, order: readonly string[]) {
  const counts = new Map<string, number>()
  fragments.forEach((fragment) => counts.set(String(fragment[field]), (counts.get(String(fragment[field])) ?? 0) + 1))
  return order.filter((label) => counts.has(label)).map((label) => `- ${label}：${counts.get(label)}件`)
}

function buildMarkdown(fragments: Fragment[]) {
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

function App() {
  const [fragments, setFragments] = useState<Fragment[]>(() => safeParseStorage().fragments)
  const [activeView, setActiveView] = useState<View>(() => {
    const saved = localStorage.getItem(ACTIVE_VIEW_KEY)
    return views.includes(saved as View) ? (saved as View) : 'create'
  })
  const [draft, setDraft] = useState<FragmentInput>(() => emptyInput())
  const [showDetails, setShowDetails] = useState(false)
  const [createMessage, setCreateMessage] = useState('')
  const [createError, setCreateError] = useState('')
  const [query, setQuery] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState({ category: 'すべて', usage: 'すべて', favoriteLevel: 'すべて', status: 'すべて' })
  const [sortMode, setSortMode] = useState<SortMode>('created')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<FragmentInput>(() => emptyInput())
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null)
  const [importMessage, setImportMessage] = useState('')

  useEffect(() => {
    localStorage.setItem(DATA_KEY, JSON.stringify({ fragments }))
  }, [fragments])

  useEffect(() => {
    localStorage.setItem(ACTIVE_VIEW_KEY, activeView)
  }, [activeView])

  const filteredFragments = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return [...fragments]
      .filter((fragment) => {
        const matchesKeyword =
          !keyword ||
          [fragment.text, fragment.memo, fragment.source].some((value) => value.toLowerCase().includes(keyword))
        const matchesFilters =
          (filters.category === 'すべて' || fragment.category === filters.category) &&
          (filters.usage === 'すべて' || fragment.usage === filters.usage) &&
          (filters.favoriteLevel === 'すべて' || fragment.favoriteLevel === filters.favoriteLevel) &&
          (filters.status === 'すべて' || fragment.status === filters.status)
        return matchesKeyword && matchesFilters
      })
      .sort((a, b) => {
        if (sortMode === 'updated') return b.updatedAt.localeCompare(a.updatedAt)
        if (sortMode === 'favorite') return (favoriteRank[a.favoriteLevel] ?? 9) - (favoriteRank[b.favoriteLevel] ?? 9)
        return b.createdAt.localeCompare(a.createdAt)
      })
  }, [filters, fragments, query, sortMode])

  function updateDraft(field: keyof FragmentInput, value: string) {
    setDraft((current) => ({ ...current, [field]: value }))
    setCreateError('')
    setCreateMessage('')
  }

  function saveFragment(event: FormEvent) {
    event.preventDefault()
    if (!draft.text.trim()) {
      setCreateError('言葉を入力してください')
      setCreateMessage('')
      return
    }

    const now = toLocalIso()
    const fragment: Fragment = {
      id: makeId(),
      text: draft.text.trim(),
      memo: draft.memo.trim(),
      source: draft.source.trim(),
      category: draft.category,
      usage: draft.usage,
      favoriteLevel: draft.favoriteLevel,
      status: draft.status,
      createdAt: now,
      updatedAt: now,
    }

    setFragments((current) => [fragment, ...current])
    setDraft(emptyInput())
    setShowDetails(false)
    setCreateError('')
    setCreateMessage('保存しました')
  }

  function beginEdit(fragment: Fragment) {
    setEditingId(fragment.id)
    setEditDraft({
      text: fragment.text,
      memo: fragment.memo,
      source: fragment.source,
      category: fragment.category,
      usage: fragment.usage,
      favoriteLevel: fragment.favoriteLevel,
      status: fragment.status,
    })
  }

  function saveEdit(id: string) {
    if (!editDraft.text.trim()) return
    setFragments((current) =>
      current.map((fragment) =>
        fragment.id === id
          ? {
              ...fragment,
              ...editDraft,
              text: editDraft.text.trim(),
              memo: editDraft.memo.trim(),
              source: editDraft.source.trim(),
              updatedAt: toLocalIso(),
            }
          : fragment,
      ),
    )
    setEditingId(null)
  }

  function deleteFragment(id: string) {
    if (window.confirm('この言葉を削除しますか？')) {
      setFragments((current) => current.filter((fragment) => fragment.id !== id))
    }
  }

  function exportJson() {
    downloadText(
      `word-fragments-backup-${localDateString()}.json`,
      JSON.stringify({ fragments }, null, 2),
      'application/json;charset=utf-8',
    )
  }

  function exportMarkdown() {
    downloadText(`word-fragments-export-${localDateString()}.md`, buildMarkdown(fragments), 'text/markdown;charset=utf-8')
  }

  function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setImportPreview(null)
    setImportMessage('')
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        if (!parsed || !Array.isArray(parsed.fragments)) {
          setImportPreview({
            fileName: file.name,
            validFragments: [],
            readCount: 0,
            newCount: 0,
            duplicateCount: 0,
            errorCount: 1,
            warningCount: 0,
            errors: ['fragments が配列ではありません。'],
            warnings: [],
          })
          return
        }
        setImportPreview(createImportPreview(file.name, parsed.fragments, fragments))
      } catch {
        setImportPreview({
          fileName: file.name,
          validFragments: [],
          readCount: 0,
          newCount: 0,
          duplicateCount: 0,
          errorCount: 1,
          warningCount: 0,
          errors: ['JSONとして読み込めませんでした。'],
          warnings: [],
        })
      }
    }
    reader.readAsText(file)
    event.target.value = ''
  }

  function runImport() {
    if (!importPreview) return
    setFragments((current) => [...importPreview.validFragments, ...current])
    setImportMessage(
      `インポートしました。\n新規追加：${importPreview.newCount}件\n重複：${importPreview.duplicateCount}件\nエラー：${importPreview.errorCount}件\n警告：${importPreview.warningCount}件`,
    )
    setImportPreview(null)
  }

  return (
    <div className="appShell">
      <main className="content">
        {activeView === 'create' && (
          <section className="screen createScreen">
            <header className="screenHeader">
              <h1>言葉のかけら</h1>
              <p>見つけた言葉を、忘れる前に残す。</p>
            </header>

            <form className="formStack" onSubmit={saveFragment}>
              <label className="field">
                <span>言葉</span>
                <textarea
                  className="wordInput"
                  value={draft.text}
                  onChange={(event) => updateDraft('text', event.target.value)}
                  placeholder="見つけた言葉・思いついた表現"
                  rows={4}
                />
              </label>

              <label className="field">
                <span>メモ</span>
                <textarea
                  value={draft.memo}
                  onChange={(event) => updateDraft('memo', event.target.value)}
                  placeholder="その時の感情、刺さった理由、使えそうな場面など"
                  rows={5}
                />
              </label>

              {createError && <p className="message error">{createError}</p>}
              {createMessage && <p className="message success">{createMessage}</p>}

              <button className="primaryButton" type="submit">
                保存する
              </button>

              <button className="secondaryButton" type="button" onClick={() => setShowDetails((current) => !current)}>
                {showDetails ? '詳細を閉じる' : '詳細を開く'}
              </button>

              {showDetails && (
                <div className="detailsPanel">
                  <label className="field">
                    <span>出会った場所</span>
                    <input
                      value={draft.source}
                      onChange={(event) => updateDraft('source', event.target.value)}
                      placeholder="駅広告、本、会話、SNS、自分の思いつき など"
                    />
                  </label>
                  <SelectField label="カテゴリ" value={draft.category} options={categories} onChange={(value) => updateDraft('category', value)} />
                  <SelectField label="使い道" value={draft.usage} options={usages} onChange={(value) => updateDraft('usage', value)} />
                  <SelectField
                    label="好き度"
                    value={draft.favoriteLevel}
                    options={favoriteLevels}
                    onChange={(value) => updateDraft('favoriteLevel', value)}
                  />
                  <SelectField label="状態" value={draft.status} options={statuses} onChange={(value) => updateDraft('status', value)} />
                  <button className="primaryButton" type="submit">
                    保存する
                  </button>
                </div>
              )}
            </form>
          </section>
        )}

        {activeView === 'list' && (
          <section className="screen">
            <header className="screenHeader">
              <h1>一覧</h1>
              <p>拾った言葉を見返す。</p>
            </header>

            <div className="toolBlock">
              <input
                className="searchInput"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="言葉・メモ・出会った場所で検索"
              />
              <div className="toolbar">
                <button className="secondaryButton compact" type="button" onClick={() => setShowFilters((current) => !current)}>
                  {showFilters ? '絞り込みを閉じる' : '絞り込みを開く'}
                </button>
                <label className="sortField">
                  <span>並び替え</span>
                  <select value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)}>
                    <option value="created">新しい順</option>
                    <option value="updated">更新順</option>
                    <option value="favorite">好き度順</option>
                  </select>
                </label>
              </div>

              {showFilters && (
                <div className="filterGrid">
                  <FilterField label="カテゴリ" value={filters.category} options={categories} onChange={(value) => setFilters((current) => ({ ...current, category: value }))} />
                  <FilterField label="使い道" value={filters.usage} options={usages} onChange={(value) => setFilters((current) => ({ ...current, usage: value }))} />
                  <FilterField
                    label="好き度"
                    value={filters.favoriteLevel}
                    options={favoriteLevels}
                    onChange={(value) => setFilters((current) => ({ ...current, favoriteLevel: value }))}
                  />
                  <FilterField label="状態" value={filters.status} options={statuses} onChange={(value) => setFilters((current) => ({ ...current, status: value }))} />
                </div>
              )}
            </div>

            {fragments.length === 0 ? (
              <EmptyState text="保存した言葉はまだありません。" subText="追加画面から、見つけた言葉を残してみましょう。" />
            ) : filteredFragments.length === 0 ? (
              <EmptyState text="条件に合う言葉はありません。" subText="検索語や絞り込みを変えてみてください。" />
            ) : (
              <div className="cardList">
                {filteredFragments.map((fragment) => (
                  <article className="fragmentCard" key={fragment.id}>
                    {editingId === fragment.id ? (
                      <EditForm
                        draft={editDraft}
                        onChange={(field, value) => setEditDraft((current) => ({ ...current, [field]: value }))}
                        onSave={() => saveEdit(fragment.id)}
                        onCancel={() => setEditingId(null)}
                      />
                    ) : (
                      <>
                        <h2>{fragment.text}</h2>
                        {fragment.memo && <p className="memoPreview">{fragment.memo}</p>}
                        <div className="chipRow">
                          <span className="chip">{fragment.category}</span>
                          <span className="chip">{fragment.usage}</span>
                          <span className="chip strong">{fragment.favoriteLevel}</span>
                          <span className="chip muted">{fragment.status}</span>
                        </div>
                        <div className="metaLine">
                          <span>{fragment.source || '出会った場所なし'}</span>
                          <span>作成日：{fragment.createdAt}</span>
                        </div>
                        <div className="cardActions">
                          <button className="secondaryButton compact" type="button" onClick={() => beginEdit(fragment)}>
                            編集
                          </button>
                          <button className="dangerButton compact" type="button" onClick={() => deleteFragment(fragment.id)}>
                            削除
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeView === 'settings' && (
          <section className="screen">
            <header className="screenHeader">
              <h1>設定</h1>
              <p>データのバックアップ、追加インポート、Markdown出力を行います。</p>
            </header>

            <div className="settingsStack">
              <section className="settingsBlock">
                <h2>JSONエクスポート</h2>
                <p>バックアップ、復元、端末移行、データ合流用の形式です。</p>
                <button className="primaryButton" type="button" onClick={exportJson}>
                  JSONを書き出す
                </button>
              </section>

              <section className="settingsBlock">
                <h2>JSONインポート</h2>
                <p>全上書きではなく、新規データだけを追加します。</p>
                <label className="filePicker">
                  JSONファイルを選択
                  <input type="file" accept="application/json,.json" onChange={handleImportFile} />
                </label>

                {importPreview && (
                  <div className="previewBox">
                    <h3>インポート前プレビュー</h3>
                    <p>ファイル：{importPreview.fileName}</p>
                    <dl className="statsGrid">
                      <div><dt>読み込み件数</dt><dd>{importPreview.readCount}件</dd></div>
                      <div><dt>新規追加件数</dt><dd>{importPreview.newCount}件</dd></div>
                      <div><dt>重複件数</dt><dd>{importPreview.duplicateCount}件</dd></div>
                      <div><dt>エラー件数</dt><dd>{importPreview.errorCount}件</dd></div>
                      <div><dt>警告件数</dt><dd>{importPreview.warningCount}件</dd></div>
                    </dl>
                    {importPreview.errors.length > 0 && <PreviewList title="エラー" items={importPreview.errors} />}
                    {importPreview.warnings.length > 0 && <PreviewList title="警告" items={importPreview.warnings} />}
                    <div className="cardActions">
                      <button className="primaryButton compact" type="button" onClick={runImport} disabled={importPreview.newCount === 0}>
                        新規データだけ追加する
                      </button>
                      <button className="secondaryButton compact" type="button" onClick={() => setImportPreview(null)}>
                        キャンセル
                      </button>
                    </div>
                  </div>
                )}

                {importMessage && <p className="message success multiline">{importMessage}</p>}
              </section>

              <section className="settingsBlock">
                <h2>Markdownエクスポート</h2>
                <p>人間とAIが読みやすい分析用形式です。アプリに戻すための形式ではありません。</p>
                <button className="primaryButton" type="button" onClick={exportMarkdown}>
                  Markdownを書き出す
                </button>
              </section>

              <section className="settingsBlock">
                <h2>保存キー</h2>
                <div className="keyList">
                  <p><span>言葉データ</span><code>{DATA_KEY}</code></p>
                  <p><span>最後に開いていた画面</span><code>{ACTIVE_VIEW_KEY}</code></p>
                </div>
              </section>

              <section className="settingsBlock caution">
                <h2>注意事項</h2>
                <p>JSONバックアップやMarkdown出力には、保存した言葉やメモが含まれます。GitHub、SNS、publicフォルダ、他人と共有するDriveフォルダには置かないでください。</p>
                <ul>
                  <li>パスワード</li>
                  <li>APIキー</li>
                  <li>住所の詳細</li>
                  <li>会社の機密情報</li>
                  <li>他人の個人情報</li>
                  <li>非公開の会話内容を詳しく再現したもの</li>
                  <li>漏れると強く困る内容</li>
                </ul>
              </section>
            </div>
          </section>
        )}
      </main>

      <nav className="bottomNav" aria-label="画面切り替え">
        <NavButton active={activeView === 'create'} label="追加" onClick={() => setActiveView('create')} />
        <NavButton active={activeView === 'list'} label="一覧" onClick={() => setActiveView('list')} />
        <NavButton active={activeView === 'settings'} label="設定" onClick={() => setActiveView('settings')} />
      </nav>
    </div>
  )
}

function createImportPreview(fileName: string, rawFragments: unknown[], existing: Fragment[]): ImportPreview {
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

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: readonly string[]
  onChange: (value: string) => void
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  )
}

function FilterField(props: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) {
  return <SelectField {...props} options={['すべて', ...props.options]} />
}

function EditForm({
  draft,
  onChange,
  onSave,
  onCancel,
}: {
  draft: FragmentInput
  onChange: (field: keyof FragmentInput, value: string) => void
  onSave: () => void
  onCancel: () => void
}) {
  return (
    <div className="editForm">
      <label className="field">
        <span>言葉</span>
        <textarea value={draft.text} onChange={(event) => onChange('text', event.target.value)} rows={3} />
      </label>
      <label className="field">
        <span>メモ</span>
        <textarea value={draft.memo} onChange={(event) => onChange('memo', event.target.value)} rows={4} />
      </label>
      <label className="field">
        <span>出会った場所</span>
        <input value={draft.source} onChange={(event) => onChange('source', event.target.value)} />
      </label>
      <div className="filterGrid">
        <SelectField label="カテゴリ" value={draft.category} options={categories} onChange={(value) => onChange('category', value)} />
        <SelectField label="使い道" value={draft.usage} options={usages} onChange={(value) => onChange('usage', value)} />
        <SelectField label="好き度" value={draft.favoriteLevel} options={favoriteLevels} onChange={(value) => onChange('favoriteLevel', value)} />
        <SelectField label="状態" value={draft.status} options={statuses} onChange={(value) => onChange('status', value)} />
      </div>
      <div className="cardActions">
        <button className="primaryButton compact" type="button" onClick={onSave} disabled={!draft.text.trim()}>
          編集を保存
        </button>
        <button className="secondaryButton compact" type="button" onClick={onCancel}>
          キャンセル
        </button>
      </div>
    </div>
  )
}

function EmptyState({ text, subText }: { text: string; subText: string }) {
  return (
    <div className="emptyState">
      <p>{text}</p>
      <span>{subText}</span>
    </div>
  )
}

function PreviewList({ title, items }: { title: string; items: string[] }) {
  return (
    <details className="previewList">
      <summary>{title}を確認する</summary>
      <ul>
        {items.slice(0, 20).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {items.length > 20 && <p>ほか {items.length - 20} 件</p>}
    </details>
  )
}

function NavButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button className={active ? 'navButton active' : 'navButton'} type="button" onClick={onClick}>
      {label}
    </button>
  )
}

export default App
