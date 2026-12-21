export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }

export const Ok = <T>(value: T): Result<T, never> => ({ ok: true, value })

export const Err = <E>(error: E): Result<never, E> => ({ ok: false, error })

export type FetchError =
  | { kind: 'timeout' }
  | { kind: 'aborted' }
  | { kind: 'network' }
  | { kind: 'rate_limited' }
  | { kind: 'http'; status: number }
  | { kind: 'bad_response' }

export type SearchError = FetchError | { kind: 'not_found' }
