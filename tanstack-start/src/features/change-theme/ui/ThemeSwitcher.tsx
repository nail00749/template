import { useIntlayer } from 'react-intlayer'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Switch } from '@/shared/ui/switch'
import { useThemeSwitch } from '../model/useThemeSwitch'
import { OrbitThumb } from './orbit/OrbitThumb'

interface ThemeSwitcherProps {
  className?: string
  variant?: 'default' | 'orbit'
}

export function ThemeSwitcher({ className, variant = 'default' }: ThemeSwitcherProps) {
  const content = useIntlayer('theme-switcher')
  const { checked, disabled, switchTheme, toggleTheme } = useThemeSwitch()
  const action = checked ? content.switchToDark : content.switchToLight

  if (variant === 'default') {
    return (
      <Switch
        aria-label={content.label.value}
        title={action.value}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(light) => switchTheme(light ? 'light' : 'dark', false)}
        className={className}
      />
    )
  }

  return (
    <Button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={content.label.value}
      title={action.value}
      disabled={disabled}
      variant="ghost"
      size="icon-sm"
      data-theme-switcher="orbit"
      className={cn('w-[68px] rounded-full border-0', className)}
      onClick={() => toggleTheme(true)}
    >
      <OrbitThumb
        checked={checked}
        disabled={disabled}
      />
    </Button>
  )
}
