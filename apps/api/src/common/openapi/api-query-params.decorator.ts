import { applyDecorators } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';

type JsonSchema = Record<string, unknown>;

/**
 * Documents each field of a query schema as a query parameter, from the Zod
 * schema that validates it: @Query({ schema }) checks the query but adds no
 * parameters to the OpenAPI document, and the web's typed client reads them.
 */
export function ApiQueryParams(schema: z.ZodObject): MethodDecorator {
  const json = z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
  }) as JsonSchema & { $defs?: Record<string, JsonSchema> };
  // A schema with its own id (the query's, ProductStatus) comes back as a $ref
  // into $defs: the query object itself, and any such field.
  const resolve = (node: JsonSchema): JsonSchema => {
    const { $ref, ...rest } = node;
    if (typeof $ref !== 'string') return rest;
    const { id: _id, ...definition } =
      json.$defs?.[$ref.replace('#/$defs/', '')] ?? {};
    return { ...definition, ...rest };
  };
  const query = resolve(json) as {
    properties?: Record<string, JsonSchema>;
    required?: string[];
  };
  const required = new Set(query.required ?? []);

  return applyDecorators(
    ...Object.entries(query.properties ?? {}).map(([name, property]) => {
      const { description, ...field } = resolve(property);
      return ApiQuery({
        name,
        required: required.has(name),
        description: typeof description === 'string' ? description : undefined,
        schema: field,
      });
    }),
  );
}
