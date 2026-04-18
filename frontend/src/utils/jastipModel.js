export const ORDER_STATUS_FLOW = [
  "Requested",
  "Accepted",
  "Done",
  "Cancelled",
];

const STATUS_CANONICAL = {
  requested: "Requested",
  accepted: "Accepted",
  done: "Done",
  cancelled: "Cancelled",
  canceled: "Cancelled",
};

const STATUS_META = {
  Requested: { label: "Menunggu Konfirmasi", tone: "requested" },
  Accepted: { label: "Diterima", tone: "accepted" },
  Done: { label: "Selesai", tone: "done" },
  Cancelled: { label: "Ditolak", tone: "cancelled" },
};

export function ensureArray(value) {
  if (Array.isArray(value)) {
    return value;
  }

  if (value === null || value === undefined) {
    return [];
  }

  return [value];
}

export function normalizeCustomer(raw) {
  const source = toPlainObject(raw);

  return {
    id: toU64String(readKey(source, ["id"])),
    name: toText(readKey(source, ["name"])),
    contact: toText(readKey(source, ["contact"])),
    address: toText(readKey(source, ["address"])),
  };
}

export function normalizeOrder(raw) {
  const source = toPlainObject(raw);
  const itemPrice = toI128(readKey(source, ["item_price", "itemPrice"]));

  return {
    id: toU64String(readKey(source, ["id"])),
    customerId: toU64String(readKey(source, ["customer_id", "customerId"])),
    productRef: toText(readKey(source, ["product_ref", "productRef"])),
    detail: toText(readKey(source, ["detail"])),
    itemPrice,
    serviceFee: 0n,
    shippingCost: 0n,
    totalCost: itemPrice,
    paidAmount: 0n,
    status: normalizeStatus(readKey(source, ["status"])),
  };
}

export function normalizePayment(raw) {
  const source = toPlainObject(raw);

  return {
    id: toU64String(readKey(source, ["id"])),
    orderId: toU64String(readKey(source, ["order_id", "orderId"])),
    amount: toI128(readKey(source, ["amount"])),
    reference: toText(readKey(source, ["reference"])),
    ledger: toNumber(readKey(source, ["ledger"])),
  };
}

export function normalizeShipment(raw) {
  const source = toPlainObject(raw);

  return {
    orderId: toU64String(readKey(source, ["order_id", "orderId"])),
    courier: toText(readKey(source, ["courier"])),
    trackingNumber: toText(readKey(source, ["tracking_number", "trackingNumber"])),
    ledger: toNumber(readKey(source, ["ledger"])),
  };
}

export function statusLabel(status) {
  return STATUS_META[status]?.label || "UNKNOWN";
}

export function statusTone(status) {
  return STATUS_META[status]?.tone || "requested";
}

export function shortAddress(address) {
  if (!address) {
    return "-";
  }

  if (address.length <= 13) {
    return address;
  }

  return `${address.slice(0, 6)}...${address.slice(-6)}`;
}

export function formatRupiah(value) {
  const amount = toI128(value);
  const sign = amount < 0n ? "-" : "";
  const absolute = amount < 0n ? -amount : amount;
  const grouped = absolute.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}Rp ${grouped}`;
}

export function toI128(value) {
  if (typeof value === "bigint") {
    return value;
  }

  if (typeof value === "number") {
    return BigInt(Math.trunc(value));
  }

  if (typeof value === "string" && value.trim() !== "") {
    return BigInt(value.trim());
  }

  if (typeof value === "object" && value !== null) {
    if (typeof value.value === "bigint") {
      return value.value;
    }

    if (typeof value.value === "number") {
      return BigInt(Math.trunc(value.value));
    }

    if (typeof value.value === "string" && value.value.trim() !== "") {
      return BigInt(value.value.trim());
    }
  }

  return 0n;
}

export function parseNonNegativeInteger(raw) {
  const value = String(raw || "").trim();
  if (!/^\d+$/.test(value)) {
    return null;
  }

  return BigInt(value);
}

export function parsePositiveInteger(raw) {
  const parsed = parseNonNegativeInteger(raw);
  if (parsed === null || parsed <= 0n) {
    return null;
  }

  return parsed;
}

function readKey(source, keys) {
  for (const key of keys) {
    if (source[key] !== undefined) {
      return source[key];
    }
  }

  return undefined;
}

function toPlainObject(value) {
  if (value === null || value === undefined) {
    return {};
  }

  if (value instanceof Map) {
    const objectValue = {};
    for (const [key, mapValue] of value.entries()) {
      objectValue[String(key)] = mapValue;
    }
    return objectValue;
  }

  if (typeof value === "object") {
    return value;
  }

  return {};
}

function normalizeStatus(value, depth = 0) {
  const token = normalizeStatusToken(value);
  if (token) {
    return token;
  }

  if (depth >= 3 || value === null || value === undefined) {
    return "Requested";
  }

  if (Array.isArray(value)) {
    for (const entry of value) {
      const parsed = normalizeStatus(entry, depth + 1);
      if (parsed !== "Requested") {
        return parsed;
      }
    }
    return "Requested";
  }

  if (typeof value === "object") {
    const tagCandidate = readKey(value, ["tag", "name", "type"]);
    const fromTag = normalizeStatusToken(tagCandidate);
    if (fromTag) {
      return fromTag;
    }

    for (const key of Object.keys(value)) {
      const fromKey = normalizeStatusToken(key);
      if (fromKey) {
        return fromKey;
      }
    }

    for (const nested of Object.values(value)) {
      const parsed = normalizeStatus(nested, depth + 1);
      if (parsed !== "Requested") {
        return parsed;
      }
    }
  }

  return "Requested";
}

function normalizeStatusToken(value) {
  if (typeof value !== "string") {
    return null;
  }

  const token = value.trim().toLowerCase();
  if (!token) {
    return null;
  }

  return STATUS_CANONICAL[token] || null;
}

function toU64String(value) {
  if (typeof value === "bigint") {
    return value.toString();
  }

  if (typeof value === "number") {
    return Math.trunc(value).toString();
  }

  if (typeof value === "string" && value.trim() !== "") {
    return value.trim();
  }

  if (typeof value === "object" && value !== null && value.value !== undefined) {
    return toU64String(value.value);
  }

  return "0";
}

function toText(value) {
  if (typeof value === "string") {
    return value;
  }

  if (value === null || value === undefined) {
    return "";
  }

  return String(value);
}

function toNumber(value) {
  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "bigint") {
    return Number(value);
  }

  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }

  return 0;
}
