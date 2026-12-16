import { describe, expect, it, vi } from 'vitest';
import { sendWithProgress, type UploadXhr } from './upload';

/** Records what was sent; the test answers through `respond`, `fail` or `abort`. */
class FakeXhr implements UploadXhr {
  method = '';
  url = '';
  headers: Record<string, string> = {};
  body: unknown = null;
  status = 0;
  statusText = '';
  response: unknown = null;
  responseType: XMLHttpRequestResponseType = '';
  responseHeaders = '';
  upload: UploadXhr['upload'] = { onprogress: null };
  onload: UploadXhr['onload'] = null;
  onerror: UploadXhr['onerror'] = null;
  onabort: UploadXhr['onabort'] = null;
  aborted = false;

  open(method: string, url: string | URL) {
    this.method = method;
    this.url = String(url);
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body?: Document | XMLHttpRequestBodyInit | null) {
    this.body = body;
  }
  abort() {
    this.aborted = true;
    this.onabort?.call(this as never, new Event('abort') as never);
  }
  getAllResponseHeaders() {
    return this.responseHeaders;
  }
  progress(loaded: number, total: number) {
    this.upload.onprogress?.call(
      this as never,
      {
        lengthComputable: true,
        loaded,
        total,
      } as ProgressEvent,
    );
  }
  respond(status: number, body: string, headers: string) {
    this.status = status;
    this.response = new Blob([body]);
    this.responseHeaders = headers;
    this.onload?.call(this as never, new Event('load') as never);
  }
  fail() {
    this.onerror?.call(this as never, new Event('error') as never);
  }
}

/** Waits until the send has read the request body and handed it to the XHR. */
const sent = (xhr: FakeXhr) =>
  vi.waitFor(() => {
    if (xhr.body === null) throw new Error('Not sent yet.');
  });

function upload(signal?: AbortSignal) {
  const form = new FormData();
  form.append('kind', 'cover');
  form.append('file', new Blob(['png-bytes'], { type: 'image/png' }), 'a.png');
  return new Request('http://localhost/api/products/p1/images', {
    method: 'POST',
    body: form,
    signal,
  });
}

describe('sendWithProgress', () => {
  it('sends the multipart body as is and answers with a Response', async () => {
    const xhr = new FakeXhr();
    const reported: number[] = [];
    const answer = sendWithProgress(
      (fraction) => reported.push(fraction),
      () => xhr,
    )(upload());
    await sent(xhr);

    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('http://localhost/api/products/p1/images');
    expect(xhr.headers['content-type']).toMatch(
      /^multipart\/form-data; boundary=/,
    );
    expect(await (xhr.body as Blob).text()).toContain('png-bytes');

    xhr.progress(50, 200);
    xhr.progress(200, 200);
    xhr.respond(
      201,
      '{"id":"i1"}',
      'content-type: application/json\r\nx-request-id: r1\r\n',
    );
    const response = await answer;

    expect(reported).toEqual([0.25, 1]);
    expect(response.status).toBe(201);
    expect(response.headers.get('x-request-id')).toBe('r1');
    expect(await response.json()).toEqual({ id: 'i1' });
  });

  it('rejects with an AbortError when cancelled', async () => {
    const xhr = new FakeXhr();
    const controller = new AbortController();
    const answer = sendWithProgress(
      undefined,
      () => xhr,
    )(upload(controller.signal));
    await sent(xhr);
    controller.abort();

    await expect(answer).rejects.toMatchObject({ name: 'AbortError' });
    expect(xhr.aborted).toBe(true);
  });

  it('rejects with an AbortError when cancelled before sending', async () => {
    const xhr = new FakeXhr();
    const controller = new AbortController();
    const answer = sendWithProgress(
      undefined,
      () => xhr,
    )(upload(controller.signal));
    controller.abort();

    await expect(answer).rejects.toMatchObject({ name: 'AbortError' });
    expect(xhr.body).toBeNull();
  });

  it('rejects with a TypeError when the network fails, like fetch', async () => {
    const xhr = new FakeXhr();
    const answer = sendWithProgress(undefined, () => xhr)(upload());
    await sent(xhr);
    xhr.fail();

    await expect(answer).rejects.toBeInstanceOf(TypeError);
  });
});
