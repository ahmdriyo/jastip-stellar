#![cfg(test)]

use super::*;
use soroban_sdk::{Env, String};

#[test]
fn jastip_order_lifecycle_runs_end_to_end() {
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
		&String::from_str(&env, "https://example.com/produk"),
		&String::from_str(&env, "Warna hitam, ukuran 42"),
	);

	let created_order = client.get_order(&order_id);
	assert_eq!(created_order.status, OrderStatus::Requested);

	let confirmed_order = client.confirm_order(&order_id, &500_000, &50_000, &20_000);
	assert_eq!(confirmed_order.status, OrderStatus::Confirmed);
	assert_eq!(confirmed_order.total_cost, 570_000);

	client.record_payment(
		&order_id,
		&200_000,
		&String::from_str(&env, "DP transfer bank"),
	);
	let after_partial = client.get_order(&order_id);
	assert_eq!(after_partial.status, OrderStatus::PaidPartial);
	assert_eq!(after_partial.paid_amount, 200_000);

	client.record_payment(
		&order_id,
		&370_000,
		&String::from_str(&env, "Pelunasan"),
	);
	let after_full = client.get_order(&order_id);
	assert_eq!(after_full.status, OrderStatus::PaidFull);
	assert_eq!(after_full.paid_amount, 570_000);

	let purchased = client.mark_purchased(&order_id);
	assert_eq!(purchased.status, OrderStatus::Purchased);

	let received = client.mark_received(&order_id);
	assert_eq!(received.status, OrderStatus::Received);

	let shipment = client.set_shipment(
		&order_id,
		&String::from_str(&env, "JNE"),
		&String::from_str(&env, "JNE123456789"),
	);
	assert_eq!(shipment.courier, String::from_str(&env, "JNE"));

	let shipped_order = client.get_order(&order_id);
	assert_eq!(shipped_order.status, OrderStatus::Shipped);

	let done = client.mark_done(&order_id);
	assert_eq!(done.status, OrderStatus::Done);

	let payments = client.get_order_payments(&order_id);
	assert_eq!(payments.len(), 2);
}
