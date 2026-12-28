# Voting DApp · Algorand TestNet

A two-option poll built by Pranet Pallati with React, TypeScript, Vite and an Algorand Python ARC-4 contract. The frontend targets TestNet application **753090022**.

## Run locally

Use Node.js 24 and npm. From the repository root run

```sh
cd projects/voting-dapp
npm ci
npm run dev
```

Open the local URL printed by Vite. Results come from the application's global state through the public AlgoNode TestNet endpoint. Refresh to see new votes. Reading totals requires no wallet or transaction.

## Cast a test vote

1. Select TestNet in Pera Wallet and connect a funded test account.
2. Choose A or B. Verify the network, application ID and fee in your wallet before signing. The client rejects fees above 0.001 TestNet ALGO.
3. Wait for confirmation. If confirmation is uncertain, check the displayed transaction ID before retrying.

**Repeat votes count.** Each successful call increments one counter. There is no per-account limit or secret ballot. This is a demonstration, unsuitable for binding elections. Never paste recovery phrases into the app.

## Verify locally

From the frontend directory run

```sh
node --test tests/vote.mjs
npm run build
```

CI runs these offline checks after installing dependencies. Tests inspect unsigned transactions and sample state. They do not establish live deployment availability or wallet compatibility.

See the [contract](projects/voting-dapp/smart_contracts/hello_world/contract.py) and [frontend notes](projects/voting-dapp/README.md). No deployment is required to run the UI.
