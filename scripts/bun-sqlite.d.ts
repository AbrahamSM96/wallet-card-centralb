/** Minimal typings for the `bun:sqlite` calls used by `wa-sync.ts`. */
declare module 'bun:sqlite' {
  export type Statement<Row, Params extends unknown[]> = {
    all(...params: Params): Row[]
    get(...params: Params): Row | null
  }

  /**
   *
   */
  export class Database {
    /**
     *
     */
    constructor(path: string, options?: { readonly?: boolean })
    /**
     *
     */
    close(): void
    /**
     *
     */
    query<Row, Params extends unknown[]>(sql: string): Statement<Row, Params>
  }
}
