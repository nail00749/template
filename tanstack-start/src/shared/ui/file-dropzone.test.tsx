import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FileDropzone } from './file-dropzone'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('FileDropzone', () => {
  it('accepts dropped files, shows file metadata, and clears selection', () => {
    const onValueChange = vi.fn()
    const file = new File(['hello world'], 'presentation.pptx', {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    })

    const { rerender } = render(
      <FileDropzone
        aria-label="Презентация"
        allowedExtensions={['.pptx']}
        value={null}
        onValueChange={onValueChange}
      />,
    )

    const dropzone = document.querySelector('[data-slot="file-dropzone"]')
    expect(dropzone).toBeTruthy()
    if (!dropzone) {
      return
    }

    fireEvent.dragEnter(dropzone, { dataTransfer: { files: [file] } })
    expect(dropzone.getAttribute('data-dragging')).toBe('true')

    fireEvent.drop(dropzone, { dataTransfer: { files: [file] } })
    expect(dropzone.getAttribute('data-dragging')).toBeNull()
    expect(onValueChange).toHaveBeenCalledWith(file)

    rerender(
      <FileDropzone
        aria-label="Презентация"
        allowedExtensions={['.pptx']}
        value={file}
        onValueChange={onValueChange}
      />,
    )

    expect(screen.getByText('presentation.pptx')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Удалить файл presentation.pptx' }))
    expect(onValueChange).toHaveBeenLastCalledWith(null)
  })

  it('rejects disallowed extensions and oversized files', () => {
    const onValueChange = vi.fn()
    const onReject = vi.fn()

    render(
      <FileDropzone
        aria-label="Документ"
        allowedExtensions={['.pdf']}
        maxSize={5}
        value={null}
        onValueChange={onValueChange}
        onReject={onReject}
      />,
    )

    const dropzone = document.querySelector('[data-slot="file-dropzone"]')
    if (!dropzone) {
      throw new Error('dropzone not found')
    }

    const wrongType = new File(['a'], 'notes.txt', { type: 'text/plain' })
    fireEvent.drop(dropzone, { dataTransfer: { files: [wrongType] } })
    expect(onReject).toHaveBeenLastCalledWith(expect.objectContaining({ code: 'invalid-type' }))

    const oversized = new File(['1234567890'], 'big.pdf', { type: 'application/pdf' })
    fireEvent.drop(dropzone, { dataTransfer: { files: [oversized] } })
    expect(onReject).toHaveBeenLastCalledWith(expect.objectContaining({ code: 'too-large' }))
  })

  it('supports multiple files and revokes object URLs for image previews on unmount', () => {
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview-1')
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const onValueChange = vi.fn()
    const image = new File(['png'], 'cover.png', { type: 'image/png' })

    const { unmount } = render(
      <FileDropzone
        multiple
        aria-label="Изображения"
        value={[image]}
        onValueChange={onValueChange}
      />,
    )

    expect(createUrl).toHaveBeenCalledWith(image)
    expect(screen.getByRole('img', { name: 'cover.png' }).getAttribute('src')).toBe(
      'blob:preview-1',
    )

    unmount()
    expect(revokeUrl).toHaveBeenCalledWith('blob:preview-1')
  })

  it('renders upload progress bar, cancel button while uploading, and completion indicator at 100%', () => {
    const onCancelUpload = vi.fn()
    const file = new File(['hello'], 'report.pptx', {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    })

    const { rerender } = render(
      <FileDropzone
        aria-label="Отчёт"
        value={file}
        uploadProgress={64}
        onCancelUpload={onCancelUpload}
      />,
    )

    expect(screen.getByRole('progressbar', { name: 'Загрузка…' })).toBeTruthy()
    expect(screen.getByText(/64%/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Отменить загрузку' }))
    expect(onCancelUpload).toHaveBeenCalledOnce()

    rerender(
      <FileDropzone
        aria-label="Отчёт"
        value={file}
        uploadProgress={100}
        onCancelUpload={onCancelUpload}
      />,
    )

    expect(screen.getByText('Загружено')).toBeTruthy()
  })
})
