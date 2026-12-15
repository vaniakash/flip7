import { randomBytes, scryptSync } from 'node:crypto'
import { readFileSync } from 'node:fs'
if (process.stdin.isTTY) throw Error('Pipe the admin password through standard input.')
const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '')
if (!password || password.length > 128) throw Error('Use 1–128 characters.')
const salt = randomBytes(16).toString('hex')
console.log(
  salt + ':' + scryptSync(password, salt, 64, { N: 32768, maxmem: 67108864 }).toString('hex'),
)
