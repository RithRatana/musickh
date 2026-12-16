/**
 * @musickh/logger — Structured JSON logger with correlation IDs and secret redaction.
 */

import type { CorrelationContext, ServiceName } from "../../types/src/index.ts";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  service: ServiceName | string;
  message: string;
  requestId?: string;
  correlationId?: string;
  actorId?: string;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  context?: Record<string, unknown>;
}

export type LogSink = (entry: LogEntry, serialized: string) => void;

const REDACTED = "[REDACTED]";

const SENSITIVE_KEY_PATTERN =
  /(pass(word|phrase)?|secret|token|api[-_]?key|authorization|cookie|set-cookie|private[-_]?key|credential|database[-_]?url|connection[-_]?string|totp|recovery[-_]?code|csrf)/i;

const INLINE_SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@[^\s]+/gi,
  /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
];

function redactString(value: string): string {
  let out = value;
  for (const pattern of INLINE_SECRET_PATTERNS) {
    out = out.replace(pattern, REDACTED);
  }
  return out;
}

export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[MAX_DEPTH]";
  if (typeof value === "string") return redactString(value);
  if (value === null || value === undefined || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1));
  }

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = REDACTED;
    } else {
      out[key] = redactSensitiveData(val, depth + 1);
    }
  }
  return out;
}

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export interface LoggerOptions {
  service: ServiceName | string;
  minLevel?: LogLevel;
  correlation?: Partial<CorrelationContext>;
  sink?: LogSink;
}

export class StructuredLogger {
  private readonly service: string;
  private readonly minLevel: LogLevel;
  private readonly correlation: Partial<CorrelationContext>;
  private readonly sink: LogSink;

  constructor(options: LoggerOptions) {
    this.service = options.service;
    this.minLevel = options.minLevel ?? "info";
    this.correlation = options.correlation ?? {};
    this.sink =
      options.sink ??
      ((entry, serialized) => {
        if (entry.level === "error") console.error(serialized);
        else if (entry.level === "warn") console.warn(serialized);
        else console.log(serialized);
      });
  }

  child(correlation: Partial<CorrelationContext>): StructuredLogger {
    return new StructuredLogger({
      service: correlation.service ?? this.service,
      minLevel: this.minLevel,
      correlation: { ...this.correlation, ...correlation },
      sink: this.sink,
    });
  }

  private emit(level: LogLevel, message: string, context?: Record<string, unknown>, err?: unknown): void {
    if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[this.minLevel]) return;

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      service: this.service,
      message: redactString(message),
      requestId: this.correlation.requestId,
      correlationId: this.correlation.correlationId,
      actorId: this.correlation.actorId,
    };

    if (err instanceof Error) {
      entry.error = {
        name: err.name,
        message: redactString(err.message),
        stack: err.stack ? redactString(err.stack) : undefined,
      };
    } else if (err !== undefined) {
      entry.error = {
        name: "UnknownError",
        message: redactString(String(err)),
      };
    }

    if (context && Object.keys(context).length > 0) {
      entry.context = redactSensitiveData(context) as Record<string, unknown>;
    }

    this.sink(entry, JSON.stringify(entry));
  }

  debug(message: string, context?: Record<string, unknown>): void {
    this.emit("debug", message, context);
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.emit("info", message, context);
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.emit("warn", message, context);
  }

  error(message: string, err?: unknown, context?: Record<string, unknown>): void {
    this.emit("error", message, context, err);
  }
}

export function createLogger(options: LoggerOptions): StructuredLogger {
  return new StructuredLogger(options);
}
