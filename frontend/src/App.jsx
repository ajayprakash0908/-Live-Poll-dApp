import React, { useState, useEffect, useRef } from "react";
import { connectWallet, disconnectWallet, signTx, TESTNET_PASSPHRASE } from "./lib/wallet";
import { fetchPollData, voteForOption } from "./lib/soroban";

function App() {
  // Wallet state
  const [connected, setConnected] = useState(false);
  const [address, setAddress] = useState("");
  const [walletId, setWalletId] = useState("");
  const [walletName, setWalletName] = useState("");

  // Poll state
  const [question, setQuestion] = useState("Loading poll question...");
  const [options, setOptions] = useState([]);
  const [results, setResults] = useState([]);
  const [totalVotes, setTotalVotes] = useState(0);
  const [userVoted, setUserVoted] = useState(false);

  // Transaction state
  const [txStatus, setTxStatus] = useState("idle"); // idle | building | awaiting signature | submitting | pending confirmation | success | failed
  const [txHash, setTxHash] = useState("");

  // Error state
  const [errorType, setErrorType] = useState(null); // wallet_not_found | rejected | unfunded | already_voted | network
  const [errorDesc, setErrorDesc] = useState("");

  // Refs for tracking active polling
  const pollingInterval = useRef(null);

  // Load poll data on startup
  useEffect(() => {
    loadPollData();
    // Start real-time polling every 5 seconds
    startPolling();

    return () => stopPolling();
  }, []);

  // Update total votes whenever results change
  useEffect(() => {
    if (results.length > 0) {
      setTotalVotes(results.reduce((a, b) => a + b, 0));
    }
  }, [results]);

  // Check if connected address has already voted
  useEffect(() => {
    if (address) {
      const votedKey = `voted_${address.toLowerCase()}`;
      if (localStorage.getItem(votedKey)) {
        setUserVoted(true);
      } else {
        setUserVoted(false);
      }
    } else {
      setUserVoted(false);
    }
  }, [address]);

  const loadPollData = async () => {
    try {
      const data = await fetchPollData();
      setQuestion(data.question);
      setOptions(data.options);
      setResults(data.results);
      setErrorType(null); // Clear network errors on success
    } catch (e) {
      console.error("Failed to load poll data", e);
      setErrorType("network");
      setErrorDesc("Could not connect to Stellar Soroban Testnet. Check your internet connection.");
    }
  };

  const startPolling = () => {
    stopPolling();
    pollingInterval.current = setInterval(() => {
      // Only poll if not actively submitting a transaction
      if (txStatus === "idle" || txStatus === "success" || txStatus === "failed") {
        loadPollData();
      }
    }, 5000);
  };

  const stopPolling = () => {
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
    }
  };

  const handleConnect = async () => {
    setErrorType(null);
    try {
      const walletState = await connectWallet();
      setAddress(walletState.address);
      setWalletId(walletState.walletId);
      setWalletName(walletState.walletName);
      setConnected(true);
    } catch (e) {
      console.error("Wallet connection failed", e);
      const errStr = e.message || JSON.stringify(e);
      if (errStr.includes("not found") || errStr.includes("install") || errStr.includes("installed")) {
        setErrorType("wallet_not_found");
        setErrorDesc("We couldn't detect any Stellar wallet extension. Please install one of the supported wallets below.");
      } else if (errStr.includes("reject") || errStr.includes("cancel") || errStr.includes("user")) {
        setErrorType("rejected");
        setErrorDesc("Wallet connection request was cancelled.");
      } else {
        setErrorType("network");
        setErrorDesc("Network error occurred while connecting. Please try again.");
      }
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnectWallet();
    } catch (e) {
      console.error("Wallet disconnect failed", e);
    } finally {
      setConnected(false);
      setAddress("");
      setWalletId("");
      setWalletName("");
      setTxStatus("idle");
      setTxHash("");
      setErrorType(null);
    }
  };

  const handleVote = async (optionIndex) => {
    setErrorType(null);
    setTxHash("");
    
    // Safety check
    if (!connected || !address) {
      setErrorType("rejected");
      setErrorDesc("Please connect your wallet first before voting.");
      return;
    }

    try {
      const signCallback = async (xdr) => {
        return await signTx(xdr, address);
      };

      const statusCallback = (status, hash = "", errorMsg = "") => {
        setTxStatus(status);
        if (hash) setTxHash(hash);
        
        if (status === "success") {
          // Record vote locally
          localStorage.setItem(`voted_${address.toLowerCase()}`, "true");
          setUserVoted(true);
          // Trigger immediate data refresh
          loadPollData();
        }
      };

      await voteForOption(address, optionIndex, signCallback, statusCallback);
    } catch (e) {
      console.error("Voting failed", e);
      const errMsg = e.message || "";
      if (errMsg === "rejected") {
        setErrorType("rejected");
        setErrorDesc("You cancelled the transaction signature request.");
      } else if (errMsg === "unfunded") {
        setErrorType("unfunded");
        setErrorDesc(`Your account (${address.slice(0, 6)}...${address.slice(-6)}) is not funded on Testnet.`);
      } else if (errMsg === "already_voted") {
        setErrorType("already_voted");
        setErrorDesc("Double-voting is prevented. You have already voted in this poll.");
        localStorage.setItem(`voted_${address.toLowerCase()}`, "true");
        setUserVoted(true);
      } else {
        setErrorType("network");
        setErrorDesc("Transaction execution failed or RPC network timed out. Please retry.");
      }
    }
  };

  // Helper to format public keys
  const truncateKey = (key) => {
    if (!key) return "";
    return `${key.slice(0, 6)}...${key.slice(-6)}`;
  };

  // Helper to calculate vote percentage
  const getPercentage = (count) => {
    if (totalVotes === 0) return 0;
    return Math.round((count / totalVotes) * 100);
  };

  return (
    <div className="app-container">
      {/* Header section */}
      <header className="header">
        <h1>Live Poll DApp</h1>
        <p>A decentralized, real-time voting application powered by Stellar Soroban smart contracts.</p>
      </header>

      {/* Wallet connection banner */}
      <section className="glass-card">
        {!connected ? (
          <div style={{ textAlign: "center", padding: "10px 0" }}>
            <h3 style={{ margin: "0 0 15px 0", color: "#cbd5e1" }}>Connect your wallet to participate</h3>
            <button className="btn btn-primary" onClick={handleConnect}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path d="M12 2v9M8 5l4-4 4 4"></path>
              </svg>
              Select Wallet
            </button>
          </div>
        ) : (
          <div className="wallet-bar">
            <div className="wallet-info">
              <span className="wallet-badge">{walletName}</span>
              <span className="wallet-key">{truncateKey(address)}</span>
            </div>
            <button className="btn btn-outline-danger" onClick={handleDisconnect}>
              Disconnect
            </button>
          </div>
        )}
      </section>

      {/* Custom visual error banners */}
      {errorType && (
        <section>
          {errorType === "wallet_not_found" && (
            <div className="error-banner err-wallet-not-found">
              <div className="error-banner-title">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                Wallet Extension Not Found
              </div>
              <div className="error-banner-desc">
                {errorDesc}
                <div style={{ marginTop: "12px", display: "flex", gap: "15px", flexWrap: "wrap" }}>
                  <a href="https://www.freighter.app/" target="_blank" rel="noreferrer">Get Freighter</a>
                  <a href="https://xbull.app/" target="_blank" rel="noreferrer">Get xBull</a>
                  <a href="https://albedo.link/" target="_blank" rel="noreferrer">Get Albedo</a>
                </div>
              </div>
            </div>
          )}

          {errorType === "rejected" && (
            <div className="error-banner err-rejected">
              <div className="error-banner-title">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                Request Cancelled
              </div>
              <div className="error-banner-desc">{errorDesc}</div>
            </div>
          )}

          {errorType === "unfunded" && (
            <div className="error-banner err-unfunded">
              <div className="error-banner-title">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                Account Unfunded
              </div>
              <div className="error-banner-desc">
                {errorDesc} Use the Stellar Lab Friendbot to fund your address with testnet XLM so you can pay transaction fees.
                <div style={{ marginTop: "8px" }}>
                  <a href={`https://lab.stellar.org/r/testnet/friendbot?addr=${address}`} target="_blank" rel="noreferrer">
                    Fund Account on Friendbot &rarr;
                  </a>
                </div>
              </div>
            </div>
          )}

          {errorType === "already_voted" && (
            <div className="error-banner err-already-voted">
              <div className="error-banner-title">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                Double-Voting Blocked
              </div>
              <div className="error-banner-desc">{errorDesc} Your vote has already been submitted and verified on the ledger.</div>
            </div>
          )}

          {errorType === "network" && (
            <div className="error-banner err-network">
              <div className="error-banner-title">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>
                Stellar Network Error
              </div>
              <div className="error-banner-desc">
                {errorDesc}
                <br />
                <button className="btn btn-retry" onClick={loadPollData}>
                  Retry Connection
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Poll Results Section */}
      <section className="glass-card">
        <h2 className="poll-question">{question}</h2>

        <div className="results-list">
          {options.map((option, index) => {
            const count = results[index] || 0;
            const percent = getPercentage(count);
            return (
              <div key={index} className="result-row">
                <div className="result-meta">
                  <span className="option-name">{option}</span>
                  <span className="vote-stats">
                    {count} {count === 1 ? "vote" : "votes"} ({percent}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-bar" style={{ width: `${percent}%` }}></div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="total-votes-label">
          Total Votes: {totalVotes} &bull; Polls refresh automatically in real-time
        </div>
      </section>

      {/* Vote Casting Section */}
      <section className="glass-card">
        <h2 style={{ fontSize: "1.5rem", fontWeight: "600", margin: "0 0 20px 0", color: "white" }}>Cast Your Vote</h2>
        
        {!connected ? (
          <p style={{ color: "#64748b", margin: 0, textAlign: "center", padding: "10px" }}>
            Please connect your wallet above to cast your vote.
          </p>
        ) : userVoted ? (
          <p style={{ color: "#00e676", margin: 0, textAlign: "center", padding: "10px", fontWeight: "500" }}>
            ✓ Thank you! Your vote has been recorded on the blockchain.
          </p>
        ) : (
          <div className="vote-grid">
            {options.map((option, index) => (
              <button
                key={index}
                className="vote-btn"
                onClick={() => handleVote(index)}
                disabled={txStatus !== "idle" && txStatus !== "success" && txStatus !== "failed"}
              >
                <span>{option}</span>
                <span className="vote-icon">→</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Transaction status tracker section */}
      {txStatus !== "idle" && (
        <section className="glass-card">
          <div className="tx-tracker">
            <div className="tx-header">Transaction Progress</div>
            
            <div className="steps-container">
              {/* Progress Line */}
              <div className="steps-line"></div>
              <div
                className="steps-line-fill"
                style={{
                  width: 
                    txStatus === "building" ? "5%" :
                    txStatus === "awaiting signature" ? "33%" :
                    txStatus === "submitting" ? "66%" :
                    txStatus === "pending confirmation" ? "85%" :
                    txStatus === "success" || txStatus === "failed" ? "90%" : "0%"
                }}
              ></div>

              {/* Step Nodes */}
              <div className={`step-node ${
                txStatus !== "idle" ? "active" : ""
              } ${
                txStatus !== "building" && txStatus !== "idle" ? "completed" : ""
              }`}>1</div>

              <div className={`step-node ${
                txStatus === "awaiting signature" || txStatus === "submitting" || txStatus === "pending confirmation" || txStatus === "success" ? "active" : ""
              } ${
                txStatus === "submitting" || txStatus === "pending confirmation" || txStatus === "success" ? "completed" : ""
              }`}>2</div>

              <div className={`step-node ${
                txStatus === "submitting" || txStatus === "pending confirmation" || txStatus === "success" ? "active" : ""
              } ${
                txStatus === "pending confirmation" || txStatus === "success" ? "completed" : ""
              }`}>3</div>

              <div className={`step-node ${
                txStatus === "success" ? "completed" : txStatus === "failed" ? "active" : ""
              }`}>✓</div>
            </div>

            <div className="step-labels">
              <span className={`step-label ${txStatus === "building" ? "active" : ""}`}>Prepare</span>
              <span className={`step-label ${txStatus === "awaiting signature" ? "active" : ""}`}>Sign</span>
              <span className={`step-label ${txStatus === "submitting" || txStatus === "pending confirmation" ? "active" : ""}`}>Submit</span>
              <span className={`step-label ${txStatus === "success" || txStatus === "failed" ? "active" : ""}`}>Confirm</span>
            </div>

            {/* Current status detail message */}
            <div className="tx-message">
              {txStatus !== "success" && txStatus !== "failed" && <div className="spinner"></div>}
              
              {txStatus === "building" && <span>Building and simulating transaction on Testnet...</span>}
              {txStatus === "awaiting signature" && <span>Awaiting your signature in the connected wallet...</span>}
              {txStatus === "submitting" && <span>Submitting transaction to Stellar network...</span>}
              {txStatus === "pending confirmation" && <span>Transaction submitted. Polling ledger for confirmation...</span>}
              
              {txStatus === "success" && (
                <div>
                  <span style={{ color: "#00e676", fontWeight: "600" }}>✓ Transaction succeeded! </span>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="tx-link"
                  >
                    View on StellarExpert Explorer
                  </a>
                </div>
              )}

              {txStatus === "failed" && (
                <div>
                  <span style={{ color: "#ff3366", fontWeight: "600" }}>✗ Transaction failed.</span>
                  <div style={{ fontSize: "0.85rem", marginTop: "5px", color: "#64748b" }}>
                    The transaction was rejected by the network or the contract. Check your balance and try again.
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default App;
