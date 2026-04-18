import { useCallback, useEffect, useMemo, useState } from "react";
import "./App.css";
import { AppHeader } from "./components/AppHeader";
import { StatStrip } from "./components/StatStrip";
import { useContract } from "./hooks/useContract";
import { useJastipContract } from "./hooks/useJastipContract";
import { CustomersSection } from "./sections/CustomersSection";
import { OrdersSection } from "./sections/OrdersSection";

export default function App() {
  const {
    contractId,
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
    readContract,
    writeContract,
  } = useContract();

  const {
    listCustomers,
    createCustomer,
    listOrders,
    createOrder,
    setOrderPrice,
    acceptOrder,
    completeOrder,
    cancelOrder,
  } = useJastipContract({ readContract, writeContract });

  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState("");

  const loadDashboard = useCallback(async () => {
    setDataError("");
    setDataLoading(true);

    try {
      const [customerList, orderList] = await Promise.all([
        listCustomers(),
        listOrders(),
      ]);

      setCustomers(customerList);
      setOrders(orderList);
    } catch (error) {
      setDataError(error?.message || "Gagal memuat data kontrak.");
    } finally {
      setDataLoading(false);
    }
  }, [listCustomers, listOrders]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard();
    }, 0);

    return () => {
      clearTimeout(timer);
    };
  }, [loadDashboard]);

  const executeMutation = useCallback(
    async (task) => {
      await task();
      await loadDashboard();
    },
    [loadDashboard]
  );

  const handlers = useMemo(
    () => ({
      createCustomer: async ({ name, contact, address }) => {
        await executeMutation(async () => {
          await createCustomer(name, contact, address);
        });
      },
      createOrder: async ({ customerId, productRef, detail, itemPrice }) => {
        await executeMutation(async () => {
          await createOrder(customerId, productRef, detail, itemPrice);
        });
      },
      setOrderPrice: async ({ orderId, itemPrice }) => {
        await executeMutation(async () => {
          await setOrderPrice(orderId, itemPrice);
        });
      },
      acceptOrder: async ({ orderId }) => {
        await executeMutation(async () => {
          await acceptOrder(orderId);
        });
      },
      completeOrder: async ({ orderId }) => {
        await executeMutation(async () => {
          await completeOrder(orderId);
        });
      },
      cancelOrder: async ({ orderId }) => {
        await executeMutation(async () => {
          await cancelOrder(orderId);
        });
      },
    }),
    [
      acceptOrder,
      cancelOrder,
      completeOrder,
      createCustomer,
      createOrder,
      executeMutation,
      setOrderPrice,
    ]
  );

  const disableWriteAction = txLoading || !isWalletConnected;
  const txHashPreview =
    txSuccess && txSuccess.length > 16
      ? `${txSuccess.slice(0, 10)}...${txSuccess.slice(-6)}`
      : txSuccess;

  return (
    <div className="page">
      <div className="glow glow-a" />
      <div className="glow glow-b" />

      <main className="app-shell">
        <AppHeader
          publicKey={publicKey}
          isWalletConnected={isWalletConnected}
          walletLoading={walletLoading}
          connectWallet={connectWallet}
          disconnectWallet={disconnectWallet}
          xlmBalance={xlmBalance}
          contractId={contractId}
          freighterInstalled={freighterInstalled}
        />

        <StatStrip customers={customers} orders={orders} />

        <section className="banner-stack reveal reveal-2">
          {!isWalletConnected ? (
            <p className="banner warning">
              Wallet belum terhubung. Kamu masih bisa melihat data, tapi aksi tulis
              ke smart contract butuh wallet.
            </p>
          ) : null}

          {!contractId ? (
            <p className="banner warning">
              VITE_CONTRACT_ID belum diatur. Tambahkan di file .env agar integrasi
              kontrak berjalan.
            </p>
          ) : null}

          {walletError ? <p className="banner error">{walletError}</p> : null}
          {txError ? <p className="banner error">{txError}</p> : null}
          {dataError ? <p className="banner error">{dataError}</p> : null}
          {txHashPreview ? (
            <p className="banner success">Transaksi Stellar sukses: {txHashPreview}</p>
          ) : null}
        </section>

        <section className="content-grid">
          <CustomersSection
            customers={customers}
            onCreate={handlers.createCustomer}
            disabled={disableWriteAction}
          />

          <OrdersSection
            orders={orders}
            customers={customers}
            onCreateOrder={handlers.createOrder}
            onSetOrderPrice={handlers.setOrderPrice}
            onAcceptOrder={handlers.acceptOrder}
            onCompleteOrder={handlers.completeOrder}
            onCancelOrder={handlers.cancelOrder}
            disabled={disableWriteAction}
          />
        </section>

        {dataLoading ? <p className="loading">Memuat data kontrak...</p> : null}
      </main>
    </div>
  );
}
