import test from 'node:test'
import assert from 'node:assert/strict'
import algosdk from 'algosdk'
import { ballot, totals, share, saveReceipt, readReceipt } from '../src/vote.ts'

const sender = algosdk.encodeAddress(new Uint8Array(32))
const params = { genesisID: 'testnet-v1.0', firstValid: 1n, lastValid: 100n, fee: 1000n, minFee: 1000n, flatFee: true }

for (const [choice, selector] of [['A', 'e57eaeaf'], ['B', '66c5c741']]) {
  test('option ' + choice + ' calls only its contract method', () => {
    const txn = ballot(sender, choice, params)
    assert.equal(txn.type, 'appl')
    assert.equal(txn.applicationCall.appIndex, 753090022n)
    assert.equal(txn.applicationCall.onComplete, 0)
    assert.deepEqual(txn.applicationCall.appArgs.map(arg => Buffer.from(arg).toString('hex')), [selector])
    assert.equal(txn.reKeyTo, undefined)
    assert.equal(txn.fee, 1000n)
  })
}

test('rejects other networks, high fees and unknown options', () => {
  assert.throws(() => ballot(sender, 'A', { ...params, genesisID: 'mainnet-v1.0' }), /TestNet/)
  assert.throws(() => ballot(sender, 'A', { ...params, fee: 1001n }), /Fee/)
  assert.throws(() => ballot(sender, 'C', params), /choice/)
})

const entry = (key, uint) => ({ key: new TextEncoder().encode(key), value: { type: 2, uint } })
test('reads zero and repeated votes without losing uint64 precision', () => {
  const count = 9007199254740993n
  assert.deepEqual(totals([entry('option_b', 0n), entry('option_a', count)]), { A: count, B: 0n })
})
test('missing or invalid counters never appear as zero', () => {
  assert.throws(() => totals([]))
  assert.throws(() => totals([entry('option_a', 0n), entry('option_b', '0')]))
})

test('poll shares handle empty polls and large counters', () => {
  assert.equal(share(0n, 0n), 0)
  assert.equal(share(2n, 3n), 66.67)
  assert.equal(share(2n ** 63n, 2n ** 64n), 50)
})

test('restore the signed transaction ID after reload until explicitly resolved', () => {
  const data = new Map()
  const store = { getItem: k => data.get(k), setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) }
  const id = ballot(sender, 'A', params).txID()
  saveReceipt(store, id)
  assert.equal(readReceipt(store), id)
  saveReceipt(store, '')
  assert.equal(readReceipt(store), '')
  saveReceipt(store, 'malformed')
  assert.equal(readReceipt(store), '')
})
