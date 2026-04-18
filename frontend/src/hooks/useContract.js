import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BASE_FEE,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  Account,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import {
  getAddress,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";

const DEFAULT_RPC_URL = "https://soroban-testnet.stellar.org";
const DEFAULT_HORIZON_URL = "https://horizon-testnet.stellar.org";
const NETWORK_PASSPHRASE = Networks.TESTNET;

export function useContract() {
  const rpcUrl = import.meta.env.VITE_RPC_URL || DEFAULT_RPC_URL;
  const horizonUrl = import.meta.env.VITE_HORIZON_URL || DEFAULT_HORIZON_URL;
  const contractId = (import.meta.env.VITE_CONTRACT_ID || "").trim();

  const server = useMemo(() => new rpc.Server(rpcUrl), [rpcUrl]);
  const contract = useMemo(
    () => (contractId ? new Contract(contractId) : null),
    [contractId]
  );

  const [publicKey, setPublicKey] = useState(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState(null);
  const [freighterInstalled, setFreighterInstalled] = useState(false);
  const [txLoading, setTxLoading] = useState(false);
  const [txError, setTxError] = useState(null);
  const [txSuccess, setTxSuccess] = useState(null);
  const [xlmBalance, setXlmBalance] = useState(null);
  const [manuallyDisconnected, setManuallyDisconnected] = useState(
    () => localStorage.getItem("wallet_disconnected") === "true"
  );

  const isWalletConnected = Boolean(publicKey);

  useEffect(() => {
    let disposed = false;

    async function refreshConnection() {
      try {
        const status = await isConnected();
        setFreighterInstalled(Boolean(status));

        if (!status?.isConnected) {
          if (!disposed) {
            setPublicKey(null);
          }
          return;
        }

        if (manuallyDisconnected) {
          return;
        }

        const addressResult = await getAddress();
        if (!disposed && addressResult?.address) {
          setPublicKey((current) => {
            if (current !== addressResult.address) {
              return addressResult.address;
            }
            return current;
          });
        }
      } catch {
        if (!disposed) {
          setFreighterInstalled(false);
          setPublicKey(null);
        }
      }
    }

    refreshConnection();
    const intervalId = setInterval(refreshConnection, 3000);

    return () => {
      disposed = true;
      clearInterval(intervalId);
    };
  }, [manuallyDisconnected]);

  const connectWallet = useCallback(async () => {
    setWalletLoading(true);
    setWalletError(null);

    localStorage.removeItem("wallet_disconnected");
    setManuallyDisconnected(false);

    try {
      await requestAccess();
      const result = await getAddress();
      if (!result?.address) {
        throw new Error("Gagal mengambil alamat wallet.");
      }

      setPublicKey(result.address);
      return result.address;
    } catch (error) {
      const message = error?.message || "Tidak bisa connect ke Freighter.";
      setWalletError(message);
      throw error;
    } finally {
      setWalletLoading(false);
    }
  }, []);

  const disconnectWallet = useCallback(() => {
    localStorage.setItem("wallet_disconnected", "true");
    setManuallyDisconnected(true);
    setPublicKey(null);
    setWalletError(null);
    setTxError(null);
    setTxSuccess(null);
  }, []);

  const getXLMBalance = useCallback(
    async (address) => {
      const target = address || publicKey;
      if (!target) {
        return "0";
      }

      try {
        const response = await fetch(`${horizonUrl}/accounts/${target}`);
        if (!response.ok) {
          return "0";
        }

        const data = await response.json();
        const balance = data.balances?.find((item) => item.asset_type === "native");
        return balance?.balance || "0";
      } catch {
        return "0";
      }
    },
    [horizonUrl, publicKey]
  );

  useEffect(() => {
    let active = true;

    async function syncBalance() {
      if (!publicKey) {
        setXlmBalance(null);
        return;
      }

      const balance = await getXLMBalance(publicKey);
      if (active) {
        setXlmBalance(balance);
      }
    }

    syncBalance();

    return () => {
      active = false;
    };
  }, [getXLMBalance, publicKey]);

  const readContract = useCallback(
    async (functionName, args = []) => {
      if (!contract) {
        throw new Error("VITE_CONTRACT_ID belum diatur di file .env.");
      }

      try {
        const random = Keypair.random();
        const simulationAccount = new Account(random.publicKey(), "0");

        const transaction = new TransactionBuilder(simulationAccount, {
          fee: BASE_FEE,
          networkPassphrase: NETWORK_PASSPHRASE,
        })
          .addOperation(contract.call(functionName, ...args))
          .setTimeout(30)
          .build();

        const simulation = await server.simulateTransaction(transaction);
        if (rpc.Api.isSimulationError(simulation)) {
          throw new Error(simulation.error);
        }

        return scValToNative(simulation.result?.retval);
      } catch (error) {
        throw new Error(
          error?.message || `Gagal membaca fungsi kontrak: ${functionName}`
        );
      }
    },
    [contract, server]
  );

  const writeContract = useCallback(
    async (functionName, args = []) => {
      if (!contract) {
        throw new Error("VITE_CONTRACT_ID belum diatur di file .env.");
      }

      if (!publicKey) {
        throw new Error("Wallet belum terhubung.");
      }

      setTxLoading(true);
      setTxError(null);
      setTxSuccess(null);

      try {
        const account = await server.getAccount(publicKey);

        const transaction = new TransactionBuilder(account, {
          fee: BASE_FEE,
          networkPassphrase: NETWORK_PASSPHRASE,
        })
          .addOperation(contract.call(functionName, ...args))
          .setTimeout(30)
          .build();

        const simulation = await server.simulateTransaction(transaction);
        if (rpc.Api.isSimulationError(simulation)) {
          throw new Error(simulation.error);
        }

        const prepared = rpc.assembleTransaction(transaction, simulation).build();

        const signResult = await signTransaction(prepared.toXDR(), {
          network: "TESTNET",
          networkPassphrase: NETWORK_PASSPHRASE,
          address: publicKey,
        });

        if (signResult.error) {
          throw new Error(signResult.error);
        }

        const signedTransaction = TransactionBuilder.fromXDR(
          signResult.signedTxXdr,
          NETWORK_PASSPHRASE
        );

        const submission = await server.sendTransaction(signedTransaction);
        if (submission.status === "ERROR") {
          throw new Error("Transaksi gagal dikirim.");
        }

        const confirmation = await waitForConfirmation(server, submission.hash);
        setTxSuccess(confirmation.hash);
        return confirmation;
      } catch (error) {
        const message = error?.message || "Transaksi kontrak gagal.";
        setTxError(message);
        throw new Error(message);
      } finally {
        setTxLoading(false);
      }
    },
    [contract, publicKey, server]
  );

  return {
    contractId,
    rpcUrl,
    publicKey,
    isWalletConnected,
    freighterInstalled,
    walletLoading,
    walletError,
    xlmBalance,
    txLoading,
    txError,
    txSuccess,
    connectWallet,
    disconnectWallet,
    getXLMBalance,
    readContract,
    writeContract,
  };
}

async function waitForConfirmation(server, hash, maxTry = 25) {
  for (let attempt = 0; attempt < maxTry; attempt += 1) {
    const result = await server.getTransaction(hash);
    if (result.status === "SUCCESS") {
      return { success: true, hash };
    }

    if (result.status === "FAILED") {
      throw new Error("Transaksi gagal dikonfirmasi.");
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 2000);
    });
  }

  throw new Error("Timeout konfirmasi transaksi.");
}
