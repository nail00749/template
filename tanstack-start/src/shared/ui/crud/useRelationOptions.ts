import { useEffect, useMemo, useRef, useState } from 'react'
import type { CrudRelationConfig, CrudRelationOption } from './schema-introspect'

const DEBOUNCE_MS = 200

export function useRelationOptions(relation: CrudRelationConfig, query: string) {
  const [asyncOptions, setAsyncOptions] = useState<readonly CrudRelationOption[]>(
    relation.options ?? [],
  )
  const [isLoading, setIsLoading] = useState(false)
  const loaderRef = useRef(relation.loadOptions)
  const hasLoader = Boolean(relation.loadOptions)

  useEffect(() => {
    loaderRef.current = relation.loadOptions
  }, [relation.loadOptions])

  useEffect(() => {
    if (!hasLoader) {
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      const loader = loaderRef.current
      if (!loader || cancelled) {
        return
      }
      setIsLoading(true)
      void Promise.resolve()
        .then(() => loader(query))
        .then((loaded) => {
          if (!cancelled) {
            setAsyncOptions(loaded)
          }
        })
        .catch(() => {
          if (!cancelled) {
            setAsyncOptions([])
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsLoading(false)
          }
        })
    }, DEBOUNCE_MS)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [hasLoader, query])

  const options = useMemo(
    () => (hasLoader ? asyncOptions : (relation.options ?? [])),
    [asyncOptions, hasLoader, relation.options],
  )

  return { options, isLoading }
}
