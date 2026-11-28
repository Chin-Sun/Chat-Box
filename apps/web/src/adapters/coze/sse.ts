/**
 * Responsibility: incremental Server-Sent Events parser (text chunks in, frames out).
 * Not responsible: HTTP, JSON decoding, Coze event semantics.
 * Key exports: SseFrame, createSseParser.
 * Why: network chunks split lines and frames at arbitrary bytes, so the parser
 * buffers the unfinished tail; \r\n, \n and multi-line `data:` are all accepted.
 */

export interface SseFrame {
  event: string;
  data: string;
}

export interface SseParser {
  push(chunk: string): void;
  /** Flushes a final frame that lacked the trailing blank line. */
  end(): void;
}

export function createSseParser(onFrame: (frame: SseFrame) => void): SseParser {
  let buffer = '';
  let event = '';
  let dataLines: string[] = [];

  const emit = () => {
    if (dataLines.length > 0 || event !== '') {
      onFrame({ event: event === '' ? 'message' : event, data: dataLines.join('\n') });
    }
    event = '';
    dataLines = [];
  };

  const handleLine = (line: string) => {
    if (line === '') return emit();
    if (line.startsWith(':')) return; // comment / keep-alive
    const sep = line.indexOf(':');
    const field = sep === -1 ? line : line.slice(0, sep);
    let value = sep === -1 ? '' : line.slice(sep + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') event = value;
    else if (field === 'data') dataLines.push(value);
  };

  return {
    push(chunk) {
      buffer += chunk;
      const lines = buffer.split(/\r\n|\n|\r/);
      buffer = lines.pop() ?? '';
      lines.forEach(handleLine);
    },
    end() {
      if (buffer !== '') handleLine(buffer);
      buffer = '';
      emit();
    },
  };
}
