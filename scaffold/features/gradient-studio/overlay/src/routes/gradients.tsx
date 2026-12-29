import { createFileRoute } from '@tanstack/react-router'
import { GradientsPage } from '@/pages/gradients'

export const Route = createFileRoute('/gradients')({
  component: GradientsPage,
})
