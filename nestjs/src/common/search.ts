import { sql, type AnyColumn, type SQL } from 'drizzle-orm';

export type FtsDictionary = 'russian' | 'english' | 'simple';

export function buildFtsMatch(
  column: AnyColumn,
  query: string,
  dictionary: FtsDictionary = 'russian',
): SQL {
  return sql`${column} @@ websearch_to_tsquery(${sql.raw(`'${dictionary}'`)}, ${query})`;
}

export function buildFtsRank(
  column: AnyColumn,
  query: string,
  dictionary: FtsDictionary = 'russian',
): SQL<number> {
  return sql<number>`ts_rank_cd(${column}, websearch_to_tsquery(${sql.raw(`'${dictionary}'`)}, ${query}))`;
}
