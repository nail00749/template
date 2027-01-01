import { useMemo, useState } from 'react'
import { useIntlayer } from 'react-intlayer'
import { AbacGuard, AbacProvider, type AbacSnapshot } from '@/shared/lib/abac'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Kbd, KbdGroup } from '@/shared/ui/kbd'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from '@/shared/ui/number-field'
import { StatusBadge } from '@/shared/ui/status-badge'
import { Switch } from '@/shared/ui/switch'
import { TagsInput } from '@/shared/ui/tags-input'

export function UiKitInputsAbacSection() {
  const content = useIntlayer('ui-kit-page')
  const [slideLimit, setSlideLimit] = useState<number | null>(24)
  const [tags, setTags] = useState<string[]>(['Legal', 'Q4'])
  const [abacDepartment, setAbacDepartment] = useState<'legal' | 'finance'>('legal')
  const [abacLocked, setAbacLocked] = useState(false)

  const demoAbacSnapshot = useMemo<AbacSnapshot>(
    () => ({
      subject: {
        id: 'user-1',
        roles: ['editor'],
        attributes: { department: abacDepartment },
      },
      rules: [
        {
          id: 'allow-read-templates',
          effect: 'allow',
          actions: ['read'],
          resources: ['template'],
        },
        {
          id: 'allow-same-department-write',
          effect: 'allow',
          actions: ['update', 'delete'],
          resources: ['template'],
          resourceWhen: {
            department: { $ref: 'subject.department' },
          },
        },
        {
          id: 'deny-locked-delete',
          effect: 'deny',
          actions: ['delete'],
          resources: ['template'],
          resourceWhen: { locked: true },
          reason: 'Заблокированный шаблон нельзя удалить',
        },
      ],
    }),
    [abacDepartment],
  )

  const demoTemplateAttributes = useMemo(
    () => ({ department: 'legal', locked: abacLocked }),
    [abacLocked],
  )

  return (
    <section className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{content.sectionInputs}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <NumberField
            value={slideLimit}
            min={1}
            max={120}
            step={1}
            onValueChange={(value) => setSlideLimit(value)}
          >
            <NumberFieldScrubArea>
              <span className="text-xs font-medium text-muted-foreground">
                {content.numberFieldLabel}
              </span>
            </NumberFieldScrubArea>
            <NumberFieldGroup className="max-w-52">
              <NumberFieldDecrement />
              <NumberFieldInput />
              <NumberFieldIncrement />
            </NumberFieldGroup>
          </NumberField>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{content.tagsLabel}</span>
            <TagsInput
              value={tags}
              onChange={setTags}
              suggestions={['Legal', 'Finance', 'Executive', 'Q4', 'Compliance', 'Marketing']}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                tone="success"
                pulse
              >
                Active
              </StatusBadge>
              <StatusBadge tone="warning">Pending</StatusBadge>
              <StatusBadge tone="error">Blocked</StatusBadge>
              <StatusBadge tone="info">Syncing</StatusBadge>
              <StatusBadge tone="neutral">Archived</StatusBadge>
            </div>

            <KbdGroup>
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
            </KbdGroup>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{content.sectionAbac}</CardTitle>
          <CardDescription>{content.abacSubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={abacDepartment === 'legal' ? 'default' : 'outline'}
              onClick={() => setAbacDepartment('legal')}
            >
              User dept: legal
            </Button>
            <Button
              type="button"
              size="sm"
              variant={abacDepartment === 'finance' ? 'default' : 'outline'}
              onClick={() => setAbacDepartment('finance')}
            >
              User dept: finance
            </Button>
            <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
              <span>doc.locked</span>
              <Switch
                checked={abacLocked}
                onCheckedChange={(checked) => setAbacLocked(Boolean(checked))}
                aria-label="Toggle document locked attribute"
              />
            </div>
          </div>

          <AbacProvider snapshot={demoAbacSnapshot}>
            <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-3">
              <AbacGuard
                action="update"
                resource="template"
                resourceAttributes={demoTemplateAttributes}
                fallback={<StatusBadge tone="error">update: denied (dept mismatch)</StatusBadge>}
              >
                <StatusBadge tone="success">update: allowed</StatusBadge>
              </AbacGuard>

              <AbacGuard
                action="delete"
                resource="template"
                resourceAttributes={demoTemplateAttributes}
              >
                {(decision) =>
                  decision.allowed ? (
                    <StatusBadge tone="success">delete: allowed</StatusBadge>
                  ) : (
                    <StatusBadge tone="error">
                      delete: denied{decision.reason ? ` (${decision.reason})` : ''}
                    </StatusBadge>
                  )
                }
              </AbacGuard>
            </div>
          </AbacProvider>
        </CardContent>
      </Card>
    </section>
  )
}
