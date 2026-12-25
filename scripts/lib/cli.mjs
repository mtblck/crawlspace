// cli.mjs: arguments and file reading for the command-line scripts.

import { readFileSync } from 'node:fs'

// all('rows') → every value given for --rows; opt('md') → the first, or a default.
export function args(argv) {
  const all = (n) => argv.flatMap((a, i) => (a === `--${n}` && argv[i + 1] && !argv[i + 1].startsWith('--') ? [argv[i + 1]] : []))
  const opt = (n, d) => all(n)[0] ?? d
  const count = (n, d) => {
    const v = Number(opt(n, d))
    if (!Number.isInteger(v) || v < 1) throw new Error(`--${n} needs a whole number of 1 or more, not "${opt(n)}".`)
    return v
  }
  return { all, opt, count, help: argv.includes('--help') || argv.includes('-h') }
}

// Name the file and the option, never the content: a JSON parser's own message
// quotes the text around the fault, and these files can hold personal data.
export function readText(file, flag) {
  try {
    return readFileSync(file, 'utf8')
  } catch (e) {
    throw new Error(`Could not read --${flag} ${file}: ${e.code || 'unreadable'}.`)
  }
}
export function parseWith(parse, file, flag, what) {
  const text = readText(file, flag)
  try {
    return parse(text)
  } catch {
    throw new Error(`Could not read --${flag} ${file}: not valid ${what}.`)
  }
}
export const readJson = (file, flag) => parseWith(JSON.parse, file, flag, 'JSON')
