'use client'

import { SearchField } from '@/components/molecules/search-field'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

type ConversationSearchProps = {
  query: string
}

/**
 * Searches conversations by contact name or phone. The query lives in the
 * URL, so the server re-renders the results.
 *
 * @param props - Query currently applied to the list.
 * @param props.query - Search text from the URL.
 */
export function ConversationSearch({
  query,
}: ConversationSearchProps): React.JSX.Element {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [value, setValue] = useState(query)
  const [synced, setSynced] = useState(query)

  if (query !== synced) {
    setSynced(query)
    setValue(query)
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const trimmed = value.trim()
      if (trimmed === query) return
      const params = new URLSearchParams(searchParams.toString())
      params.set('tab', 'conversaciones')
      if (trimmed) params.set('q', trimmed)
      else params.delete('q')
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    }, 300)
    return (): void => window.clearTimeout(timeout)
  }, [pathname, query, router, searchParams, value])

  return (
    <SearchField
      id="conversation-search"
      label="Buscar conversación"
      onChange={setValue}
      placeholder="Nombre o teléfono…"
      value={value}
    />
  )
}
