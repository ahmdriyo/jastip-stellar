import { useMemo, useState } from "react";
import { StatusBadge } from "../components/StatusBadge";
import {
  formatRupiah,
  parseNonNegativeInteger,
  statusLabel,
} from "../utils/jastipModel";

const EMPTY_ORDER = {
  customerId: "",
  productRef: "",
  detail: "",
  itemPrice: "",
};

const CANCELLABLE_STATUSES = new Set(["Requested"]);

const STATUS_NOTES = {
  Requested: "Order menunggu keputusan. Kamu bisa terima atau batalkan.",
  Accepted: "Order sudah diterima. Tombol terima/batalkan dinonaktifkan.",
  Done: "Order selesai. Semua tombol aksi dinonaktifkan.",
  Cancelled: "Order ditolak/dibatalkan. Semua tombol aksi dinonaktifkan.",
};

export function OrdersSection({
  orders,
  customers,
  onCreateOrder,
  onSetOrderPrice,
  onAcceptOrder,
  onCompleteOrder,
  onCancelOrder,
  disabled,
}) {
  const [createOrder, setCreateOrder] = useState(EMPTY_ORDER);
  const [orderError, setOrderError] = useState("");
  const [orderSubmitting, setOrderSubmitting] = useState(false);

  const [priceDrafts, setPriceDrafts] = useState({});
  const [orderErrors, setOrderErrors] = useState({});
  const [busyOrderId, setBusyOrderId] = useState(null);

  const defaultCustomerId = customers[0]?.id || "";

  const customerMap = useMemo(() => {
    const map = {};
    for (const customer of customers) {
      map[customer.id] = customer;
    }
    return map;
  }, [customers]);

  function updateCreateOrder(field, value) {
    setCreateOrder((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function updatePriceDraft(orderId, value) {
    setPriceDrafts((current) => ({
      ...current,
      [orderId]: value,
    }));
  }

  function setInlineError(orderId, message) {
    setOrderErrors((current) => ({
      ...current,
      [orderId]: message,
    }));
  }

  async function handleCreateOrder(event) {
    event.preventDefault();

    const selectedCustomerId = createOrder.customerId || defaultCustomerId;
    if (!selectedCustomerId) {
      setOrderError("Pilih customer terlebih dahulu.");
      return;
    }

    if (!createOrder.productRef.trim() || !createOrder.detail.trim()) {
      setOrderError("Produk dan detail order wajib diisi.");
      return;
    }

    const itemPrice = parseNonNegativeInteger(createOrder.itemPrice);
    if (itemPrice === null) {
      setOrderError("Harga barang harus angka >= 0.");
      return;
    }

    setOrderError("");
    setOrderSubmitting(true);

    try {
      await onCreateOrder({
        customerId: selectedCustomerId,
        productRef: createOrder.productRef.trim(),
        detail: createOrder.detail.trim(),
        itemPrice,
      });

      setCreateOrder((current) => ({
        ...EMPTY_ORDER,
        customerId: current.customerId || defaultCustomerId,
      }));
    } catch (error) {
      setOrderError(error?.message || "Gagal membuat order.");
    } finally {
      setOrderSubmitting(false);
    }
  }

  async function runOrderAction(orderId, action) {
    setInlineError(orderId, "");
    setBusyOrderId(orderId);

    try {
      await action();
    } catch (error) {
      setInlineError(orderId, error?.message || "Aksi gagal diproses.");
    } finally {
      setBusyOrderId(null);
    }
  }

  function canInteract(orderId) {
    return !disabled && busyOrderId !== orderId;
  }

  function renderProductRef(productRef) {
    const isUrl = /^https?:\/\//i.test(productRef);
    if (!isUrl) {
      return <p className="order-product">{productRef || "-"}</p>;
    }

    return (
      <a className="order-link" href={productRef} target="_blank" rel="noreferrer">
        {productRef}
      </a>
    );
  }

  return (
    <section className="panel section-card reveal reveal-4">
      <div className="section-head">
        <h2>Order Sederhana</h2>
        <span>{orders.length} order</span>
      </div>

      <form className="order-create" onSubmit={handleCreateOrder}>
        <label className="field-label" htmlFor="order-customer">
          Customer
        </label>
        <select
          id="order-customer"
          className="field"
          value={createOrder.customerId || defaultCustomerId}
          onChange={(event) => updateCreateOrder("customerId", event.target.value)}
        >
          {customers.length === 0 ? (
            <option value="">Belum ada customer</option>
          ) : (
            customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name} ({customer.contact})
              </option>
            ))
          )}
        </select>

        <label className="field-label" htmlFor="order-product">
          Produk / Link
        </label>
        <input
          id="order-product"
          className="field"
          placeholder="Nama produk atau URL marketplace"
          value={createOrder.productRef}
          onChange={(event) => updateCreateOrder("productRef", event.target.value)}
        />

        <label className="field-label" htmlFor="order-detail">
          Detail
        </label>
        <textarea
          id="order-detail"
          className="field area"
          placeholder="Contoh: warna olive, size M"
          value={createOrder.detail}
          onChange={(event) => updateCreateOrder("detail", event.target.value)}
        />

        <label className="field-label" htmlFor="order-price">
          Harga Barang
        </label>
        <input
          id="order-price"
          className="field"
          placeholder="Contoh: 350000"
          value={createOrder.itemPrice}
          onChange={(event) => updateCreateOrder("itemPrice", event.target.value)}
        />

        {orderError ? <p className="hint error">{orderError}</p> : null}

        <button
          type="submit"
          className="btn btn-primary"
          disabled={disabled || orderSubmitting || customers.length === 0}
        >
          {orderSubmitting ? "Membuat order..." : "Buat Order"}
        </button>
      </form>

      <div className="order-list">
        {orders.length === 0 ? (
          <p className="hint">Belum ada order. Mulai dari form di atas.</p>
        ) : (
          orders.map((order) => {
            const customer = customerMap[order.customerId];
            const cardError = orderErrors[order.id] || "";
            const canCancelOrder = CANCELLABLE_STATUSES.has(order.status);
            const canAcceptOrder = order.status === "Requested";
            const canCompleteOrder = order.status === "Accepted";
            const priceDraft = priceDrafts[order.id] || "";
            const disableAcceptButton = !canInteract(order.id) || !canAcceptOrder;
            const disableCancelButton = !canInteract(order.id) || !canCancelOrder;
            const disableCompleteButton = !canInteract(order.id) || !canCompleteOrder;
            const statusNote = STATUS_NOTES[order.status] || "Status order belum dikenali.";

            return (
              <article key={order.id} className="order-card">
                <div className="order-head">
                  <div>
                    <h3>Order #{order.id}</h3>
                    <p className="order-status-inline">Status: {statusLabel(order.status)}</p>
                  </div>
                  <StatusBadge status={order.status} />
                </div>

                <p className="order-customer">
                  {customer ? `${customer.name} - ${customer.contact}` : "Customer tidak ditemukan"}
                </p>

                {renderProductRef(order.productRef)}
                <p className="order-detail">{order.detail || "-"}</p>

                <div className="order-finance">
                  <div>
                    <span>Harga Barang</span>
                    <strong>{formatRupiah(order.itemPrice)}</strong>
                  </div>
                </div>

                {cardError ? <p className="hint error">{cardError}</p> : null}

                {order.status === "Requested" ? (
                  <div className="subpanel action-panel">
                    <h4>Atur Harga Barang</h4>
                    <div className="mini-grid">
                      <input
                        className="field"
                        placeholder="Harga baru (opsional)"
                        value={priceDraft}
                        onChange={(event) => updatePriceDraft(order.id, event.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-tonal"
                      disabled={!canInteract(order.id)}
                      onClick={() =>
                        runOrderAction(order.id, async () => {
                          if (!String(priceDraft).trim()) {
                            throw new Error("Isi harga baru terlebih dahulu.");
                          }

                          const itemPrice = parseNonNegativeInteger(priceDraft);
                          if (itemPrice === null) {
                            throw new Error("Harga barang harus angka >= 0.");
                          }

                          await onSetOrderPrice({
                            orderId: order.id,
                            itemPrice,
                          });
                        })
                      }
                    >
                      Simpan Harga
                    </button>
                  </div>
                ) : null}

                <div className="order-actions">
                  <button
                    type="button"
                    className="btn btn-tonal"
                    disabled={disableAcceptButton}
                    onClick={() =>
                      runOrderAction(order.id, async () => {
                        await onAcceptOrder({ orderId: order.id });
                      })
                    }
                  >
                    Terima Order
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={disableCancelButton}
                    onClick={() => {
                      if (!window.confirm("Batalkan order ini?")) {
                        return;
                      }

                      void runOrderAction(order.id, async () => {
                        await onCancelOrder({ orderId: order.id });
                      });
                    }}
                  >
                    Batalkan Order
                  </button>

                  <button
                    type="button"
                    className="btn btn-success"
                    disabled={disableCompleteButton}
                    onClick={() =>
                      runOrderAction(order.id, async () => {
                        await onCompleteOrder({ orderId: order.id });
                      })
                    }
                  >
                    Selesaikan Order
                  </button>
                </div>

                <p className="order-status-note">{statusNote}</p>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
