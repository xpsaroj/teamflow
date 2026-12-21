import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  SwaggerModule,
  type OperationObject,
} from '@nestjs/swagger';

export function setupOpenApi(app: INestApplication, cookiePrefix: string) {
  const config = new DocumentBuilder()
    .setTitle('TeamFlow API')
    .setVersion('1.0')
    .setDescription(
      'Use the web origin and send X-Teamflow-CSRF: 1 on writes. Session cookies are HttpOnly. JSON responses include success and data, with meta on paginated lists. Access depends on team and project membership.',
    )
    .addCookieAuth(
      cookiePrefix + 'access',
      { type: 'apiKey', in: 'cookie' },
      'session',
    )
    .addCookieAuth(
      cookiePrefix + 'refresh',
      { type: 'apiKey', in: 'cookie' },
      'refresh',
    )
    .build();
  const document = SwaggerModule.createDocument(app, config);
  for (const [path, operations] of Object.entries(document.paths)) {
    for (const method of ['get', 'post', 'patch', 'delete'] as const) {
      const operation = operations[method];
      if (!operation) continue;
      if (method !== 'get') {
        operation.parameters ??= [];
        operation.parameters.push({
          in: 'header',
          name: 'X-Teamflow-CSRF',
          required: true,
          schema: { type: 'string', enum: ['1'] },
        });
      }
      if (path === '/api/metrics') {
        operation.responses['200'] = {
          description: 'Prometheus metrics',
          content: { 'text/plain': { schema: { type: 'string' } } },
        };
      } else {
        describeResponses(operation);
      }
    }
  }
  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: 'api/docs-json',
    swaggerOptions: { supportedSubmitMethods: [], validatorUrl: null },
  });
}

function describeResponses(operation: OperationObject) {
  for (const status of ['200', '201', '202']) {
    const response = operation.responses[status];
    if (!response || '$ref' in response || response.content) continue;
    response.description = 'Successful request';
    response.content = {
      'application/json': {
        schema: {
          type: 'object',
          required: ['success', 'data'],
          properties: {
            success: { type: 'boolean', enum: [true] },
            data: { description: 'Operation result or null' },
            meta: {
              type: 'object',
              description: 'Pagination information when applicable',
            },
          },
        },
      },
    };
  }
  operation.responses.default = {
    description: 'Request failed',
    content: {
      'application/json': {
        schema: {
          type: 'object',
          required: ['success', 'statusCode', 'message'],
          properties: {
            success: { type: 'boolean', enum: [false] },
            code: { type: 'string' },
            statusCode: { type: 'integer' },
            message: {
              oneOf: [
                { type: 'string' },
                { type: 'array', items: { type: 'string' } },
              ],
            },
          },
        },
      },
    },
  };
}
