import { Autocomplete } from '@base-ui/react/autocomplete'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { SearchIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'

import { useAppLocale } from '@/shared/lib/i18n'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/dialog'

export interface CommandPaletteItem {
  id: string
  label: string
  group?: string
  keywords?: readonly string[]
  icon?: LucideIcon
  shortcut?: string
  disabled?: boolean
  onSelect: () => void
}

interface CommandPaletteGroup {
  value: string
  items: CommandPaletteItem[]
}

export interface CommandPaletteProps {
  items: readonly CommandPaletteItem[]
  open?: boolean
  onOpenChange?: (open: boolean) => void
  enableShortcut?: boolean
  placeholder?: string
  emptyMessage?: string
}

export function CommandPalette({
  items,
  open: openProp,
  onOpenChange,
  enableShortcut = true,
  placeholder,
  emptyMessage,
}: CommandPaletteProps) {
  const { locale } = useAppLocale()
  const content = useIntlayer('shared-ui-command-palette')
  const [internalOpen, setInternalOpen] = useState(false)
  const [query, setQuery] = useState('')
  const { contains } = Autocomplete.useFilter({ locale })

  const open = openProp ?? internalOpen
  const setOpen = useCallback(
    (next: boolean) => {
      if (onOpenChange) {
        onOpenChange(next)
      } else {
        setInternalOpen(next)
      }
      if (!next) {
        setQuery('')
      }
    },
    [onOpenChange],
  )

  useEffect(() => {
    if (!enableShortcut) {
      return
    }
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(!open)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [enableShortcut, open, setOpen])

  const groups = useMemo<CommandPaletteGroup[]>(() => {
    const grouped = new Map<string, CommandPaletteItem[]>()
    for (const item of items) {
      if (item.disabled) {
        continue
      }
      const key = item.group ?? ''
      const list = grouped.get(key)
      if (list) {
        list.push(item)
      } else {
        grouped.set(key, [item])
      }
    }
    return Array.from(grouped.entries(), ([value, groupItems]) => ({
      value,
      items: groupItems,
    }))
  }, [items])

  const filterItem = useCallback(
    (item: CommandPaletteItem, currentQuery: string) => {
      const trimmed = currentQuery.trim()
      if (!trimmed) {
        return true
      }
      const searchable = [item.label, item.group ?? '', ...(item.keywords ?? [])].join(' ')
      return contains(searchable, trimmed)
    },
    [contains],
  )

  const selectItem = useCallback(
    (item: CommandPaletteItem) => {
      setOpen(false)
      item.onSelect()
    },
    [setOpen],
  )

  const inputPlaceholder = placeholder ?? content.placeholder.value

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
    >
      <DialogContent
        showCloseButton={false}
        className="max-w-[95vw] gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogTitle className="sr-only">{content.title}</DialogTitle>
        <DialogDescription className="sr-only">{content.description}</DialogDescription>

        <Autocomplete.Root
          inline
          open
          autoHighlight="always"
          items={groups}
          filter={filterItem}
          itemToStringValue={(item) => item.label}
          value={query}
          onValueChange={setQuery}
        >
          <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
            <SearchIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <Autocomplete.Input
              placeholder={inputPlaceholder}
              aria-label={inputPlaceholder}
              className="h-7 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />
            <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
              ESC
            </kbd>
          </div>

          <Autocomplete.Empty className="py-8 text-center text-sm text-muted-foreground empty:hidden">
            {emptyMessage ?? content.empty}
          </Autocomplete.Empty>

          <Autocomplete.List
            aria-label={content.title.value}
            className="max-h-80 overflow-y-auto p-1.5 empty:hidden"
          >
            {(group: CommandPaletteGroup) => (
              <Autocomplete.Group
                key={group.value || '__default__'}
                items={group.items}
                className="mb-1 last:mb-0"
              >
                {group.value && (
                  <Autocomplete.GroupLabel className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
                    {group.value}
                  </Autocomplete.GroupLabel>
                )}
                <Autocomplete.Collection>
                  {(item: CommandPaletteItem) => {
                    const Icon = item.icon
                    return (
                      <Autocomplete.Item
                        key={item.id}
                        value={item}
                        onClick={() => selectItem(item)}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-foreground transition-colors duration-100 outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                      >
                        {Icon && (
                          <Icon
                            aria-hidden="true"
                            className="size-4 shrink-0 text-muted-foreground"
                          />
                        )}
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {item.shortcut && (
                          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {item.shortcut}
                          </kbd>
                        )}
                      </Autocomplete.Item>
                    )
                  }}
                </Autocomplete.Collection>
              </Autocomplete.Group>
            )}
          </Autocomplete.List>
        </Autocomplete.Root>
      </DialogContent>
    </Dialog>
  )
}

export interface CommandPaletteTriggerProps {
  onClick: () => void
  className?: string
}

export function CommandPaletteTrigger({ onClick, className }: CommandPaletteTriggerProps) {
  const content = useIntlayer('shared-ui-command-palette')
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onClick}
      className={cn('gap-2 text-muted-foreground hover:text-foreground', className)}
    >
      <SearchIcon className="size-3.5" />
      <span className="hidden sm:inline">{content.triggerLabel}</span>
      <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
        ⌘K
      </kbd>
    </Button>
  )
}
