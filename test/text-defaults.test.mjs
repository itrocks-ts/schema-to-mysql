import assert            from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test }          from 'node:test'

const require = createRequire(import.meta.url)
const { Column, Type } = require('@itrocks/schema')
const { SchemaToMysql } = require('../cjs/schema-to-mysql.js')

test('TEXT and BLOB defaults use expressions while short and null defaults remain literals', () => {
	const ddl = new SchemaToMysql()
	for (const length of [256, 65_536, 16_777_216]) {
		for (const type of [Type.string(length), Type.binary(length)]) {
			const sqlType = ddl.typeSql(type)
			const expression = /text|blob/.test(sqlType)
			for (const value of ['', "it's ready"]) {
				const column = new Column('value', type, { canBeNull: false, default: value })
				const literal = ddl.defaultSql(value)
				assert.equal(ddl.columnSql(column), '\x60value\x60 ' + sqlType + ' NOT NULL DEFAULT '
					+ (expression ? '(' + literal + ')' : literal))
			}
			const nullable = new Column('value', type, { canBeNull: true, default: null })
			assert.equal(ddl.columnSql(nullable), '\x60value\x60 ' + sqlType + ' DEFAULT NULL')
		}
	}
	for (const type of [Type.string(255), Type.binary(255, true)]) {
		const column = new Column('value', type, { default: 'short' })
		assert.equal(ddl.columnSql(column), '\x60value\x60 ' + ddl.typeSql(type) + " NOT NULL DEFAULT 'short'")
	}
})
