import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChevronDownIcon } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './accordion'
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './breadcrumb'
import { Button } from './button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './collapsible'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from './pagination'
import { ScrollArea } from './scroll-area'
import { Separator } from './separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs'
import { Typography } from './Typography'

const meta = {
  title: 'Navigation & Layout/Tabs, Breadcrumb, Accordion & Typography',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const TabsAndBreadcrumb: Story = {
  render: () => (
    <div className="grid max-w-2xl gap-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="#home">Панель</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbEllipsis />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href="#templates">Шаблоны</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Corporate Q4 Deck</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Обзор</TabsTrigger>
          <TabsTrigger value="access">ABAC-права</TabsTrigger>
          <TabsTrigger value="history">История</TabsTrigger>
        </TabsList>
        <TabsContent
          value="overview"
          className="rounded-lg border border-border p-4 text-sm text-muted-foreground"
        >
          Основные метаданные шаблона, счётчик слайдов и превью обложки.
        </TabsContent>
        <TabsContent
          value="access"
          className="rounded-lg border border-border p-4 text-sm text-muted-foreground"
        >
          Правила доступа по атрибутам пользователя и отдела с SSR-гидратацией.
        </TabsContent>
        <TabsContent
          value="history"
          className="rounded-lg border border-border p-4 text-sm text-muted-foreground"
        >
          Ленивый аудит-лог изменений с курсорной пагинацией.
        </TabsContent>
      </Tabs>
    </div>
  ),
}

export const InteractivePagination: Story = {
  render: function PaginationDemo() {
    const [page, setPage] = useState(2)
    const total = 6

    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          Текущая страница: <span className="font-medium text-foreground">{page}</span> из {total}
        </p>
        <Pagination className="mx-0 w-fit">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#prev"
                onClick={(event) => {
                  event.preventDefault()
                  setPage((p) => Math.max(1, p - 1))
                }}
              />
            </PaginationItem>
            {[1, 2, 3, 4].map((num) => (
              <PaginationItem key={num}>
                <PaginationLink
                  href={`#page-${num}`}
                  isActive={page === num}
                  onClick={(event) => {
                    event.preventDefault()
                    setPage(num)
                  }}
                >
                  {num}
                </PaginationLink>
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
            <PaginationItem>
              <PaginationLink
                href="#page-6"
                isActive={page === 6}
                onClick={(event) => {
                  event.preventDefault()
                  setPage(6)
                }}
              >
                6
              </PaginationLink>
            </PaginationItem>
            <PaginationItem>
              <PaginationNext
                href="#next"
                onClick={(event) => {
                  event.preventDefault()
                  setPage((p) => Math.min(total, p + 1))
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    )
  },
}

export const AccordionAndCollapsible: Story = {
  render: function AccordionDemo() {
    const [open, setOpen] = useState(true)

    return (
      <div className="grid max-w-xl gap-6">
        <Accordion defaultValue={['abac']}>
          <AccordionItem value="abac">
            <AccordionTrigger>Как работает SSR ABAC?</AccordionTrigger>
            <AccordionContent>
              Политики вычисляются на сервере, гидрируются через `__root` и доступны синхронно на
              клиенте без мигания интерфейса.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="locks">
            <AccordionTrigger>Как защищается одновременная запись?</AccordionTrigger>
            <AccordionContent>
              WebSocket + Redis lock-сервер удерживает TTL-блокировку с heartbeat и рассылает
              статусы всем вкладкам через Pub/Sub.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="temporal">
            <AccordionTrigger>Зачем нужен Temporal API?</AccordionTrigger>
            <AccordionContent>
              Избавляет от сдвигов таймзон у календарных дат `PlainDate` и автоматически подключает
              `temporal-polyfill` в браузерах без нативной поддержки.
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        <Collapsible
          open={open}
          onOpenChange={setOpen}
          className="rounded-xl border border-border p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Дополнительные параметры (Collapsible)</span>
            <CollapsibleTrigger
              render={
                <Button
                  size="xs"
                  variant="ghost"
                >
                  <span>{open ? 'Свернуть' : 'Развернуть'}</span>
                  <ChevronDownIcon
                    className={`size-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                  />
                </Button>
              }
            />
          </div>
          <CollapsibleContent className="pt-3 text-sm text-muted-foreground">
            Скрываемый блок контента с плавным раскрытием на базе `@base-ui/react/collapsible`.
          </CollapsibleContent>
        </Collapsible>
      </div>
    )
  },
}

export const CardsScrollAreaAndTypography: Story = {
  render: () => (
    <div className="grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Шкала Typography</CardTitle>
          <CardDescription>Типографическая иерархия из `Typography.tsx`</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Typography variant="hxxl">Заголовок hxxl (4xl)</Typography>
          <Typography variant="hxl">Заголовок hxl (3xl)</Typography>
          <Typography variant="hl">Заголовок hl (2xl)</Typography>
          <Typography variant="hm">Подзаголовок hm (xl)</Typography>
          <Typography variant="hs">Секция hs (lg)</Typography>
          <Separator className="my-2" />
          <Typography variant="body">Основной текст body (base) для описаний и форм.</Typography>
          <Typography
            variant="body-s"
            className="text-muted-foreground"
          >
            Вторичный текст body-s (sm) для подсказок и метаданных.
          </Typography>
          <Typography
            variant="text-xxs"
            className="text-muted-foreground"
          >
            Микроподпись text-xxs (xs) для бейджей и счётчиков.
          </Typography>
        </CardContent>
        <CardFooter className="justify-between border-t pt-4">
          <span className="text-xs text-muted-foreground">ScrollArea ниже →</span>
        </CardFooter>
      </Card>

      <ScrollArea className="h-44 rounded-xl border border-border p-4">
        <div className="space-y-2.5 text-sm">
          {Array.from({ length: 12 }, (_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between border-b border-border/60 pb-2 last:border-0"
            >
              <span>Событие пайплайна #{idx + 101}</span>
              <span className="font-mono text-xs text-muted-foreground">12:{10 + idx}</span>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  ),
}
