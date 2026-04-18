# Jastip Soroban DApp

A personal shopping service (Jastip) application powered by a Soroban (Stellar) smart contract, with a React + Vite frontend dashboard.

This project focuses on customer and order management with a simple, clear, and practical status flow.

## Overview

Jastip Soroban DApp is split into two layers:

1. On-chain (Rust + Soroban): stores customer data, order data, item prices, and order status.
2. Off-chain UI (React): displays the dashboard, forms, statistics, and transaction actions through Freighter Wallet.

The order lifecycle is implemented as a simple state machine:

- Requested -> Accepted -> Done
- Requested -> Cancelled

No other transitions are allowed.

## Project Analysis

### 1) Architecture Strengths

- Clear domain model: Customer and Order are separated with a customer_id relationship.
- Strict status transition rules in the smart contract, so invalid transitions are rejected on-chain.
- Frontend reloads data after each mutation, so the UI stays aligned with blockchain state.
- Soroban data parsing in the frontend handles enum formats that may appear as array, object, or string.

### 2) Current Limitations

- No business-level role/authorization yet (for example, admin-only functions).
- No payment, shipping, or per-user audit/history module yet.
- All orders are still shown in a single list (no advanced pagination/filtering).

### 3) Workshop / MVP Suitability

This project is highly suitable for MVP/workshop scenarios because:

- It is easy to understand.
- Core Jastip business flow is already implemented.
- It can be extended with advanced features without major architectural changes.

## Core Features

- Add customer (name, contact, address).
- Create order with product reference, detail, and item price.
- Update item price while order status is Requested.
- Accept order.
- Cancel order only when status is Requested.
- Complete order only when status is Accepted.
- Dashboard statistics:
  - Total Customers
  - Active Orders
  - Completed Orders
  - Cancelled Orders
  - Total Order Value
- Freighter wallet integration for on-chain write transactions.

## Smart Contract Data Model

### Customer

- id: u64
- name: String
- contact: String
- address: String

### Order

- id: u64
- customer_id: u64
- product_ref: String
- detail: String
- item_price: i128
- status: OrderStatus

### OrderStatus

- Requested
- Accepted
- Done
- Cancelled

## Smart Contract API

Public functions currently used:

### Customer

- create_customer(name, contact, address) -> u64
- get_customer(customer_id) -> Customer
- get_customers() -> Vec<Customer>

### Order

- create_order(customer_id, product_ref, detail, item_price) -> u64
- get_order(order_id) -> Order
- get_orders() -> Vec<Order>
- set_order_price(order_id, item_price) -> Order
- accept_order(order_id) -> Order
- complete_order(order_id) -> Order
- cancel_order(order_id) -> Order

### On-chain Validation Rules

- customer_id must exist when creating an order.
- amount/price must not be negative.
- set_order_price is allowed only when status is Requested.
- accept_order is valid only from Requested.
- complete_order is valid only from Accepted.
- cancel_order is valid only from Requested.

## Project Structure

- contracts/hello-world/src/lib.rs: core Jastip smart contract.
- contracts/hello-world/src/test.rs: unit tests for status flow and validations.
- frontend/src/hooks/useContract.js: wallet connection, contract read/write, transaction submission.
- frontend/src/hooks/useJastipContract.js: domain adapter for Jastip contract functions.
- frontend/src/sections/CustomersSection.jsx: customer UI.
- frontend/src/sections/OrdersSection.jsx: order UI and status actions.
- frontend/src/utils/jastipModel.js: normalization layer for Soroban read results.

## Current Configuration

- Current frontend contract ID:
  - CAUFYWIRCX3555WRUQZEYYJOZFFDZKA5PB372U4ZMLYAXLRGS4UG2SG3
- RPC URL:
  - https://soroban-testnet.stellar.org

If you redeploy the contract, update the contract ID in frontend/.env.

## Running the Project

### 1) Prerequisites

- Rust + Cargo
- Soroban CLI (stellar)
- Node.js + npm
- Freighter Wallet (browser extension)

### 2) Build and Test Smart Contract

From project root:

```bash
cargo test -p hello-world
```

Or from the contract folder:

```bash
cd contracts/hello-world
stellar contract build
cargo test
```

### 3) Deploy Smart Contract (Testnet)

Example from the contract folder:

```bash
cd contracts/hello-world
stellar contract build
stellar contract deploy --source-account <YOUR_IDENTITY> --network testnet
```

Save the generated contract ID.

### 4) Setup Frontend

Create or edit frontend/.env:

```env
VITE_CONTRACT_ID=<DEPLOYED_CONTRACT_ID>
VITE_RPC_URL=https://soroban-testnet.stellar.org
```

Install dependencies and run:

```bash
cd frontend
npm install
npm run dev
```

### 5) Build Frontend for Production

```bash
cd frontend
npm run lint
npm run build
```

## Quick Integration Check

To check order data directly from chain:

```bash
stellar contract invoke \
  --id <CONTRACT_ID> \
  --source-account <YOUR_IDENTITY> \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015" \
  --send no \
  -- get_orders
```

If status output changes (Accepted/Cancelled/Done) and the UI reflects those updates after reload, integration is working properly.

## Visual Documentation

### Frontend Dashboard

![Frontend Dashboard](frontend.png)

### Smart Contract Activity

![Smart Contract Activity](smartcontract.png)

## Development Roadmap

- Role management (admin/operator).
- Order filtering (by status/by customer).
- Per-order activity history.
- Payment and shipping modules.
- Security hardening and transaction monitoring.

---

Built for workshop use and can serve as a production-ready foundation with added access control, observability, and advanced business features.
