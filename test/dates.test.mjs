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
