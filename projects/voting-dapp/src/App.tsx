import { useCallback, useEffect, useRef, useState } from 'react'
import { NetworkId, WalletId, WalletManager, WalletProvider, useWallet } from '@txnlab/use-wallet-react'
import algosdk from 'algosdk'
import { algod, appId, ballot, readReceipt, saveReceipt, share, totals, type Choice } from './vote'

const manager = new WalletManager({ wallets: [WalletId.PERA], defaultNetwork: NetworkId.TESTNET })

export default function App() {
  return <WalletProvider manager={manager}><Poll /></WalletProvider>
}

function Poll() {
  const { wallets, activeWallet, activeAddress, transactionSigner } = useWallet()
  const [votes, setVotes] = useState<ReturnType<typeof totals>>()
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState('')
  const [pending, setPending] = useState(() => {
    try { return readReceipt(localStorage) } catch { return '' }
  })
  const request = useRef(0)

  const refresh = useCallback(async () => {
    const id = ++request.current
    setReading(true)
    setError('')
    try {
      const app = await algod.getApplicationByID(appId).do()
      const result = totals(app.params.globalState)
      if (id === request.current) {
        setVotes(result)
        setUpdated(new Date().toLocaleTimeString())
      }
    } catch {
      if (id === request.current) {
        setError('Could not read the poll. Check your connection and refresh.')
      }
    } finally {
      if (id === request.current) setReading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  async function connect() {
    setBusy(true)
    setMessage('')
    try {
      if (activeWallet) await activeWallet.disconnect()
      else await wallets[0].connect()
    } catch {
      setMessage('Wallet request cancelled or unavailable. Check Pera and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function checkReceipt() {
    setBusy(true)
    try {
      const info = await algod.pendingTransactionInformation(pending).do()
      if (info.confirmedRound || info.poolError) {
        saveReceipt(localStorage, '')
        setPending('')
        setMessage(info.confirmedRound ? 'Confirmed in round ' + info.confirmedRound : 'Transaction rejected by TestNet.')
        await refresh()
      } else setMessage('Still pending. Check again before voting.')
    } catch { setMessage('Status unavailable. Verify the transaction in the explorer.') }
    finally { setBusy(false) }
  }

  async function vote(choice: Choice) {
    if (!activeAddress || busy || !votes || reading || error || pending) return
    setBusy(true)
    let submitted = ''
    try {
      setMessage('Preparing your vote…')
      const txn = ballot(activeAddress, choice, await algod.getTransactionParams().do())
      setMessage('Review option ' + choice + ' in Pera.')
      const [signed] = await transactionSigner([txn], [0])
      if (!signed || algosdk.decodeSignedTransaction(signed).txn.txID() !== txn.txID()) {
        throw new Error('Invalid wallet response')
      }
      saveReceipt(localStorage, txn.txID())
      submitted = txn.txID()
      setPending(submitted)
      setMessage('Waiting for confirmation… ' + submitted)
      await algod.sendRawTransaction(signed).do()
      await algosdk.waitForConfirmation(algod, submitted, 6)
      saveReceipt(localStorage, '')
      setPending('')
      setMessage('Option ' + choice + ' confirmed. Transaction ' + submitted)
      await refresh()
    } catch {
      setPending(submitted)
      setMessage(submitted
        ? 'Confirmation unknown. Check this transaction before voting again: ' + submitted
        : 'Vote cancelled or unavailable. Check TestNet, your wallet and the network fee.')
    } finally {
      setBusy(false)
    }
  }

  const total = votes && votes.A + votes.B
  return <main>
    <header>ALGORAND TESTNET · APP {appId}</header>
    <h1>Community poll</h1>
    <p>Each vote increments one counter. Repeat votes count. Each submission costs up to 0.001 TestNet ALGO.</p>
    {activeAddress && <small>{activeAddress}</small>}
    <button disabled={busy || (!activeWallet && !wallets.length)} onClick={connect}>
      {activeWallet ? 'Disconnect' : 'Connect Pera Wallet'}
    </button>
    {updated && <p className="stamp">{error ? 'Last known results' : 'Updated'} · {updated}</p>}
    <section aria-label="Poll results" aria-busy={reading}>
      <h2>{total === undefined ? 'Results' : total.toString() + ' votes'}</h2>
      {(['A', 'B'] as const).map(choice => <article key={choice}>
        <div className="row"><strong>Option {choice} · {votes?.[choice].toString() ?? '—'}</strong>
          <span>{votes && total !== undefined ? share(votes[choice], total) + '%' : '—'}</span>
        </div>
        <progress aria-label={'Option ' + choice + ' share'} max={100}
          value={votes && total ? share(votes[choice], total) : 0} />
        <button disabled={!activeAddress || busy || reading || !votes || !!error || !!pending} onClick={() => vote(choice)}>
          Vote {choice}
        </button>
      </article>)}
      <button disabled={reading || busy} onClick={refresh}>{reading ? 'Loading…' : 'Refresh results'}</button>
    </section>
    {error && <p role="alert">{error}</p>}
    <p role="status">{message}</p>
    {pending && <aside>
      <strong>Confirm the previous transaction before voting again.</strong>
      <p>Transaction ID <code>{pending}</code></p>
      <a href={'https://testnet.explorer.perawallet.app/tx/' + pending + '/'} target="_blank" rel="noreferrer">View on TestNet</a>
      <button disabled={reading || busy} onClick={checkReceipt}>Check status</button>
      <button disabled={reading || busy} onClick={() => {
        try { saveReceipt(localStorage, '') } catch { setMessage('Browser storage unavailable.'); return }
        setPending('')
        setMessage('')
        void refresh()
      }}>I checked the transaction · Refresh</button>
    </aside>}
  </main>
}
