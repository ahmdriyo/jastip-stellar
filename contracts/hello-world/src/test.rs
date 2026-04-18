#![cfg(test)]

use super::*;
use soroban_sdk::{Env, String};

#[test]
fn simple_order_flow_accept_complete() {
    let env = Env::default();
    let contract_id = env.register(JastipContract, ());
    let client = JastipContractClient::new(&env, &contract_id);

    let customer_id = client.create_customer(
        &String::from_str(&env, "Ahmad"),
        &String::from_str(&env, "08123456789"),
        &String::from_str(&env, "Bandung"),
    );

    let order_id = client.create_order(
        &customer_id,
        &String::from_str(&env, "Sepatu"),
        &String::from_str(&env, "Size 42, warna hitam"),
        &750_000,
    );

    let created_order = client.get_order(&order_id);
    assert_eq!(created_order.status, OrderStatus::Requested);
    assert_eq!(created_order.item_price, 750_000);

    let updated_price = client.set_order_price(&order_id, &800_000);
    assert_eq!(updated_price.item_price, 800_000);

    let accepted = client.accept_order(&order_id);
    assert_eq!(accepted.status, OrderStatus::Accepted);

    let done = client.complete_order(&order_id);
    assert_eq!(done.status, OrderStatus::Done);
}

#[test]
fn cancel_order_keeps_record_with_cancelled_status() {
    let env = Env::default();
    let contract_id = env.register(JastipContract, ());
    let client = JastipContractClient::new(&env, &contract_id);

    let customer_id = client.create_customer(
        &String::from_str(&env, "Rina"),
        &String::from_str(&env, "081298765432"),
        &String::from_str(&env, "Jakarta"),
    );

    let order_id = client.create_order(
        &customer_id,
        &String::from_str(&env, "Tas"),
        &String::from_str(&env, "Tas kulit warna coklat"),
        &450_000,
    );

    let cancelled = client.cancel_order(&order_id);
    assert_eq!(cancelled.status, OrderStatus::Cancelled);

    let stored = client.get_order(&order_id);
    assert_eq!(stored.status, OrderStatus::Cancelled);

    let orders = client.get_orders();
    assert_eq!(orders.len(), 1);
}

#[test]
#[should_panic]
fn cannot_cancel_order_after_accept() {
    let env = Env::default();
    let contract_id = env.register(JastipContract, ());
    let client = JastipContractClient::new(&env, &contract_id);

    let customer_id = client.create_customer(
        &String::from_str(&env, "Bagas"),
        &String::from_str(&env, "081233344455"),
        &String::from_str(&env, "Surabaya"),
    );

    let order_id = client.create_order(
        &customer_id,
        &String::from_str(&env, "Jaket"),
        &String::from_str(&env, "Jaket varsity ukuran L"),
        &500_000,
    );

    let accepted = client.accept_order(&order_id);
    assert_eq!(accepted.status, OrderStatus::Accepted);

    let _ = client.cancel_order(&order_id);
}
