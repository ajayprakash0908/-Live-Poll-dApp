import { StellarWalletsKit, Networks } from "@creit.tech/stellar-wallets-kit";
import { FreighterModule } from "@creit.tech/stellar-wallets-kit/modules/freighter";
import { AlbedoModule } from "@creit.tech/stellar-wallets-kit/modules/albedo";
import { xBullModule } from "@creit.tech/stellar-wallets-kit/modules/xbull";

// Passphrase for Testnet: "Test SDF Network ; September 2015"
export const TESTNET_PASSPHRASE = Networks.TESTNET;

let initialized = false;

export const initWalletKit = () => {
  if (initialized) return;
  StellarWalletsKit.init({
    network: Networks.TESTNET,
    modules: [
      new FreighterModule(),
      new AlbedoModule(),
      new xBullModule()
    ]
  });
  initialized = true;
};

/**
 * Opens the Stellar Wallets Kit selection modal and connects the selected wallet.
 * Returns the public address and the wallet ID of the selected wallet.
 */
export const connectWallet = async () => {
  initWalletKit();
  try {
    const { address } = await StellarWalletsKit.authModal();
    // Retrieve selected module details
    const module = StellarWalletsKit.selectedModule;
    return {
      address,
      walletId: module?.id || "unknown",
      walletName: module?.name || "Connected Wallet"
    };
  } catch (error) {
    console.error("Wallet connection failed", error);
    throw error;
  }
};

/**
 * Disconnects the current wallet session.
 */
export const disconnectWallet = async () => {
  initWalletKit();
  try {
    await StellarWalletsKit.disconnect();
  } catch (error) {
    console.error("Wallet disconnect failed", error);
    throw error;
  }
};

/**
 * Signs a transaction XDR with the selected wallet.
 * @param {string} xdr base64 transaction XDR
 * @param {string} address public key of the connected account
 * @returns {Promise<string>} signed transaction XDR
 */
export const signTx = async (xdr, address) => {
  initWalletKit();
  try {
    const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, {
      networkPassphrase: TESTNET_PASSPHRASE,
      address
    });
    return signedTxXdr;
  } catch (error) {
    console.error("Transaction signing failed", error);
    throw error;
  }
};
