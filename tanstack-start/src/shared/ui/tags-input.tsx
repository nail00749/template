import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { XIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { cn } from '@/shared/lib/utils'
import { Badge } from '@/shared/ui/badge'

export interface TagsInputProps {
  value: readonly string[]
  onChange: (next: string[]) => void
  suggestions?: readonly string[]
  placeholder?: string
  allowCustom?: boolean
  maxTags?: number
  disabled?: boolean
  id?: string
  'aria-label'?: string
  className?: string
}

export function TagsInput({
  value,
  onChange,
  suggestions = [],
  placeholder,
  allowCustom = true,
  maxTags,
  disabled = false,
  id,
  'aria-label': ariaLabel,
  className,
}: TagsInputProps) {
  const content = useIntlayer('shared-ui-tags-input')
  const generatedId = useId()
  const inputId = id ?? generatedId
  const listboxId = `${inputId}-listbox`
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const atLimit = typeof maxTags === 'number' && value.length >= maxTags

  const filteredSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase()
    return suggestions.filter(
      (item) => !value.includes(item) && (q.length === 0 || item.toLowerCase().includes(q)),
    )
  }, [query, suggestions, value])

  const showSuggestions = open && !disabled && !atLimit && filteredSuggestions.length > 0
  const boundedActiveIndex =
    showSuggestions && activeIndex >= 0 && activeIndex < filteredSuggestions.length
      ? activeIndex
      : -1

  const addTag = (raw: string) => {
    const tag = raw.trim()
    if (!tag || disabled || atLimit || value.includes(tag)) {
      return
    }
    if (!allowCustom && !suggestions.includes(tag)) {
      return
    }
    onChange([...value, tag])
    setQuery('')
    setActiveIndex(-1)
  }

  const removeTag = (tag: string) => {
    if (disabled) {
      return
    }
    onChange(value.filter((item) => item !== tag))
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && filteredSuggestions.length > 0) {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((prev) => (prev + 1) % filteredSuggestions.length)
      return
    }

    if (event.key === 'ArrowUp' && filteredSuggestions.length > 0) {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((prev) => (prev <= 0 ? filteredSuggestions.length - 1 : prev - 1))
      return
    }

    if (event.key === 'Enter' || event.key === ',') {
      if (boundedActiveIndex >= 0 && filteredSuggestions[boundedActiveIndex]) {
        event.preventDefault()
        addTag(filteredSuggestions[boundedActiveIndex])
        return
      }
      if (query.trim().length > 0) {
        event.preventDefault()
        if (allowCustom) {
          addTag(query)
        } else if (filteredSuggestions[0]) {
          addTag(filteredSuggestions[0])
        }
      }
      return
    }

    if (event.key === 'Backspace' && query.length === 0 && value.length > 0) {
      event.preventDefault()
      removeTag(value[value.length - 1]!)
      return
    }

    if (event.key === 'Escape') {
      setOpen(false)
      setActiveIndex(-1)
    }
  }

  return (
    <div
      data-slot="tags-input"
      className={cn('relative w-full', className)}
    >
      <div
        className={cn(
          'flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-transparent px-2.5 py-1.5 text-sm shadow-xs transition-[color,box-shadow,border-color] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30',
          disabled && 'cursor-not-allowed opacity-50',
        )}
      >
        {value.map((tag) => (
          <Badge
            key={tag}
            variant="secondary"
            className="gap-1 pr-1 font-normal"
          >
            <span>{tag}</span>
            <button
              type="button"
              disabled={disabled}
              aria-label={`${content.removeTag.value}: ${tag}`}
              onClick={(event) => {
                event.stopPropagation()
                removeTag(tag)
              }}
              className="rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-muted-foreground/15 hover:text-foreground disabled:pointer-events-none"
            >
              <XIcon className="size-3" />
            </button>
          </Badge>
        ))}

        {!atLimit && (
          <input
            id={inputId}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showSuggestions}
            aria-controls={showSuggestions ? listboxId : undefined}
            aria-activedescendant={
              boundedActiveIndex >= 0 ? `${listboxId}-opt-${boundedActiveIndex}` : undefined
            }
            value={query}
            disabled={disabled}
            aria-label={ariaLabel ?? placeholder ?? content.placeholder.value}
            placeholder={
              value.length === 0 ? (placeholder ?? content.placeholder.value) : undefined
            }
            onFocus={() => setOpen(true)}
            onBlur={() => {
              window.setTimeout(() => {
                setOpen(false)
                setActiveIndex(-1)
              }, 120)
            }}
            onChange={(event) => {
              setQuery(event.target.value)
              setOpen(true)
              setActiveIndex(-1)
            }}
            onKeyDown={handleKeyDown}
            className="min-w-24 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        )}
      </div>

      {showSuggestions && (
        <div
          id={listboxId}
          role="listbox"
          data-slot="tags-input-suggestions"
          className="absolute z-40 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {filteredSuggestions.map((suggestion, index) => {
            const isActive = index === boundedActiveIndex
            return (
              <button
                key={suggestion}
                id={`${listboxId}-opt-${index}`}
                type="button"
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => {
                  event.preventDefault()
                  addTag(suggestion)
                }}
                className={cn(
                  'flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-sm transition-colors',
                  isActive
                    ? 'bg-accent text-accent-foreground'
                    : 'hover:bg-accent hover:text-accent-foreground',
                )}
              >
                {suggestion}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
