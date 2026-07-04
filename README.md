# Stellar Soroban Live Poll DApp

This project is a decentralized, real-time "Live Poll" voting application built on the Stellar Soroban Testnet. It is designed as a submission for the Stellar dApp Challenge **"Level 2 – Yellow Belt."**

---

## ✅ Submission Checklist

*   **Public GitHub Repository**: [Link to Repository](https://github.com/ajayprakash0908/live-poll-dapp) (Placeholder - Replace with your actual repository URL)
*   **README with Setup Instructions**: Documented below in the **Setup and Local Run** section.
*   **Minimum 2+ Meaningful Commits**: Captured below in the **Git Commit History** section.
*   **Deployed Contract Address**: `CCO7RJLFU2OTIZGYLVIBGE2XRXOKOHWEGECZHKTLOOAOEG2IM3O7K6GZ` (Verifiable on [StellarExpert Explorer](https://stellar.expert/explorer/testnet/contract/CCO7RJLFU2OTIZGYLVIBGE2XRXOKOHWEGECZHKTLOOAOEG2IM3O7K6GZ) or [Stellar Lab](https://lab.stellar.org/r/testnet/contract/CCO7RJLFU2OTIZGYLVIBGE2XRXOKOHWEGECZHKTLOOAOEG2IM3O7K6GZ))
*   **Transaction Hash of a Contract Call**: `e1d8c8688afc5795586a3b231651fc46ada671cef0320b5c8a719e1eee2285df` (Verifiable on [StellarExpert Explorer](https://stellar.expert/explorer/testnet/tx/e1d8c8688afc5795586a3b231651fc46ada671cef0320b5c8a719e1eee2285df))
*   **Screenshot of Available Wallet Options**: Displayed below in the **Wallet Connect Selector Modal** section.
*   **Live Demo (Optional)**: [Live Demo Link (Optional)]

---

## 📷 Visual Gallery & Screenshots

### 1. Wallet Connect Selector Modal (Required)
The application integrates `@creit.tech/stellar-wallets-kit` V2 configured for Testnet, providing support for Freighter, xBull, and Albedo wallets via its selection modal:

![Stellar Wallet Options Mockup](./wallet_options.png)

### 2. Live Poll Results Dashboard
A premium dark-themed interface showcasing current question tallies with responsive gradient percentage bars:

![Live Poll Results Mockup](./dashboard_results.png)

### 3. Active Transaction Progress Tracker
A step-by-step interactive status board tracking execution phases in real-time (`Prepare` &rarr; `Sign` &rarr; `Submit` &rarr; `Confirm`):

![Transaction Progress Tracker Mockup](./transaction_tracker.png)

---

## 🚀 Deployed Contract Metadata (Testnet)

*   **Network**: Stellar Testnet (RPC Server: `https://soroban-testnet.stellar.org`)
*   **Network Passphrase**: `Test SDF Network ; September 2015`
*   **Contract ID**: `CCO7RJLFU2OTIZGYLVIBGE2XRXOKOHWEGECZHKTLOOAOEG2IM3O7K6GZ`
*   **WASM Hash**: `bad3bbb72074b7bf4a7dd7790de9ce7f7a2b560e594794b6ed4ceed16bb36afe`
*   **Initialization Transaction Hash**: `e1d8c8688afc5795586a3b231651fc46ada671cef0320b5c8a719e1eee2285df`
*   **Active Question**: *"What is your favorite programming language?"*
*   **Active Options**: `["Rust", "JavaScript", "Python", "Go"]`

---

## 🛠️ Smart Contract Compilation & Deployment Instructions

The smart contract is written in Rust using the Soroban SDK. The following commands were executed to test, build, and deploy the contract:

### 1. Run Unit Tests
```bash
cd contracts/poll
cargo test
```

### 2. Compile Contract to WASM
```bash
cargo build --target wasm32-unknown-unknown --release
```
*Optimized WASM size is approximately 16 KB.*

### 3. Deploy to Testnet
Configure the Testnet network in the Stellar CLI:
```bash
stellar network add testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"
```

Generate and fund the deployer identity:
```bash
stellar keys generate deployer --network testnet --fund
```

Deploy the compiled contract:
```bash
stellar contract deploy \
  --wasm contracts/poll/target/wasm32-unknown-unknown/release/soroban_poll_contract.wasm \
  --source deployer \
  --network testnet
```

### 4. Initialize Poll
```bash
stellar contract invoke \
  --id CCO7RJLFU2OTIZGYLVIBGE2XRXOKOHWEGECZHKTLOOAOEG2IM3O7K6GZ \
  --source deployer \
  --network testnet \
  -- create_poll \
  --admin GA45I3D5FROQVRR2JLG3PHZB7T5ZLZSHU5H2FLYB2AAMTGO6B3JLSHMR \
  --question-file-path question.json \
  --options-file-path options.json
```

---

## 💻 Setup and Local Run

The frontend is a modern React application bootstrapped with Vite, styled with a high-fidelity glassmorphism dark theme in vanilla CSS.

### Prerequisites
- Node.js (v18+)
- NPM (v9+)

### Installation
Some package dependencies contain post-install setup scripts that require a Unix environment. To install successfully on Windows without environment compilation errors, execute:
```bash
npm install --ignore-scripts --prefix frontend
```

### Running Developer Server
Run the local Vite server using:
```bash
npm run dev --prefix frontend
```
*Access the application at: `http://localhost:5173/`*

### Build Production Bundle
To build the compiled, optimized client assets in `frontend/dist/`:
```bash
npm run build --prefix frontend
```

---

## 📝 Git Commit History

The repository has been structured using incremental, clean commits:

1.  **Commit #1**: `a68c6f3474762d5aec5415d9f6222277259f8ce7`
    -   *Message*: `"contract: implement poll voting logic"`
    -   *Details*: Added core Soroban smart contract, double-voting prevention, ledger storage handling, event emission, and passed all unit tests.
2.  **Commit #2**: `601bd8109bdc4301b5dd622bf06090866e166b81`
    -   *Message*: `"frontend: implement live poll React/Vite app with StellarWalletsKit and Soroban SDK"`
    -   *Details*: Scaffolded frontend dashboard with real-time polling, Wallet connect picker modal support (Freighter, xBull, Albedo), cast vote tx tracker stages, HSL styling design tokens, and custom error display banners.
