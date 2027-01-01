import { expect, test } from '@playwright/test'

const API_PORT = Number(process.env.E2E_API_PORT ?? 4174)
const API_URL = process.env.E2E_API_URL ?? `http://localhost:${API_PORT}`

test.describe('Effect E2E API flow', () => {
  test.beforeEach(async ({ request }) => {
    const resetResponse = await request.post(`${API_URL}/api/v1/e2e/reset`)
    expect(resetResponse.ok()).toBe(true)
  })

  test('serves /health and valid OpenAPI 3.1 spec on /openapi.json', async ({ request }) => {
    const healthResponse = await request.get(`${API_URL}/health`)
    expect(healthResponse.status()).toBe(200)
    await expect(healthResponse.json()).resolves.toEqual({ ok: true })

    const openApiResponse = await request.get(`${API_URL}/openapi.json`)
    expect(openApiResponse.status()).toBe(200)
    const spec = (await openApiResponse.json()) as {
      openapi: string
      paths: Record<string, unknown>
      components?: { schemas?: Record<string, unknown> }
    }
    expect(spec.openapi).toBe('3.1.0')
    expect(spec.paths['/api/v1/auth/me']).toBeDefined()
    expect(spec.paths['/api/v1/admin/templates']).toBeDefined()
    expect(spec.components?.schemas?.TemplateListResponse).toBeDefined()
    expect(spec.components?.schemas?.AuthMeResponse).toBeDefined()
  })

  test('redirects unauthenticated user from /templates to /login via real 401 response', async ({
    page,
  }) => {
    const errors: Array<string> = []
    page.on('pageerror', (error) => errors.push(error.message))

    await page.goto('/templates')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('button', { name: /корпоративный|corporate/i })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('loads real templates via SSR and CSR after authentication without pageerror', async ({
    page,
    request,
    baseURL,
  }) => {
    const errors: Array<string> = []
    page.on('pageerror', (error) => errors.push(error.message))

    // Unauthenticated admin API requests must fail with 401
    const unauthTemplatesResponse = await request.get(`${API_URL}/api/v1/admin/templates`)
    expect(unauthTemplatesResponse.status()).toBe(401)

    const loginResponse = await page.request.post(`${API_URL}/api/v1/auth/login`)
    expect(loginResponse.status()).toBe(200)
    await expect(loginResponse.json()).resolves.toEqual({
      user: {
        id: 'e2e',
        email: 'e2e@example.com',
        name: 'E2E Admin',
        roles: ['admin'],
      },
    })

    const appOrigin = new URL(baseURL ?? 'http://localhost:4173')
    await page.context().addCookies([
      {
        name: 'session',
        value: 'e2e-session',
        domain: appOrigin.hostname,
        path: '/',
        sameSite: 'Lax',
      },
    ])

    await page.goto('/templates')
    await expect(page).toHaveURL(/\/templates$/)

    await expect(page.getByText('Корпоративный шаблон 2026')).toBeVisible()
    await expect(page.getByText('Юридическая справка')).toBeVisible()
    await expect(page.getByText('Отчёт для совета директоров')).toBeVisible()

    // Trigger a real browser CSR request to /api/v1/admin/templates with the session cookie
    const csrTemplatesResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/admin/templates') &&
        response.url().includes('limit=25') &&
        response.request().method() === 'GET',
    )
    await page.getByRole('combobox', { name: /строк|rows/i }).click()
    await page.getByRole('option', { name: '25' }).click()
    const csrTemplatesResponse = await csrTemplatesResponsePromise
    expect(csrTemplatesResponse.status()).toBe(200)
    await expect(page.getByText('Корпоративный шаблон 2026')).toBeVisible()

    // Verify CSR fetch without cookies returns 401 on /api/v1/admin/templates
    const csrUnauthStatus = await page.evaluate(async (apiUrl) => {
      const response = await fetch(`${apiUrl}/api/v1/admin/templates`, {
        credentials: 'omit',
      })
      return response.status
    }, API_URL)
    expect(csrUnauthStatus).toBe(401)

    expect(errors).toEqual([])
  })
})
