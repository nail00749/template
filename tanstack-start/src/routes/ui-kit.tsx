import { createFileRoute } from '@tanstack/react-router'
import { UiKitPage } from '@/pages/ui-kit'

export const Route = createFileRoute('/ui-kit')({
  staticData: { titleKey: 'uiKit' },
  component: UiKitPage,
})
