import { formatRupiah } from "../utils/jastipModel";

export function StatStrip({ customers, orders }) {
  const completed = orders.filter((order) => order.status === "Done").length;
  const cancelled = orders.filter((order) => order.status === "Cancelled").length;
  const active = orders.filter(
    (order) => order.status !== "Done" && order.status !== "Cancelled"
  ).length;

  const gross = orders.reduce((total, order) => total + order.totalCost, 0n);

  const cards = [
    { label: "Total Customer", value: customers.length.toString() },
    { label: "Order Aktif", value: active.toString() },
    { label: "Order Selesai", value: completed.toString() },
    { label: "Order Batal", value: cancelled.toString() },
    { label: "Nilai Order", value: formatRupiah(gross) },
  ];

  return (
    <section className="stat-strip reveal reveal-2">
      {cards.map((card) => (
        <article key={card.label} className="panel stat-card">
          <p>{card.label}</p>
          <h3>{card.value}</h3>
        </article>
      ))}
    </section>
  );
}
