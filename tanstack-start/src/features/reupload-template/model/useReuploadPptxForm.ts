import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { toast } from '@/shared/ui/toast'
import { Schema } from 'effect'
import { useIntlayer } from 'react-intlayer'
import { templateKeys } from '@/entities/template'
import { templateMutations } from '@/entities/template'
import type { BodyReuploadTemplatePptxApiV1AdminTemplatesTemplateIdPptxPut } from '@/shared/api/admin'
import { isAbortError } from '@/shared/api/errors'
import { useAppForm } from '@/shared/ui/form'
import { getMessageFromError } from '@/shared/lib/utils'
import { useAppLocale } from '@/shared/lib/i18n'

const createReuploadPptxSchema = (fileRequired: string, pptxExtension: string) =>
  Schema.Struct({
    file: Schema.declare<File | null>((value): value is File | null => value instanceof File, {
      message: fileRequired,
    }).pipe(
      Schema.check(
        Schema.makeFilter((file) => {
          if (file instanceof File && file.name.toLowerCase().endsWith('.pptx')) {
            return true
          }
          return pptxExtension
        }),
      ),
    ),
  })

type ReuploadPptxFormValues = ReturnType<typeof createReuploadPptxSchema>['Type']

interface UseReuploadPptxFormParams {
  templateId: string
  onClose: () => void
}

export function useReuploadPptxForm({ templateId, onClose }: UseReuploadPptxFormParams) {
  const { locale } = useAppLocale()
  const content = useIntlayer('reupload-template')
  const reuploadPptxSchema = createReuploadPptxSchema(
    content.fileRequired.value,
    content.pptxExtension.value,
  )
  const queryClient = useQueryClient()
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const defaultValues: ReuploadPptxFormValues = {
    file: null,
  }

  const mutation = useMutation({
    ...templateMutations.reuploadTemplatePptx(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: templateKeys.templatesAll() })
      toast.success(content.updated.value)
      onClose()
    },
    onError: (e) => {
      if (isAbortError(e)) {
        return
      }
      toast.error(getMessageFromError(e, undefined, locale))
    },
  })

  const cancelUpload = () => {
    abortControllerRef.current?.abort()
  }

  const form = useAppForm({
    defaultValues,
    validators: {
      onChange: Schema.toStandardSchemaV1(reuploadPptxSchema),
    },
    onSubmit: async ({ value }) => {
      if (!value.file) {
        return
      }

      const body: BodyReuploadTemplatePptxApiV1AdminTemplatesTemplateIdPptxPut = {
        file: value.file,
      }
      const controller = new AbortController()
      abortControllerRef.current = controller
      setUploadProgress(0)

      try {
        await mutation.mutateAsync({
          templateId,
          body,
          signal: controller.signal,
          onUploadProgress: ({ percent }) => setUploadProgress(percent),
        })
      } catch (e) {
        if (!isAbortError(e)) {
          throw e
        }
      } finally {
        abortControllerRef.current = null
        setUploadProgress(null)
      }
    },
  })

  return { form, isPending: mutation.isPending, uploadProgress, cancelUpload }
}
