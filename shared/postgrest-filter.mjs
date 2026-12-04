/**
 * Build PostgREST `.or()` / `.eq` fragments without letting a value break out of the filter.
 * Commas, dots, and parentheses are reserved; values are always double-quoted.
 * https://docs.postgrest.org/en/stable/references/api/tables_views.html#reserved-characters
 */

const COLUMN_RE = /^[a-z_][a-z0-9_]*$/i

/** @param {unknown} value */
export const postgrestQuotedValue = (value) => {
  const raw = value == null ? '' : String(value)
  const escaped = raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return `"${escaped}"`
}

/**
 * @param {string} column
 * @param {unknown} value
 */
export const postgrestEq = (column, value) => {
  const col = String(column || '')
  if (!COLUMN_RE.test(col)) {
    throw new Error(`Invalid PostgREST column: ${col}`)
  }
  return `${col}.eq.${postgrestQuotedValue(value)}`
}
