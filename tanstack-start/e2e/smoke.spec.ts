import { expect, test } from '@playwright/test'

test.describe('Template frontend smoke', () => {
  test('renders login page, switches theme and locale without console errors', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))

    await page.route('**/api/v1/auth/me', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Unauthorized' }),
      }),
    )

    await page.goto('/login')
    await expect(page.getByRole('button', { name: /корпоративный|corporate/i })).toBeVisible()

    // Toggle dark theme and verify class on <html>
    const themeToggle = page.getByRole('switch', { name: /светлая тема|light theme/i })
    await themeToggle.click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    await expect
      .poll(
        async () =>
          (await page.context().cookies()).find(({ name }) => name === 'APP_THEME')?.value,
      )
      .toBe('dark')
    const response = await page.reload()
    expect(await response?.text()).toMatch(/<html[^>]+class="dark"/)
    await expect(themeToggle).toBeEnabled()
    await expect(themeToggle).not.toBeChecked()

    // Switch locale via Base UI Select and verify dropdown renders cleanly
    const localeSelect = page.getByRole('combobox')
    await localeSelect.click()
    await page.getByRole('option', { name: 'English' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    expect(errors).toEqual([])
  })

  test('opens admin layout, Command Palette (Cmd+K), and Upload dialog with FileDropzone', async ({
    page,
    baseURL,
  }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))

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

    await page.route('**/api/v1/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: { id: 'e2e', email: 'e2e@example.com', name: 'E2E Admin', roles: ['admin'] },
        }),
      }),
    )
    await page.route('**/api/v1/admin/templates*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], total: 0 }),
      }),
    )

    await page.goto('/templates')
    await expect(page.getByRole('status')).toBeVisible()

    // Command palette opens on Control+K / Meta+K
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.keyboard.press('Escape')

    // Upload dialog renders FileDropzone
    await page.getByRole('button', { name: /загрузить|upload/i }).click()
    await expect(page.locator('[data-slot="file-dropzone"]')).toBeVisible()

    expect(errors).toEqual([])
  })
})
