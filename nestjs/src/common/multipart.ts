import { BadRequestException } from '@nestjs/common';

export interface UploadedFileInput {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

interface MultipartFilePart {
  type: 'file';
  fieldname: string;
  filename: string;
  mimetype: string;
  toBuffer(): Promise<Buffer>;
}

interface MultipartFieldPart {
  type: 'field';
  fieldname: string;
  value: unknown;
}

export interface MultipartRequest {
  isMultipart(): boolean;
  parts(): AsyncIterableIterator<MultipartFilePart | MultipartFieldPart>;
}

export interface MultipartPayload {
  file: UploadedFileInput;
  fields: Record<string, string>;
}

export async function extractMultipartPayload(
  req: MultipartRequest,
  fileFieldName = 'file',
): Promise<MultipartPayload> {
  if (!req.isMultipart()) {
    throw new BadRequestException('Content-Type must be multipart/form-data');
  }

  let file: UploadedFileInput | null = null;
  const fields: Record<string, string> = {};

  for await (const part of req.parts()) {
    if (part.type === 'file') {
      if (part.fieldname === fileFieldName) {
        const buffer = await part.toBuffer();
        file = {
          originalname: part.filename,
          mimetype: part.mimetype,
          buffer,
          size: buffer.byteLength,
        };
      } else {
        await part.toBuffer();
      }
    } else if (typeof part.value === 'string') {
      fields[part.fieldname] = part.value;
    }
  }

  if (!file) {
    throw new BadRequestException(`File field "${fileFieldName}" is required`);
  }

  return { file, fields };
}
