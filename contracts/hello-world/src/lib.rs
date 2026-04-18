#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, Env, String, Vec,
};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum OrderStatus {
    Requested,
    Accepted,
    Done,
    Cancelled,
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
    pub status: OrderStatus,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    NextCustomerId,
    NextOrderId,
    Customer(u64),
    CustomerIds,
    Order(u64),
    OrderIds,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ContractError {
    CustomerNotFound = 1,
    OrderNotFound = 2,
    InvalidAmount = 3,
    InvalidStatusTransition = 4,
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

    pub fn create_order(
        env: Env,
        customer_id: u64,
        product_ref: String,
        detail: String,
        item_price: i128,
    ) -> u64 {
        load_customer(&env, customer_id);
        ensure_non_negative(&env, item_price);

        let order_id = next_id(&env, DataKey::NextOrderId);

        let order = Order {
            id: order_id,
            customer_id,
            product_ref,
            detail,
            item_price,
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

    pub fn set_order_price(env: Env, order_id: u64, item_price: i128) -> Order {
        ensure_non_negative(&env, item_price);

        let mut order = load_order(&env, order_id);
        if order.status != OrderStatus::Requested {
            panic_with_error!(&env, ContractError::InvalidStatusTransition);
        }

        order.item_price = item_price;
        save_order(&env, &order);
        order
    }

    pub fn accept_order(env: Env, order_id: u64) -> Order {
        let mut order = load_order(&env, order_id);
        update_status(&env, &mut order, OrderStatus::Accepted);
        save_order(&env, &order);
        order
    }

    pub fn complete_order(env: Env, order_id: u64) -> Order {
        let mut order = load_order(&env, order_id);
        update_status(&env, &mut order, OrderStatus::Done);
        save_order(&env, &order);
        order
    }

    pub fn cancel_order(env: Env, order_id: u64) -> Order {
        let mut order = load_order(&env, order_id);
        update_status(&env, &mut order, OrderStatus::Cancelled);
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
        (OrderStatus::Requested, OrderStatus::Accepted)
            | (OrderStatus::Requested, OrderStatus::Cancelled)
            | (OrderStatus::Accepted, OrderStatus::Done)
    )
}

mod test;
