#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, Env, String, Vec,
};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum OrderStatus {
    Requested,
    Confirmed,
    PaidPartial,
    PaidFull,
    Purchased,
    Received,
    Shipped,
    Done,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Customer {
    pub id: u64,
    pub name: String,
    pub contact: String,
    pub address: String,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Order {
    pub id: u64,
    pub customer_id: u64,
    pub product_ref: String,
    pub detail: String,
    pub item_price: i128,
    pub service_fee: i128,
    pub shipping_cost: i128,
    pub total_cost: i128,
    pub paid_amount: i128,
    pub status: OrderStatus,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payment {
    pub id: u64,
    pub order_id: u64,
    pub amount: i128,
    pub reference: String,
    pub ledger: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Shipment {
    pub order_id: u64,
    pub courier: String,
    pub tracking_number: String,
    pub ledger: u32,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    NextCustomerId,
    NextOrderId,
    NextPaymentId,
    Customer(u64),
    CustomerIds,
    Order(u64),
    OrderIds,
    Payments(u64),
    Shipment(u64),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ContractError {
    CustomerNotFound = 1,
    OrderNotFound = 2,
    InvalidAmount = 3,
    InvalidStatusTransition = 4,
    PriceNotConfirmed = 5,
    ShipmentNotFound = 6,
}

#[contract]
pub struct JastipContract;

#[contractimpl]
impl JastipContract {
    pub fn create_customer(env: Env, name: String, contact: String, address: String) -> u64 {
        let customer_id = next_id(&env, DataKey::NextCustomerId);
        let customer = Customer {
            id: customer_id,
            name,
            contact,
            address,
        };

        env.storage()
            .instance()
            .set(&DataKey::Customer(customer_id), &customer);

        let mut ids: Vec<u64> = env
            .storage()
            .instance()
            .get(&DataKey::CustomerIds)
            .unwrap_or(Vec::new(&env));
        ids.push_back(customer_id);
        env.storage().instance().set(&DataKey::CustomerIds, &ids);

        customer_id
    }

    pub fn get_customer(env: Env, customer_id: u64) -> Customer {
        load_customer(&env, customer_id)
    }

    pub fn get_customers(env: Env) -> Vec<Customer> {
        let ids: Vec<u64> = env
            .storage()
            .instance()
            .get(&DataKey::CustomerIds)
            .unwrap_or(Vec::new(&env));

        let mut customers = Vec::new(&env);
        for i in 0..ids.len() {
            let customer_id = ids.get(i).unwrap();
            customers.push_back(load_customer(&env, customer_id));
        }

        customers
    }

    pub fn create_order(env: Env, customer_id: u64, product_ref: String, detail: String) -> u64 {
        load_customer(&env, customer_id);
        let order_id = next_id(&env, DataKey::NextOrderId);

        let order = Order {
            id: order_id,
            customer_id,
            product_ref,
            detail,
            item_price: 0,
            service_fee: 0,
            shipping_cost: 0,
            total_cost: 0,
            paid_amount: 0,
            status: OrderStatus::Requested,
        };

        env.storage().instance().set(&DataKey::Order(order_id), &order);

        let mut ids: Vec<u64> = env
            .storage()
            .instance()
            .get(&DataKey::OrderIds)
            .unwrap_or(Vec::new(&env));
        ids.push_back(order_id);
        env.storage().instance().set(&DataKey::OrderIds, &ids);

        order_id
    }

    pub fn get_order(env: Env, order_id: u64) -> Order {
        load_order(&env, order_id)
    }

    pub fn get_orders(env: Env) -> Vec<Order> {
        let ids: Vec<u64> = env
            .storage()
            .instance()
            .get(&DataKey::OrderIds)
            .unwrap_or(Vec::new(&env));

        let mut orders = Vec::new(&env);
        for i in 0..ids.len() {
            let order_id = ids.get(i).unwrap();
            orders.push_back(load_order(&env, order_id));
        }

        orders
    }

    pub fn confirm_order(
        env: Env,
        order_id: u64,
        item_price: i128,
        service_fee: i128,
        shipping_cost: i128,
    ) -> Order {
        ensure_non_negative(&env, item_price);
        ensure_non_negative(&env, service_fee);
        ensure_non_negative(&env, shipping_cost);

        let mut order = load_order(&env, order_id);
        update_status(&env, &mut order, OrderStatus::Confirmed);

        order.item_price = item_price;
        order.service_fee = service_fee;
        order.shipping_cost = shipping_cost;
        order.total_cost = item_price + service_fee + shipping_cost;
        save_order(&env, &order);

        order
    }

    pub fn record_payment(env: Env, order_id: u64, amount: i128, reference: String) -> Payment {
        if amount <= 0 {
            panic_with_error!(&env, ContractError::InvalidAmount);
        }

        let mut order = load_order(&env, order_id);
        if order.total_cost <= 0 {
            panic_with_error!(&env, ContractError::PriceNotConfirmed);
        }

        let allowed =
            order.status == OrderStatus::Confirmed || order.status == OrderStatus::PaidPartial;
        if !allowed {
            panic_with_error!(&env, ContractError::InvalidStatusTransition);
        }

        let payment_id = next_id(&env, DataKey::NextPaymentId);
        let payment = Payment {
            id: payment_id,
            order_id,
            amount,
            reference,
            ledger: env.ledger().sequence(),
        };

        let mut payments: Vec<Payment> = env
            .storage()
            .instance()
            .get(&DataKey::Payments(order_id))
            .unwrap_or(Vec::new(&env));
        payments.push_back(payment.clone());
        env.storage()
            .instance()
            .set(&DataKey::Payments(order_id), &payments);

        order.paid_amount += amount;
        if order.paid_amount >= order.total_cost {
            update_status(&env, &mut order, OrderStatus::PaidFull);
        } else if order.status == OrderStatus::Confirmed {
            update_status(&env, &mut order, OrderStatus::PaidPartial);
        }

        save_order(&env, &order);
        payment
    }

    pub fn get_order_payments(env: Env, order_id: u64) -> Vec<Payment> {
        load_order(&env, order_id);
        env.storage()
            .instance()
            .get(&DataKey::Payments(order_id))
            .unwrap_or(Vec::new(&env))
    }

    pub fn mark_purchased(env: Env, order_id: u64) -> Order {
        let mut order = load_order(&env, order_id);
        update_status(&env, &mut order, OrderStatus::Purchased);
        save_order(&env, &order);
        order
    }

    pub fn mark_received(env: Env, order_id: u64) -> Order {
        let mut order = load_order(&env, order_id);
        update_status(&env, &mut order, OrderStatus::Received);
        save_order(&env, &order);
        order
    }

    pub fn set_shipment(
        env: Env,
        order_id: u64,
        courier: String,
        tracking_number: String,
    ) -> Shipment {
        let mut order = load_order(&env, order_id);
        update_status(&env, &mut order, OrderStatus::Shipped);

        let shipment = Shipment {
            order_id,
            courier,
            tracking_number,
            ledger: env.ledger().sequence(),
        };

        env.storage()
            .instance()
            .set(&DataKey::Shipment(order_id), &shipment);
        save_order(&env, &order);

        shipment
    }

    pub fn get_shipment(env: Env, order_id: u64) -> Shipment {
        load_order(&env, order_id);
        env.storage()
            .instance()
            .get(&DataKey::Shipment(order_id))
            .unwrap_or_else(|| panic_with_error!(&env, ContractError::ShipmentNotFound))
    }

    pub fn mark_done(env: Env, order_id: u64) -> Order {
        let mut order = load_order(&env, order_id);
        update_status(&env, &mut order, OrderStatus::Done);
        save_order(&env, &order);
        order
    }
}

fn next_id(env: &Env, key: DataKey) -> u64 {
    let id: u64 = env.storage().instance().get(&key).unwrap_or(1);
    env.storage().instance().set(&key, &(id + 1));
    id
}

fn ensure_non_negative(env: &Env, amount: i128) {
    if amount < 0 {
        panic_with_error!(env, ContractError::InvalidAmount);
    }
}

fn load_customer(env: &Env, customer_id: u64) -> Customer {
    env.storage()
        .instance()
        .get(&DataKey::Customer(customer_id))
        .unwrap_or_else(|| panic_with_error!(env, ContractError::CustomerNotFound))
}

fn load_order(env: &Env, order_id: u64) -> Order {
    env.storage()
        .instance()
        .get(&DataKey::Order(order_id))
        .unwrap_or_else(|| panic_with_error!(env, ContractError::OrderNotFound))
}

fn save_order(env: &Env, order: &Order) {
    env.storage().instance().set(&DataKey::Order(order.id), order);
}

fn update_status(env: &Env, order: &mut Order, next_status: OrderStatus) {
    if !is_valid_transition(&order.status, &next_status) {
        panic_with_error!(env, ContractError::InvalidStatusTransition);
    }
    order.status = next_status;
}

fn is_valid_transition(current: &OrderStatus, next: &OrderStatus) -> bool {
    matches!(
        (current, next),
        (OrderStatus::Requested, OrderStatus::Confirmed)
            | (OrderStatus::Confirmed, OrderStatus::PaidPartial)
            | (OrderStatus::Confirmed, OrderStatus::PaidFull)
            | (OrderStatus::PaidPartial, OrderStatus::PaidPartial)
            | (OrderStatus::PaidPartial, OrderStatus::PaidFull)
            | (OrderStatus::PaidPartial, OrderStatus::Purchased)
            | (OrderStatus::PaidFull, OrderStatus::Purchased)
            | (OrderStatus::Purchased, OrderStatus::Received)
            | (OrderStatus::Received, OrderStatus::Shipped)
            | (OrderStatus::Shipped, OrderStatus::Done)
    )
}

mod test;