import { Column }       from '@itrocks/schema'
import { Index }        from '@itrocks/schema'
import { Table }        from '@itrocks/schema'
import { Type }         from '@itrocks/schema'
import { jsonIndexSql } from './json'

export { jsonExpression } from './json'
export { jsonExtract }    from './json'

export class SchemaToMysql
{

	columnSql(column: Column)
	{
		const date         = ['date', 'datetime'].includes(column.type.name)
		const defaultValue =
			!date || (column.default != null) ? column.default :
			(column.type.name === 'date')     ? '0000-00-00' :
			column.type.precision             ? ('0000-00-00 00:00:00.' + '0'.repeat(column.type.precision)) :
			'0000-00-00 00:00:00'
		const defaultSql = this.defaultSql(defaultValue, column.type)
		const typeSql    = this.typeSql(column.type)
		const expression = /^(tiny|medium|long)?(blob|text)$/.test(typeSql) && (defaultValue != null)
		return '`' + column.name + '` '
			+ typeSql
			+ ((date || (column.canBeNull === false)) ? ' NOT NULL' : '')
			+ ((defaultValue !== undefined)
				? (' DEFAULT ' + (expression ? `(${defaultSql})` : defaultSql))
				: ''
			)
			+ (column.autoIncrement ? ' AUTO_INCREMENT' : '')
			+ ((['enum', 'string', 'set'].includes(column.type.name) && column.type.collate)
				? (' COLLATE ' + column.type.collate)
				: ''
			)
	}

	columnsSql(columns: Column[])
	{
		return columns.map(column => this.columnSql(column)).join(',\n')
	}

	defaultSql(value: any, type?: Type)
	{
		if (value === null) {
			return 'NULL'
		}
		if (typeof value === 'string') {
			return "'" + value.replaceAll("'", "''") + "'"
		}
		if (value instanceof Date) {
			const iso = value.toISOString().replace('T', ' ')
			if ((type?.name === 'datetime') && type.precision) {
				const fraction = iso.slice(20, 23).padEnd(type.precision, '0').slice(0, type.precision)
				return "'" + iso.slice(0, 19) + '.' + fraction + "'"
			}
			return "'" + iso.slice(0, (value.getTime() % 864e5) ? 19 : 10) + "'"
		}
		return '' + value
	}

	indexSql(index: Index)
	{
		const keysSql = ' ('
			+ index.keys.map(key => jsonIndexSql(key)
				?? ('`' + key.columnName.replaceAll('`', '``') + '`' + (key.length ? ('(' + key.length + ')') : ''))
			).join(',')
			+ ')'
		return (index.type === 'primary')
			? ('PRIMARY KEY' + keysSql)
			: (((index.type === 'unique') ? 'UNIQUE ' : '') + 'KEY `' + index.name + '`' + keysSql)
	}

	indexesSql(indexes: Index[])
	{
		return indexes.map(index => this.indexSql(index)).join(',\n')
	}

	sql(table: Table)
	{
		const columnsSql = this.columnsSql(table.columns)
		const indexesSql = this.indexesSql(table.indexes)
		return this.tableSql(table)
			+ ' (\n'
			+ columnsSql
			+ (indexesSql ? (',' + indexesSql) : '')
			+ '\n)'
			+ this.tableSqlEnd(table)
	}

	tableSql(table: Table)
	{
		return 'CREATE TABLE `' + table.name + '`'
	}

	tableSqlEnd(table: Table)
	{
		return ' CHARSET ' + table.charset
			+ ' COLLATE ' + table.collation
			+ ' ENGINE ' + table.engine
	}

	typeSql(type: Type)
	{
		const length = type.length
		const name   = type.name
		let   typeSql: string
		switch (name) {
			case 'blob':
				typeSql =
					(length && (length > 16_777_215)) ? 'longblob' :
					(length && (length > 65_535))     ? 'mediumblob' :
					(type.variableLength && length)   ? ('varbinary(' + length + ')') :
					name
				break
			case 'boolean':
				typeSql     = 'tinyint'
				type.signed = false
				break
			case 'datetime':
				typeSql = type.precision ? (name + '(' + type.precision + ')') : name
				break
			case 'decimal':
				typeSql = 'decimal(' + type.length + ',' + type.precision + ')'
				break
			case 'integer':
				const maxValue = type.maxValue as number | undefined
				if (maxValue !== undefined) {
					if (type.signed) {
						typeSql =
							(maxValue > 2_147_483_647) ? 'bigint' :
							(maxValue > 8_388_607)     ? 'int' :
							(maxValue > 32_767)        ? 'mediumint' :
							(maxValue > 127)           ? 'smallint' :
							'tinyint'
					}
					else {
						typeSql =
							(maxValue > 4_294_967_295) ? 'bigint' :
							(maxValue > 16_777_215)    ? 'int' :
							(maxValue > 65_535)        ? 'mediumint' :
							(maxValue > 255)           ? 'smallint' :
							'tinyint'
					}
				}
				else {
					typeSql =
						(length === undefined) ? 'bigint' :
						(length > 9)           ? 'bigint' :
						(length > 7)           ? 'int' :
						(length > 4)           ? 'mediumint' :
						(length > 2)           ? 'smallint' :
						'tinyint'
				}
				break
			case 'string':
				typeSql =
					(length === undefined) ? 'longtext' :
					(length > 16_777_215)  ? 'longtext' :
					(length > 65_535)      ? 'mediumtext' :
					(length > 255)         ? 'text' :
					((type.variableLength ? 'var' : '') + 'char(' + length + ')')
				break
			default:
				typeSql = name
		}
		return typeSql
			+ ((type.signed === false) ? ' unsigned' : '')
			+ (type.zeroFill ? ' ZEROFILL' : '')
	}

}
