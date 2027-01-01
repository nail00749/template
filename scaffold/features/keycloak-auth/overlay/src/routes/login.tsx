import { createFileRoute, redirect } from '@tanstack/react-router'
import { Effect, Option, Schema, SchemaTransformation } from 'effect'
import { meQueryOptions } from '@/entities/session'
import { LoginPage } from '@/pages/login'
import { consumePostLoginRedirect, normalizePostLoginRedirect } from '@/shared/auth'

const redirectSearchField = Schema.UndefinedOr(Schema.String).pipe(
  Schema.catchDecoding(() => Effect.succeed(Option.some(undefined))),
  Schema.decodeTo(
    Schema.UndefinedOr(Schema.String),
    SchemaTransformation.transform({
      decode: (value) => normalizePostLoginRedirect(value),
      encode: (value) => value,
    }),
  ),
)

const loginSearchSchema = Schema.toStandardSchemaV1(
  Schema.Struct({
    redirect: Schema.optional(redirectSearchField),
  }),
)

export const Route = createFileRoute('/login')({
  head: () => ({ meta: [{ title: 'Вход — Admin Panel' }] }),
  validateSearch: loginSearchSchema,
  beforeLoad: async ({ context, search }) => {
    const auth = await context.queryClient.fetchQuery({
      ...meQueryOptions(),
      staleTime: 0,
    })

    if (auth.user) {
      const storedReturnTo = await consumePostLoginRedirect()
      const returnTo = search.redirect ?? storedReturnTo

      if (returnTo) {
        throw redirect({ href: returnTo, replace: true })
      }
      throw redirect({ to: '/', replace: true })
    }
  },
  component: LoginRoute,
})

function LoginRoute() {
  const { redirect: returnTo } = Route.useSearch()

  return <LoginPage returnTo={returnTo} />
}
