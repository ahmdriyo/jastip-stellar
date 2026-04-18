import { shortAddress } from "../utils/jastipModel";

export function AppHeader({
  publicKey,
  isWalletConnected,
  walletLoading,
  connectWallet,
  disconnectWallet,
  xlmBalance,
  contractId,
  freighterInstalled,
}) {
  return (
    <header className="panel app-header reveal reveal-1">
      <div>
        <p className="eyebrow">Soroban + Stellar</p>
        <h1 className="headline">Dashboard Jasa Titip</h1>
        <p className="subhead">
          Catat order dari request, tetapkan harga, terima order, selesaikan atau
          batalkan secara cepat.
        </p>
      </div>

      <div className="wallet-box">
        <p className="wallet-label">Wallet</p>

        {isWalletConnected ? (
          <>
            <div className="wallet-address">{shortAddress(publicKey)}</div>
            <p className="wallet-balance">Balance: {Number(xlmBalance || 0).toFixed(2)} XLM</p>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={disconnectWallet}
            >
              Disconnect
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={connectWallet}
            disabled={walletLoading}
          >
            {walletLoading ? "Connecting..." : "Connect Freighter"}
          </button>
        )}

        {!freighterInstalled ? (
          <p className="wallet-note">Freighter belum terdeteksi di browser ini.</p>
        ) : null}

        <p className="contract-label">Contract</p>
        <p className="contract-id">{contractId || "VITE_CONTRACT_ID belum diatur"}</p>
      </div>
    </header>
  );
}
