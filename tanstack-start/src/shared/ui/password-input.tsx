import { useState } from 'react'
import type * as React from 'react'
import { EyeIcon, EyeOffIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'

import { cn } from '@/shared/lib/utils'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/shared/ui/input-group'

export type PasswordInputProps = Omit<React.ComponentProps<'input'>, 'type'>

export function PasswordInput({ className, disabled, ...props }: PasswordInputProps) {
  const content = useIntlayer('shared-ui-password-input')
  const [visible, setVisible] = useState(false)
  const toggleLabel = visible ? content.hide.value : content.show.value

  return (
    <InputGroup className={cn(className)}>
      <InputGroupInput
        type={visible ? 'text' : 'password'}
        disabled={disabled}
        {...props}
      />

      <InputGroupAddon align="inline-end">
        <InputGroupButton
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={disabled}
          aria-label={toggleLabel}
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
        >
          <span
            aria-hidden="true"
            className="relative flex size-4 items-center justify-center"
          >
            <EyeIcon
              className={cn(
                'size-4 transition-[opacity,scale,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
                visible ? 'scale-[0.25] opacity-0 blur-[4px]' : 'scale-100 opacity-100 blur-0',
              )}
            />
            <EyeOffIcon
              className={cn(
                'absolute size-4 transition-[opacity,scale,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
                visible ? 'scale-100 opacity-100 blur-0' : 'scale-[0.25] opacity-0 blur-[4px]',
              )}
            />
          </span>
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
