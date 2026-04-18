import { useCallback } from "react";
import { nativeToScVal } from "@stellar/stellar-sdk";
import {
  ensureArray,
  normalizeCustomer,
  normalizeOrder,
} from "../utils/jastipModel";

function toU64(value) {
  return nativeToScVal(BigInt(value), { type: "u64" });
}

function toI128(value) {
  return nativeToScVal(BigInt(value), { type: "i128" });
}

function toStringScVal(value) {
  return nativeToScVal(String(value), { type: "string" });
}

export function useJastipContract({ readContract, writeContract }) {
  const listCustomers = useCallback(async () => {
    const raw = await readContract("get_customers");
    return ensureArray(raw).map(normalizeCustomer);
  }, [readContract]);

  const createCustomer = useCallback(
    async (name, contact, address) => {
      await writeContract("create_customer", [
        toStringScVal(name),
        toStringScVal(contact),
        toStringScVal(address),
      ]);
    },
    [writeContract]
  );

  const listOrders = useCallback(async () => {
    const raw = await readContract("get_orders");
    const orders = ensureArray(raw).map(normalizeOrder);
    return orders.sort((a, b) => Number(b.id) - Number(a.id));
  }, [readContract]);

  const createOrder = useCallback(
    async (customerId, productRef, detail, itemPrice) => {
      await writeContract("create_order", [
        toU64(customerId),
        toStringScVal(productRef),
        toStringScVal(detail),
        toI128(itemPrice),
      ]);
    },
    [writeContract]
  );

  const setOrderPrice = useCallback(
    async (orderId, itemPrice) => {
      await writeContract("set_order_price", [
        toU64(orderId),
        toI128(itemPrice),
      ]);
    },
    [writeContract]
  );

  const acceptOrder = useCallback(
    async (orderId) => {
      await writeContract("accept_order", [toU64(orderId)]);
    },
    [writeContract]
  );

  const completeOrder = useCallback(
    async (orderId) => {
      await writeContract("complete_order", [toU64(orderId)]);
    },
    [writeContract]
  );

  const cancelOrder = useCallback(
    async (orderId) => {
      await writeContract("cancel_order", [toU64(orderId)]);
    },
    [writeContract]
  );

  const listOrderPayments = useCallback(
    async () => {
      return [];
    },
    []
  );

  const listShipments = useCallback(
    async () => {
      return [];
    },
    []
  );

  const recordPayment = useCallback(
    async () => {
      throw new Error("Flow pembayaran tidak dipakai di versi kontrak sederhana.");
    },
    []
  );

  const markPurchased = useCallback(
    async () => {
      throw new Error("Flow purchased tidak dipakai di versi kontrak sederhana.");
    },
    []
  );

  const markReceived = useCallback(
    async () => {
      throw new Error("Flow received tidak dipakai di versi kontrak sederhana.");
    },
    []
  );

  const setShipment = useCallback(
    async () => {
      throw new Error("Flow pengiriman tidak dipakai di versi kontrak sederhana.");
    },
    []
  );

  const getShipment = useCallback(
    async () => {
      return null;
    },
    []
  );

  const getOrderPayments = useCallback(
    async () => {
      return [];
    },
    []
  );

  const markDone = useCallback(
    async (orderId) => {
      await writeContract("complete_order", [toU64(orderId)]);
    },
    [writeContract]
  );

  const confirmOrder = useCallback(
    async (orderId, itemPrice) => {
      await writeContract("set_order_price", [
        toU64(orderId),
        toI128(itemPrice),
      ]);
    },
    [writeContract]
  );

  return {
    listCustomers,
    createCustomer,
    listOrders,
    createOrder,
    setOrderPrice,
    acceptOrder,
    completeOrder,
    listOrderPayments,
    listShipments,
    confirmOrder,
    recordPayment,
    getOrderPayments,
    markPurchased,
    markReceived,
    setShipment,
    getShipment,
    markDone,
    cancelOrder,
  };
}
