import { rpc, Contract, Address, scValToNative, Account, TimeoutInfinite, TransactionBuilder, xdr } from "@stellar/stellar-sdk";

const RPC_URL = "https://soroban-testnet.stellar.org";
export const server = new rpc.Server(RPC_URL);
export const CONTRACT_ADDRESS = "CCO7RJLFU2OTIZGYLVIBGE2XRXOKOHWEGECZHKTLOOAOEG2IM3O7K6GZ";

// Correct testnet passphrase
const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";

/**
 * Fetches the poll question, options, and current vote counts from the contract on Testnet.
 * Does not require wallet signature (uses simulated/read-only calls).
 */
export const fetchPollData = async () => {
  const contract = new Contract(CONTRACT_ADDRESS);
  const dummyAccount = new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0");

  try {
    // 1. Fetch Question and Options
    const qTx = new TransactionBuilder(dummyAccount, {
      fee: "100",
      networkPassphrase: TESTNET_PASSPHRASE
    })
      .addOperation(contract.call("get_question"))
      .setTimeout(TimeoutInfinite)
      .build();

    const qSim = await server.simulateTransaction(qTx);
    if (!rpc.Api.isSimulationSuccess(qSim)) {
      throw new Error("Failed to simulate get_question");
    }
    const [question, options] = scValToNative(qSim.result.retval);

    // 2. Fetch Results
    const rTx = new TransactionBuilder(dummyAccount, {
      fee: "100",
      networkPassphrase: TESTNET_PASSPHRASE
    })
      .addOperation(contract.call("get_results"))
      .setTimeout(TimeoutInfinite)
      .build();

    const rSim = await server.simulateTransaction(rTx);
    if (!rpc.Api.isSimulationSuccess(rSim)) {
      throw new Error("Failed to simulate get_results");
    }
    const results = scValToNative(rSim.result.retval);

    return {
      question,
      options,
      results: results.map(val => Number(val)) // Convert BigInt/number to standard numbers
    };
  } catch (error) {
    console.error("fetchPollData failed", error);
    throw error;
  }
};

/**
 * Submits a vote transaction to the contract.
 * Updates transaction status step-by-step: building -> awaiting signature -> submitting -> pending confirmation -> success/failed.
 */
export const voteForOption = async (voterAddress, optionIndex, signTxCallback, onStatusChange) => {
  const contract = new Contract(CONTRACT_ADDRESS);
  
  try {
    // Phase 1: Building & Simulating
    onStatusChange("building");
    
    // Fetch account details to get current sequence number
    let sourceAccount;
    try {
      sourceAccount = await server.getAccount(voterAddress);
    } catch (e) {
      // If account is not found (404), it means it's unfunded on Testnet
      const errStr = JSON.stringify(e);
      if (errStr.includes("404") || errStr.includes("not found") || e.message?.includes("404")) {
        throw new Error("unfunded");
      }
      throw e;
    }

    const voterScVal = new Address(voterAddress).toScVal();
    const optionScVal = xdr.ScVal.scvU32(optionIndex);

    let tx = new TransactionBuilder(sourceAccount, {
      fee: "100", // base simulation fee
      networkPassphrase: TESTNET_PASSPHRASE
    })
      .addOperation(contract.call("vote", voterScVal, optionScVal))
      .setTimeout(TimeoutInfinite)
      .build();

    let simulation = await server.simulateTransaction(tx);
    
    if (!rpc.Api.isSimulationSuccess(simulation)) {
      const errorStr = JSON.stringify(simulation);
      if (errorStr.includes("already voted") || errorStr.includes("Voter has already voted") || errorStr.includes("Voted")) {
        throw new Error("already_voted");
      }
      throw new Error(simulation.error || "Simulation failed");
    }

    // Assemble resources (inject foot print & resource fee)
    tx = rpc.assembleTransaction(tx, simulation).build();

    // Phase 2: Awaiting Signature
    onStatusChange("awaiting signature");
    let signedTxXdr;
    try {
      signedTxXdr = await signTxCallback(tx.toXDR());
    } catch (e) {
      throw new Error("rejected");
    }

    // Phase 3: Submitting
    onStatusChange("submitting");
    const signedTx = TransactionBuilder.fromXDR(signedTxXdr, TESTNET_PASSPHRASE);
    let submitResponse = await server.sendTransaction(signedTx);

    if (submitResponse.status === "ERROR") {
      throw new Error(submitResponse.errorResultXdr || "Submission failed");
    }

    const txHash = submitResponse.hash;

    // Phase 4: Pending Confirmation
    onStatusChange("pending confirmation");
    
    let txStatus;
    for (let i = 0; i < 30; i++) {
      txStatus = await server.getTransaction(txHash);
      if (txStatus.status !== "NOT_FOUND" && txStatus.status !== "PENDING") {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    if (txStatus.status === "SUCCESS") {
      onStatusChange("success", txHash);
      return { success: true, hash: txHash };
    } else {
      throw new Error("failed");
    }
  } catch (error) {
    console.error("voteForOption failed", error);
    onStatusChange("failed", null, error.message);
    throw error;
  }
};
