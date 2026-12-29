import algosdk from 'algosdk'

export const appId = 753090022
export const algod = new algosdk.Algodv2('', 'https://testnet-api.algonode.cloud', '')
export type Choice = 'A' | 'B'

type Entry = { key: Uint8Array, value: { type: number | bigint, uint: bigint } }

export function totals(state: Entry[] = []) {
  function count(key: string) {
    const value = state.find(entry => new TextDecoder().decode(entry.key) === key)?.value
    if (!value || Number(value.type) !== 2 || typeof value.uint !== 'bigint') {
      throw new Error('Unexpected voting state')
    }
    return value.uint
  }
  return { A: count('option_a'), B: count('option_b') }
}

export function ballot(sender: string, choice: Choice, params: algosdk.SuggestedParams) {
  if (params.genesisID !== 'testnet-v1.0') throw new Error('Expected Algorand TestNet')
  if (choice !== 'A' && choice !== 'B') throw new Error('Invalid choice')
  const method = algosdk.ABIMethod.fromSignature(choice === 'A' ? 'vote_a()void' : 'vote_b()void')
  const txn = algosdk.makeApplicationNoOpTxnFromObject({
    sender, appIndex: appId, suggestedParams: params, appArgs: [method.getSelector()],
  })
  if (txn.fee > 1000n) throw new Error('Fee exceeds 0.001 ALGO')
  return txn
}

// Round to basis points only after multiplying, so uint64 counts stay exact.
export function share(count: bigint, total: bigint) {
  if (total === 0n) return 0
  return Number((count * 10000n + total / 2n) / total) / 100
}

const receiptKey = 'testnet:' + appId + ':pending'

export function readReceipt(store: Storage): string {
  const value = store.getItem(receiptKey) || ''
  return /^[A-Z2-7]{52}$/.test(value) ? value : ''
}

export function saveReceipt(store: Storage, id: string) {
  if (id) store.setItem(receiptKey, id)
  else store.removeItem(receiptKey)
}
