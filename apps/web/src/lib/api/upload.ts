/** What an upload can report and be told while it runs. */
export interface UploadProgress {
  /** From 0 to 1, as the file's bytes leave the browser. */
  onProgress?: (fraction: number) => void;
  /** Ends the upload: the Cancel button. */
  signal?: AbortSignal;
}

/** The parts of XMLHttpRequest this uses, so a test can stand in for it. */
export type UploadXhr = Pick<
  XMLHttpRequest,
  | 'open'
  | 'setRequestHeader'
  | 'send'
  | 'abort'
  | 'getAllResponseHeaders'
  | 'status'
  | 'statusText'
  | 'response'
  | 'responseType'
  | 'onload'
  | 'onerror'
  | 'onabort'
> & { upload: Pick<XMLHttpRequestUpload, 'onprogress'> };

/** Statuses a Response can't have a body for. */
const NULL_BODY = new Set([204, 205, 304]);

const abortError = () =>
  new DOMException('The upload was cancelled.', 'AbortError');

/**
 * A `send` for createRefreshingFetch that reports upload progress: fetch can't
 * (its request body is a stream with no progress events), XMLHttpRequest can.
 * It sends the request's exact bytes and headers (the multipart boundary
 * included) and answers like fetch: a Response, a TypeError when the network
 * fails, an AbortError when the request's signal aborts.
 */
export function sendWithProgress(
  onProgress?: (fraction: number) => void,
  createXhr: () => UploadXhr = () => new XMLHttpRequest(),
): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.signal.aborted) throw abortError();
    const body = await request.blob();
    // Cancelled while the body was read: its abort event has already fired.
    if (request.signal.aborted) throw abortError();
    return new Promise<Response>((resolve, reject) => {
      const xhr = createXhr();
      const abort = () => xhr.abort();
      const settle = () => request.signal.removeEventListener('abort', abort);
      request.signal.addEventListener('abort', abort, { once: true });

      xhr.open(request.method, request.url);
      request.headers.forEach((value, name) =>
        xhr.setRequestHeader(name, value),
      );
      xhr.responseType = 'blob';
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress?.(event.loaded / event.total);
        }
      };
      xhr.onload = () => {
        settle();
        resolve(
          new Response(
            NULL_BODY.has(xhr.status) ? null : (xhr.response as Blob),
            {
              status: xhr.status,
              statusText: xhr.statusText,
              headers: parseHeaders(xhr.getAllResponseHeaders()),
            },
          ),
        );
      };
      xhr.onerror = () => {
        settle();
        reject(new TypeError('Failed to fetch'));
      };
      xhr.onabort = () => {
        settle();
        reject(abortError());
      };
      xhr.send(body);
    });
  };
}

/** "content-type: application/json\r\nx-request-id: …" → Headers. */
function parseHeaders(raw: string): Headers {
  const headers = new Headers();
  for (const line of raw.trim().split(/[\r\n]+/)) {
    const colon = line.indexOf(':');
    if (colon > 0) {
      headers.append(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
    }
  }
  return headers;
}
