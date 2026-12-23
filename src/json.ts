import type { IndexKey } from '@itrocks/schema'

export function jsonExpression(column: string, path: readonly string[], type: string, array = false): string
{
	const cast =
		(type === 'string')                          ? 'CHAR(255)' :
		(type === 'date')                            ? 'DATE' :
		(type === 'datetime')                        ? 'DATETIME' :
		((type === 'decimal') || (type === 'float')) ? 'DECIMAL(65,20)' :
		'SIGNED'
	const extract = jsonExtract(column, path)
	return 'CAST('
		+ (array ? extract : ("JSON_UNQUOTE(NULLIF(" + extract + ", CAST('null' AS JSON)))"))
		+ ' AS ' + cast
		+ (array ? ' ARRAY' : '')
		+ ')'
}

export function jsonExtract(column: string, path: readonly string[]): string
{
	const jsonPath = '$' + path.map(name => (name === '*') ? '[*]' : ('.' + JSON.stringify(name))).join('')
	const literal  = "'" + jsonPath.replaceAll('\\', '\\\\').replaceAll("'", "''") + "'"
	return 'JSON_EXTRACT(' + column + ', ' + literal + ')'
}

export function jsonIndexSql(key: IndexKey): string | undefined
{
	const quote      = String.fromCharCode(96)
	const expression = key.json
		? jsonExpression(
			quote + key.columnName.replaceAll(quote, quote + quote) + quote, key.json.path, key.json.type, key.json.array
		)
		: key.expression
	return expression
		? ('(' + expression + ')')
		: undefined
}
