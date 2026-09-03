import { categories, favoriteLevels, statuses, usages } from './types'
import type { FragmentInput } from './types'

export function SelectField({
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

export function FilterField(props: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) {
  return <SelectField {...props} options={['すべて', ...props.options]} />
}

export function EditForm({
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

export function EmptyState({ text, subText }: { text: string; subText: string }) {
  return (
    <div className="emptyState">
      <p>{text}</p>
      <span>{subText}</span>
    </div>
  )
}

export function PreviewList({ title, items }: { title: string; items: string[] }) {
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

export function NavButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button className={active ? 'navButton active' : 'navButton'} type="button" onClick={onClick}>
      {label}
    </button>
  )
}
