/**
 * Common types used across the application.
 */

/** Result type for operations that can fail */
export type Result<T, E = Error> = { success: true; data: T } | { success: false; error: E };

/** Standard IPC response shape */
export interface IpcResponse<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

/** Application environment */
export type AppEnvironment = 'development' | 'production' | 'test';

/** Unique identifier type */
export type Brand<K, T> = T & { readonly __brand: K };

/** Branded ID types */
export type SessionId = Brand<'SessionId', string>;
export type RequestId = Brand<'RequestId', string>;
