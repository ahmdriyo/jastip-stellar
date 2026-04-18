import { useState } from "react";

const EMPTY_FORM = {
  name: "",
  contact: "",
  address: "",
};

export function CustomersSection({ customers, onCreate, disabled }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!form.name.trim() || !form.contact.trim() || !form.address.trim()) {
      setError("Semua field customer wajib diisi.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      await onCreate({
        name: form.name.trim(),
        contact: form.contact.trim(),
        address: form.address.trim(),
      });
      setForm(EMPTY_FORM);
    } catch (submitError) {
      setError(submitError?.message || "Gagal menyimpan customer.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel section-card reveal reveal-3">
      <div className="section-head">
        <h2>Customer</h2>
        <span>{customers.length} data</span>
      </div>

      <form className="stack" onSubmit={handleSubmit}>
        <label className="field-label" htmlFor="customer-name">
          Nama
        </label>
        <input
          id="customer-name"
          className="field"
          placeholder="Contoh: Rani Permata"
          value={form.name}
          onChange={(event) => updateField("name", event.target.value)}
        />

        <label className="field-label" htmlFor="customer-contact">
          Kontak
        </label>
        <input
          id="customer-contact"
          className="field"
          placeholder="Nomor WA / Telepon"
          value={form.contact}
          onChange={(event) => updateField("contact", event.target.value)}
        />

        <label className="field-label" htmlFor="customer-address">
          Alamat
        </label>
        <textarea
          id="customer-address"
          className="field area"
          placeholder="Alamat lengkap pengiriman"
          value={form.address}
          onChange={(event) => updateField("address", event.target.value)}
        />

        {error ? <p className="hint error">{error}</p> : null}

        <button
          type="submit"
          className="btn btn-primary"
          disabled={disabled || submitting}
        >
          {submitting ? "Menyimpan..." : "Tambah Customer"}
        </button>
      </form>

      <div className="customer-list">
        {customers.length === 0 ? (
          <p className="hint">Belum ada customer. Tambahkan data pertama sekarang.</p>
        ) : (
          customers.map((customer) => (
            <article key={customer.id} className="customer-item">
              <div>
                <h3>{customer.name || "Tanpa Nama"}</h3>
                <p>{customer.contact || "Kontak kosong"}</p>
              </div>
              <p>{customer.address || "Alamat kosong"}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
