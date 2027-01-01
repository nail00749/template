import { createRequiredString } from '@/shared/lib/schemas'
import { useAppLocale, type AppLocale } from '@/shared/lib/i18n'
import { templateKeys } from '@/entities/template'
import { templateMutations } from '@/entities/template'
import type { BodyUploadTemplateApiV1AdminTemplatesPost } from '@/shared/api/admin'
import type { DialogProps } from '@/shared/ui/dialog-provider'

import { Form, useAppForm } from '@/shared/ui/form'
import { Button } from '@/shared/ui/button'
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { isAbortError, isApiError } from '@/shared/api/errors'
import { useRef, useState } from 'react'
import { toast } from '@/shared/ui/toast'
import { Schema } from 'effect'
import { useIntlayer } from 'react-intlayer'

interface UploadTemplateValidationMessages {
  nameMin: string
  nameMax: string
  fileRequired: string
  pptxExtension: string
  invalidNumber: string
  capacityMin: string
  capacityMax: string
}

const createUploadTemplateSchema = (
  messages: UploadTemplateValidationMessages,
  locale: AppLocale,
) =>
  Schema.Struct({
    name: createRequiredString(locale).pipe(
      Schema.check(
        Schema.isMinLength(4, { message: messages.nameMin }),
        Schema.isMaxLength(64, { message: messages.nameMax }),
      ),
    ),
    file: Schema.declare<File | null>((value): value is File | null => value instanceof File, {
      message: messages.fileRequired,
    }).pipe(
      Schema.check(
        Schema.makeFilter((file) => {
          if (file instanceof File && file.name.toLowerCase().endsWith('.pptx')) {
            return true
          }
          return messages.pptxExtension
        }),
      ),
    ),
    max_capacity_chars: Schema.Number.pipe(
      Schema.annotate({ message: messages.invalidNumber }),
      Schema.check(
        Schema.isInt({ message: messages.invalidNumber }),
        Schema.isGreaterThanOrEqualTo(64, { message: messages.capacityMin }),
        Schema.isLessThanOrEqualTo(10000, { message: messages.capacityMax }),
      ),
    ),
  })

type UploadTemplateFormValues = ReturnType<typeof createUploadTemplateSchema>['Type']

export function UploadTemplateDialog({ onClose }: DialogProps<Record<string, never>>) {
  const { locale } = useAppLocale()
  const content = useIntlayer('upload-template')
  const uploadTemplateSchema = createUploadTemplateSchema(
    {
      nameMin: content.nameMin.value,
      nameMax: content.nameMax.value,
      fileRequired: content.fileRequired.value,
      pptxExtension: content.pptxExtension.value,
      invalidNumber: content.invalidNumber.value,
      capacityMin: content.capacityMin.value,
      capacityMax: content.capacityMax.value,
    },
    locale,
  )
  const queryClient = useQueryClient()
  const [conflictName, setConflictName] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const defaultValues: UploadTemplateFormValues = {
    name: '',
    file: null,
    max_capacity_chars: 10000,
  }
  const navigate = useNavigate()

  const mutation = useMutation({
    ...templateMutations.uploadTemplate(),
    onSuccess: (data) => {
      setConflictName(null)
      void queryClient.invalidateQueries({ queryKey: templateKeys.templates() })
      toast.success(content.uploaded.value)
      onClose()
      void navigate({ to: '/templates/$templateId', params: { templateId: data.id } })
    },
  })

  const handleCancelUpload = () => {
    abortControllerRef.current?.abort()
  }

  const form = useAppForm({
    defaultValues,
    validators: {
      onChange: Schema.toStandardSchemaV1(uploadTemplateSchema),
    },
    onSubmit: async ({ value }) => {
      if (!value.file) {
        toast.error(content.fileRequired.value)
        return
      }

      const body: BodyUploadTemplateApiV1AdminTemplatesPost = {
        name: value.name,
        file: value.file,
        max_capacity_chars: value.max_capacity_chars ?? 10000,
      }

      const controller = new AbortController()
      abortControllerRef.current = controller
      setUploadProgress(0)

      try {
        await mutation.mutateAsync({
          body,
          signal: controller.signal,
          onUploadProgress: ({ percent }) => setUploadProgress(percent),
        })
      } catch (e) {
        if (isAbortError(e)) {
          return
        }
        if (isApiError(e) && e.status === 409) {
          setConflictName(value.name)
        }
      } finally {
        abortControllerRef.current = null
        setUploadProgress(null)
      }
    },
  })

  return (
    <DialogContent className="max-w-[95vw] sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>{content.title}</DialogTitle>
        <DialogDescription>{content.description}</DialogDescription>
      </DialogHeader>

      <Form
        form={form}
        className="flex flex-col gap-6"
      >
        <form.AppField name="name">
          {(field) => (
            <field.TextFieldForm
              label={content.name.value}
              placeholder={content.namePlaceholder.value}
              description={content.nameDescription.value}
            />
          )}
        </form.AppField>

        <form.AppField name="max_capacity_chars">
          {(field) => (
            <field.NumberFieldForm
              label={content.capacity.value}
              mode="integer"
              description={content.capacityDescription.value}
            />
          )}
        </form.AppField>

        <form.AppField name="file">
          {(field) => (
            <field.FileFieldForm
              label={content.file.value}
              accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              allowedExtensions={['.pptx']}
              allowedMimeTypes={[
                'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              ]}
              invalidFileMessage={content.pptxExtension.value}
              description={content.fileDescription.value}
              uploadProgress={uploadProgress}
              onCancelUpload={handleCancelUpload}
            />
          )}
        </form.AppField>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            {content.cancel}
          </Button>
          <form.Subscribe selector={(state) => state.values.name}>
            {(name) => (
              <form.SubmitButton disabled={conflictName === name}>
                {content.upload}
              </form.SubmitButton>
            )}
          </form.Subscribe>
        </DialogFooter>
      </Form>
    </DialogContent>
  )
}
