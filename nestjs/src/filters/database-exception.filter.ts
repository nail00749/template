import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

interface PgLikeError {
  code?: string;
  detail?: string;
  cause?: {
    code?: string;
    detail?: string;
  };
}

function extractPgError(
  exception: unknown,
): { code: string; detail?: string } | null {
  if (typeof exception !== 'object' || exception === null) {
    return null;
  }
  const err = exception as PgLikeError;
  if (typeof err.code === 'string') {
    return { code: err.code, detail: err.detail };
  }
  if (err.cause && typeof err.cause.code === 'string') {
    return { code: err.cause.code, detail: err.cause.detail };
  }
  return null;
}

@Catch()
export class DatabaseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DatabaseExceptionFilter.name);

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      httpAdapter.reply(
        response,
        typeof body === 'string' ? { statusCode: status, message: body } : body,
        status,
      );
      return;
    }

    const pgError = extractPgError(exception);
    if (pgError) {
      if (pgError.code === '23505') {
        httpAdapter.reply(
          response,
          {
            statusCode: HttpStatus.CONFLICT,
            error: 'Conflict',
            message: pgError.detail ?? 'Resource already exists',
          },
          HttpStatus.CONFLICT,
        );
        return;
      }

      if (pgError.code === '23503') {
        httpAdapter.reply(
          response,
          {
            statusCode: HttpStatus.BAD_REQUEST,
            error: 'Bad Request',
            message:
              pgError.detail ??
              'Operation violates a foreign key constraint (referenced record missing or still in use)',
          },
          HttpStatus.BAD_REQUEST,
        );
        return;
      }

      if (pgError.code === '22P02') {
        httpAdapter.reply(
          response,
          {
            statusCode: HttpStatus.BAD_REQUEST,
            error: 'Bad Request',
            message: 'Invalid identifier or input syntax',
          },
          HttpStatus.BAD_REQUEST,
        );
        return;
      }
    }

    this.logger.error(
      'Unhandled exception',
      exception instanceof Error ? exception.stack : String(exception),
    );

    httpAdapter.reply(
      response,
      {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'Internal Server Error',
        message: 'Internal server error',
      },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
