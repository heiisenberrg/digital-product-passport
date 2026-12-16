import { z } from 'zod';
import { ApiQueryParams } from './api-query-params.decorator.js';

/** Where @nestjs/swagger keeps a route's parameters. */
const API_PARAMETERS = 'swagger/apiParameters';

const status = z.enum(['DRAFT', 'PUBLISHED']).meta({ id: 'TestStatus' });
const query = z
  .object({
    q: z.string().max(100).optional().describe('Words to find.'),
    status: status.optional(),
    page: z.coerce.number().int().min(1).default(1),
    code: z.string(),
  })
  .meta({ id: 'TestQuery' });

function parametersOf(decorator: MethodDecorator) {
  class Controller {
    list(): void {}
  }
  const descriptor = Object.getOwnPropertyDescriptor(
    Controller.prototype,
    'list',
  )!;
  decorator(Controller.prototype, 'list', descriptor);
  return Reflect.getMetadata(API_PARAMETERS, descriptor.value) as {
    name: string;
    in: string;
    required: boolean;
    description?: string;
    schema: Record<string, unknown>;
  }[];
}

describe('ApiQueryParams', () => {
  it('documents every field of the query schema as a query parameter', () => {
    const parameters = parametersOf(ApiQueryParams(query));
    const byName = new Map(parameters.map((p) => [p.name, p]));

    expect([...byName.keys()].sort()).toEqual(['code', 'page', 'q', 'status']);
    expect(byName.get('q')).toMatchObject({
      in: 'query',
      required: false,
      description: 'Words to find.',
      schema: { type: 'string', maxLength: 100 },
    });
    // A field with its own id is written out, not left as a dangling $ref.
    expect(byName.get('status')?.schema).toEqual({
      type: 'string',
      enum: ['DRAFT', 'PUBLISHED'],
    });
    expect(byName.get('page')).toMatchObject({
      required: false,
      schema: { type: 'integer', minimum: 1, default: 1 },
    });
    expect(byName.get('code')?.required).toBe(true);
  });
});
