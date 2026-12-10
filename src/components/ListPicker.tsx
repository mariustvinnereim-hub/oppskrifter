import { useI18n } from '../i18n'
import type { ListOption } from '../lists'

export const NEW_LIST = '__new__'

/** Dropdown of all lists the user can use, labelled "Household · List", plus "New list…". */
export default function ListPicker({ lists, value, onChange, id, allowNone }: { lists: ListOption[]; value: string; onChange: (v: string) => void; id?: string; allowNone?: boolean }) {
  const { t } = useI18n()
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {allowNone && <option value="">{t.noDefault}</option>}
      {lists.map((l) => <option key={l.id} value={l.id}>{l.household_name} · {l.name}</option>)}
      <option value={NEW_LIST}>{t.newListOption}</option>
    </select>
  )
}
