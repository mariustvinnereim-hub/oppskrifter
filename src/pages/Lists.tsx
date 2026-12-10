import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { myLists, type ListOption } from '../lists'
import NewListForm from '../components/NewListForm'

/** The Shopping page: opens the default list (or the first one), or offers to create one. */
export default function Lists() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const [lists, setLists] = useState<ListOption[] | null>(null)
  const [created, setCreated] = useState('')

  useEffect(() => {
    myLists().then(setLists)
  }, [])

  if (created) return <Navigate to={`/lists/${created}`} replace />
  if (lists === null) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  const target = [profile?.default_list_id, localStorage.getItem('lastList')].find((id) => id && lists.some((l) => l.id === id)) ?? lists[0]?.id
  if (target) return <Navigate to={`/lists/${target}`} replace />

  return (
    <main className="page narrow stack">
      <h1>{t.lists}</h1>
      <p className="muted">{t.noLists}</p>
      <NewListForm onCreated={setCreated} />
    </main>
  )
}
