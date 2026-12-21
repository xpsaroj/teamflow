import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { STATUS_CODES } from 'node:http';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (response.headersSent) {
      response.end();
      return;
    }
    const known = exception instanceof HttpException;
    const status = known
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = known ? exception.getResponse() : undefined;
    if (!known) {
      // Exception messages can include query parameters, credentials or uploaded content.
      this.logger.error({
        event: 'unhandled_http_exception',
        type: exception instanceof Error ? exception.name : 'Unknown',
      });
    }
    let message: string | string[] = STATUS_CODES[status] ?? 'Request failed';
    let code: string | undefined;
    if (typeof body === 'string') message = body;
    else if (body) {
      if ('code' in body && typeof body.code === 'string') code = body.code;
      if (
        'message' in body &&
        (typeof body.message === 'string' ||
          (Array.isArray(body.message) &&
            body.message.every((item: unknown) => typeof item === 'string')))
      ) {
        message = body.message;
      }
    }
    response
      .status(status)
      .json({ success: false, statusCode: status, code, message });
  }
}
