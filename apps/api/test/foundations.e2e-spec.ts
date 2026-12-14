import { Body, Controller, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { z } from 'zod';
import { createTestApp } from './support/create-test-app.js';

const echoSchema = z.object({
  email: z.email('Enter a valid email address.'),
  quantity: z.number().int().positive(),
});

/** A test-only route, to check the validation pipe and error format end to end. */
@Public()
@Controller('test-echo')
class EchoController {
  @Post()
  echo(@Body({ schema: echoSchema }) body: z.infer<typeof echoSchema>) {
    return body;
  }
}

describe('API foundations (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp([EchoController]);
  });

  afterAll(async () => {
    await app.close();
  });

  it('accepts a valid body and strips unknown fields', async () => {
    const response = await request(app.getHttpServer())
      .post('/test-echo')
      .send({ email: 'elena@nordvik.example', quantity: 2, admin: true })
      .expect(201);

    expect(response.body).toEqual({
      email: 'elena@nordvik.example',
      quantity: 2,
    });
  });

  it('answers an invalid body with problem+json listing each field', async () => {
    const response = await request(app.getHttpServer())
      .post('/test-echo')
      .send({ email: 'not-an-email', quantity: -1 })
      .expect(400)
      .expect('Content-Type', /application\/problem\+json/);

    expect(response.body).toMatchObject({
      type: 'urn:dpp:error:validation-failed',
      status: 400,
      instance: '/test-echo',
      errors: [
        { path: 'email', message: 'Enter a valid email address.' },
        { path: 'quantity', message: expect.any(String) },
      ],
    });
    // The id in the body is the one in the header and the log line.
    expect(response.body.requestId).toBe(response.headers['x-request-id']);
  });

  it('answers an unknown route with a problem+json 404', async () => {
    await request(app.getHttpServer())
      .get('/does-not-exist')
      .expect(404)
      .expect('Content-Type', /application\/problem\+json/);
  });

  it('refuses a state-changing request from another site (CSRF)', async () => {
    await request(app.getHttpServer())
      .post('/test-echo')
      .set('Sec-Fetch-Site', 'cross-site')
      .set('Origin', 'https://evil.example')
      .send({ email: 'elena@nordvik.example', quantity: 1 })
      .expect(403);
  });

  it('accepts the same request from the web app', async () => {
    await request(app.getHttpServer())
      .post('/test-echo')
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Origin', 'http://localhost:3000')
      .send({ email: 'elena@nordvik.example', quantity: 1 })
      .expect(201);
  });

  it('keeps a sane caller-supplied request id', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .set('X-Request-Id', 'web-render-123')
      .expect('X-Request-Id', 'web-render-123');
  });

  it('sends security headers', async () => {
    const response = await request(app.getHttpServer()).get('/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain(
      "default-src 'self'",
    );
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});
