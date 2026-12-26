import { cleanup, render, screen } from '@testing-library/react'
import { IntlayerProvider } from 'react-intlayer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LoginPage } from './LoginPage'

vi.mock('@/shared/config/env', () => ({
  env: {
    VITE_API_BASE_URL: 'https://api.example.test/base',
  },
}))

vi.mock('@/features/change-locale', () => ({
  LocaleSwitcher: () => <div data-testid="locale-switcher" />,
}))

vi.mock('@/features/change-theme', () => ({
  ThemeSwitcher: () => <div data-testid="theme-switcher" />,
}))

afterEach(cleanup)

describe('LoginPage', () => {
  it('links to the backend OIDC login endpoint and places utility switchers in the header', () => {
    const { container } = render(
      <IntlayerProvider locale="ru">
        <LoginPage />
      </IntlayerProvider>,
    )

    const loginLink = screen.getByRole('button', { name: 'Войти через корпоративный аккаунт' })
    expect(loginLink.getAttribute('href')).toBe('https://api.example.test/api/v1/auth/login')

    const header = container.querySelector('header')
    expect(header?.querySelector('[data-testid="theme-switcher"]')).toBeTruthy()
    expect(header?.querySelector('[data-testid="locale-switcher"]')).toBeTruthy()
  })
})
