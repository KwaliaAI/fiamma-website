import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

test('integrity gate authenticates through an admin-generated link without an Auth send', async () => {
  const source = readFileSync(new URL('../scripts/promise_integrity_gate.mjs', import.meta.url), 'utf8')
  const functionSource = source.slice(source.indexOf('async function runSingleAccount('), source.indexOf('\nfunction buildReport('))
  const calls = []
  let claim = 0
  const books = [{ title_id: 'book1', slug: 'book1' }, { title_id: 'book2', slug: 'book2' }]
  const data = (value) => ({ data: value, error: null })
  const anonClient = {
    auth: {
      // No signInWithOtp implementation: the test fails if the gate sends Auth email again.
      verifyOtp: async (args) => { calls.push(args); return data({}) },
      getUser: async () => data({ user: { id: 'mock-user' } }),
      signOut: async () => {},
    },
    from: (table) => ({
      upsert: async () => data({}),
      select: () => ({ eq: () => table === 'fiamma_reader_profiles'
        ? { maybeSingle: async () => data({ gift_credits_remaining: 0, gift_credits_total: 2 }) }
        : Promise.resolve(data([{ book_id: 'book1' }, { book_id: 'book2' }])) }),
    }),
  }
  const adminClient = { auth: { admin: {
    createUser: async () => data({ user: { id: 'mock-user' } }),
    generateLink: async (args) => { calls.push(args); return data({ properties: { email_otp: 'mock-otp' } }) },
    deleteUser: async () => {},
  } } }
  const context = vm.createContext({
    redactEmail: () => 'mock', nowIso: () => 'mock-time',
    subscribeToMailerLite: async () => {},
    waitForMailerLiteSend: async () => ({ sent: 1, groups: [], ok: true }),
    deleteMailerLiteSubscriber: async () => {},
    claimUnlock: async () => ({ status: ['unlocked', 'already_unlocked', 'unlocked', 'no_credits'][claim++] }),
  })
  vm.runInContext(functionSource, context)
  const result = await context.runSingleAccount(1, { anonClient, adminClient, books, noCreditsProbeBookId: 'none', runId: 'mock', redirectBase: 'https://reader.example.test' })
  assert.equal(result.pass, true, result.notes.join(', '))
  assert.equal(calls[0].type, 'magiclink')
  assert.equal(calls[1].token, 'mock-otp')
  assert.equal(calls[1].type, 'email')
})
