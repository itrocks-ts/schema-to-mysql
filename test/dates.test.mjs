import assert            from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test }          from 'node:test'

const require = createRequire(import.meta.url)
const { Column, Type } = require('@itrocks/schema')
const { SchemaToMysql } = require('../cjs/schema-to-mysql.js')

test('date and datetime columns are NOT NULL with zero defaults even for nullable input schemas', () => {
	for (const [type, zero] of [[Type.date(), '0000-00-00'], [Type.dateTime(), '0000-00-00 00:00:00']]) {
		for (const value of [undefined, null, zero]) {
			const column = new Column('empty', type, { canBeNull: true, default: value })
			assert.equal(new SchemaToMysql().columnSql(column), `\`empty\` ${type.name} NOT NULL DEFAULT '${zero}'`)
		}
		const zeroColumn = new Column('empty', type, { default: zero })
		assert.equal(zeroColumn.default, zero, 'Zero date defaults must survive schema normalisation')
	}
	const text = new Column('text', Type.string(10), { canBeNull: true, default: null })
	assert.match(new SchemaToMysql().columnSql(text), / DEFAULT NULL$/)
})

test('datetime defaults only add fractional seconds when requested', () => {
	const ddl      = new SchemaToMysql()
	const midnight = new Date('2026-02-03T00:00:00Z')
	const precise  = Type.dateTime({ precision: 3 })
	for (const type of [Type.dateTime(), Type.dateTime({ precision: 0 })]) {
		const column = new Column('stamp', type, { default: midnight })
		assert.equal(ddl.columnSql(column), "`stamp` datetime NOT NULL DEFAULT '2026-02-03'")
	}
	assert.equal(
		ddl.columnSql(new Column('stamp', precise)),
		"`stamp` datetime(3) NOT NULL DEFAULT '0000-00-00 00:00:00.000'"
	)
	assert.equal(ddl.defaultSql(midnight, precise), "'2026-02-03 00:00:00.000'")
	assert.equal(ddl.defaultSql(new Date('2026-02-03T04:05:06.789Z'), precise), "'2026-02-03 04:05:06.789'")
})
