/**
 * The e2e tests' own database: the one in DATABASE_URL with `_test` added to its name
 * ("dpp" → "dpp_test"), on the same server. Tests create rows freely without touching
 * the development data.
 */
export function testDatabaseUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  const name = decodeURIComponent(url.pathname.slice(1)) || 'postgres';
  const testName = name.endsWith('_test') ? name : `${name}_test`;
  if (!/^[A-Za-z0-9_]+$/.test(testName)) {
    throw new Error(
      `Unexpected database name "${name}": use letters, digits and _ only.`,
    );
  }
  url.pathname = `/${testName}`;
  return url.toString();
}

/** The database name in a Postgres URL. */
export function databaseName(databaseUrl: string): string {
  return decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
}
