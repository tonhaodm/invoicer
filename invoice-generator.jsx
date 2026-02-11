import { useState, useEffect, useRef } from "react";

const CURRENCIES = {
  BRL: { symbol: "R$", name: "Brazilian Real", locale: "pt-BR" },
  USD: { symbol: "$", name: "US Dollar", locale: "en-US" },
  GBP: { symbol: "£", name: "British Pound", locale: "en-GB" },
  EUR: { symbol: "€", name: "Euro", locale: "de-DE" },
  GYD: { symbol: "G$", name: "Guyanese Dollar", locale: "en-GY" },
};

const formatCurrency = (value, currency) => {
  const c = CURRENCIES[currency];
  const num = parseFloat(value) || 0;
  try {
    return new Intl.NumberFormat(c.locale, { style: "currency", currency }).format(num);
  } catch {
    return `${c.symbol} ${num.toFixed(2)}`;
  }
};

const STORAGE_KEYS = {
  invoices: "invoices-data",
  companies: "companies-data",
  bankDetails: "bank-details-data",
  issuer: "issuer-data",
  counter: "invoice-counter",
};

const emptyItem = () => ({
  id: Date.now() + Math.random(),
  description: "",
  quantity: 1,
  unitPrice: 0,
});

const emptyInvoice = () => {
  const today = new Date();
  const due = new Date(today);
  due.setDate(due.getDate() + 30);
  return {
    number: "",
    date: today.toISOString().split("T")[0],
    dueDate: due.toISOString().split("T")[0],
    dueTerm: "30",
    currency: "USD",
  issuer: { name: "", address: "", taxId: "", email: "", phone: "", website: "", logo: "" },
  recipient: { name: "", address: "", taxId: "", email: "" },
  bankDetails: { bankName: "", agency: "", account: "", pix: "", swift: "", iban: "" },
  items: [emptyItem()],
  notes: "",
  };
};

const AutocompleteInput = ({ value, onChange, suggestions, placeholder, label }) => {
  const [open, setOpen] = useState(false);
  const [filtered, setFiltered] = useState([]);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleChange = (val) => {
    onChange(val);
    const f = suggestions.filter(
      (s) => s.toLowerCase().includes(val.toLowerCase()) && s !== val
    );
    setFiltered(f);
    setOpen(f.length > 0);
  };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      {label && <label style={styles.label}>{label}</label>}
      <input
        style={styles.input}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={placeholder}
        onFocus={() => {
          const f = suggestions.filter((s) => s !== value);
          setFiltered(f);
          setOpen(f.length > 0);
        }}
      />
      {open && filtered.length > 0 && (
        <div style={styles.dropdown}>
          {filtered.slice(0, 5).map((s, i) => (
            <div
              key={i}
              style={styles.dropdownItem}
              onClick={() => { onChange(s); setOpen(false); }}
              onMouseEnter={(e) => (e.target.style.background = "#f4f4f2")}
              onMouseLeave={(e) => (e.target.style.background = "#fff")}
            >
              {s}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default function InvoiceGenerator() {
  const [view, setView] = useState("form");
  const [invoice, setInvoice] = useState(emptyInvoice());
  const [counter, setCounter] = useState(1);
  const [savedCompanies, setSavedCompanies] = useState([]);
  const [savedBanks, setSavedBanks] = useState([]);
  const [savedIssuers, setSavedIssuers] = useState([]);
  const [invoiceHistory, setInvoiceHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  const notify = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  useEffect(() => {
    const load = async () => {
      try {
        const [cRes, bRes, iRes, hRes, cnRes] = await Promise.all([
          window.storage.get(STORAGE_KEYS.companies).catch(() => null),
          window.storage.get(STORAGE_KEYS.bankDetails).catch(() => null),
          window.storage.get(STORAGE_KEYS.issuer).catch(() => null),
          window.storage.get(STORAGE_KEYS.invoices).catch(() => null),
          window.storage.get(STORAGE_KEYS.counter).catch(() => null),
        ]);
        if (cRes?.value) setSavedCompanies(JSON.parse(cRes.value));
        if (bRes?.value) setSavedBanks(JSON.parse(bRes.value));
        if (iRes?.value) setSavedIssuers(JSON.parse(iRes.value));
        if (hRes?.value) setInvoiceHistory(JSON.parse(hRes.value));
        if (cnRes?.value) {
          const c = parseInt(cnRes.value);
          setCounter(c);
          setInvoice((prev) => ({ ...prev, number: `INV-${String(c).padStart(4, "0")}` }));
        } else {
          setInvoice((prev) => ({ ...prev, number: "INV-0001" }));
        }
      } catch (e) {
        console.error("Load error:", e);
        setInvoice((prev) => ({ ...prev, number: "INV-0001" }));
      }
      setLoading(false);
    };
    load();
  }, []);

  const saveToStorage = async (key, data) => {
    try {
      await window.storage.set(key, JSON.stringify(data));
    } catch (e) {
      console.error("Save error:", e);
    }
  };

  const updateField = (section, field, value) => {
    setInvoice((prev) =>
      section
        ? { ...prev, [section]: { ...prev[section], [field]: value } }
        : { ...prev, [field]: value }
    );
  };

  const updateItem = (id, field, value) => {
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  };

  const addItem = () =>
    setInvoice((prev) => ({ ...prev, items: [...prev.items, emptyItem()] }));
  const removeItem = (id) =>
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== id),
    }));

  const selectSavedIssuer = (name) => {
    const found = savedIssuers.find((i) => i.name === name);
    if (found) setInvoice((prev) => ({ ...prev, issuer: { ...found } }));
  };

  const selectSavedRecipient = (name) => {
    const found = savedCompanies.find((c) => c.name === name);
    if (found) setInvoice((prev) => ({ ...prev, recipient: { ...found } }));
  };

  const selectSavedBank = (bankName) => {
    const found = savedBanks.find((b) => b.bankName === bankName);
    if (found) setInvoice((prev) => ({ ...prev, bankDetails: { ...found } }));
  };

  const handleSaveInvoice = async () => {
    if (!invoice.issuer.name || !invoice.recipient.name) {
      notify("Please fill in at least the issuer and recipient names.");
      return;
    }
    const existingComp = savedCompanies.find(
      (c) => c.name === invoice.recipient.name
    );
    let newCompanies = savedCompanies;
    if (!existingComp) {
      newCompanies = [...savedCompanies, { ...invoice.recipient }];
      setSavedCompanies(newCompanies);
      await saveToStorage(STORAGE_KEYS.companies, newCompanies);
    }
    const existingIssuer = savedIssuers.find(
      (i) => i.name === invoice.issuer.name
    );
    let newIssuers = savedIssuers;
    if (!existingIssuer) {
      newIssuers = [...savedIssuers, { ...invoice.issuer }];
      setSavedIssuers(newIssuers);
      await saveToStorage(STORAGE_KEYS.issuer, newIssuers);
    }
    if (invoice.bankDetails.bankName) {
      const existingBank = savedBanks.find(
        (b) => b.bankName === invoice.bankDetails.bankName
      );
      let newBanks = savedBanks;
      if (!existingBank) {
        newBanks = [...savedBanks, { ...invoice.bankDetails }];
        setSavedBanks(newBanks);
        await saveToStorage(STORAGE_KEYS.bankDetails, newBanks);
      }
    }
    const newHistory = [
      ...invoiceHistory,
      { ...invoice, savedAt: new Date().toISOString() },
    ];
    setInvoiceHistory(newHistory);
    await saveToStorage(STORAGE_KEYS.invoices, newHistory);
    const newCounter = counter + 1;
    setCounter(newCounter);
    await saveToStorage(STORAGE_KEYS.counter, newCounter.toString());

    notify(`Invoice ${invoice.number} saved successfully!`);
    setView("preview");
  };

  const startNewInvoice = () => {
    const num = `INV-${String(counter).padStart(4, "0")}`;
    setInvoice({ ...emptyInvoice(), number: num });
    setView("form");
  };

  const loadInvoice = (inv) => {
    setInvoice({
      ...inv,
      items: inv.items.map((i) => ({
        ...i,
        id: i.id || Date.now() + Math.random(),
      })),
    });
    setView("preview");
  };

  const handleDeleteInvoice = async (idx) => {
    const realIdx = invoiceHistory.length - 1 - idx;
    const updated = invoiceHistory.filter((_, i) => i !== realIdx);
    setInvoiceHistory(updated);
    await saveToStorage(STORAGE_KEYS.invoices, updated);
    notify("Invoice deleted.");
  };

  if (loading) {
    return (
      <div style={{ ...styles.page, display: "flex", alignItems: "center", justifyContent: "center", height: "100vh" }}>
        <div style={{ textAlign: "center", color: "#8a8a82" }}>
          <div style={{ fontSize: 32, marginBottom: 14, letterSpacing: 8, color: "#bab9b0" }}>◦ ◦ ◦</div>
          <div style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: 13, letterSpacing: 2, textTransform: "uppercase" }}>Loading</div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <link
        href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Instrument+Serif&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
        rel="stylesheet"
      />
      <style>{`
        @keyframes slideIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        @keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
        input:focus, textarea:focus { border-color: #3d3d37 !important; }
        ::selection { background: #e8e7e2; }
        * { box-sizing: border-box; }
      `}</style>

      {notification && (
        <div style={styles.notification}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ marginRight: 8, flexShrink: 0 }}>
            <circle cx="8" cy="8" r="8" fill="#3d3d37"/>
            <path d="M5 8.5L7 10.5L11 6" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          {notification}
        </div>
      )}

      <header style={styles.header}>
        <div style={styles.headerInner}>
          <div style={styles.logo}>
            <div style={styles.logoMark}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <rect x="1" y="1" width="16" height="16" rx="3" stroke="#3d3d37" strokeWidth="1.5"/>
                <path d="M5 6h8M5 9h5M5 12h7" stroke="#3d3d37" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
            </div>
            <span style={styles.logoText}>Invoicer</span>
          </div>
          <nav style={styles.nav}>
            {[
              { key: "form", label: "New" },
              { key: "preview", label: "Preview" },
              { key: "history", label: "History" },
            ].map((tab) => (
              <button
                key={tab.key}
                style={view === tab.key ? styles.navBtnActive : styles.navBtn}
                onClick={() => setView(tab.key)}
              >
                {tab.label}
                {tab.key === "history" && invoiceHistory.length > 0 && (
                  <span style={styles.badge}>{invoiceHistory.length}</span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main style={styles.main}>
        {view === "form" && (
          <FormView
            invoice={invoice} updateField={updateField} updateItem={updateItem}
            addItem={addItem} removeItem={removeItem} handleSave={handleSaveInvoice}
            savedCompanies={savedCompanies} savedIssuers={savedIssuers} savedBanks={savedBanks}
            selectSavedIssuer={selectSavedIssuer} selectSavedRecipient={selectSavedRecipient}
            selectSavedBank={selectSavedBank} setView={setView} notify={notify}
          />
        )}
        {view === "preview" && (
          <PreviewView
            invoice={invoice}
            startNew={startNewInvoice}
            setView={setView}
          />
        )}
        {view === "history" && (
          <HistoryView
            history={invoiceHistory}
            loadInvoice={loadInvoice}
            startNew={startNewInvoice}
            onDelete={handleDeleteInvoice}
          />
        )}
      </main>
    </div>
  );
}

function FormView({
  invoice, updateField, updateItem, addItem, removeItem, handleSave,
  savedCompanies, savedIssuers, savedBanks,
  selectSavedIssuer, selectSavedRecipient, selectSavedBank, setView, notify,
}) {
  const total = invoice.items.reduce(
    (s, i) => s + (parseFloat(i.quantity) || 0) * (parseFloat(i.unitPrice) || 0), 0
  );

  return (
    <div style={styles.formContainer}>
      {/* Invoice Details */}
      <div style={styles.section}>
        <SectionHead num="01" title="Invoice Details" />
        <div style={styles.grid3}>
          <div>
            <label style={styles.label}>Invoice Number</label>
            <input
              style={{ ...styles.input, background: "#f7f7f5", fontFamily: "'IBM Plex Mono', monospace", fontWeight: 500, color: "#3d3d37" }}
              value={invoice.number} readOnly
            />
          </div>
          <div>
            <label style={styles.label}>Issue Date</label>
            <input type="date" style={styles.input} value={invoice.date}
              onChange={(e) => {
                const newDate = e.target.value;
                updateField(null, "date", newDate);
                if (invoice.dueTerm !== "other" && newDate) {
                  const days = parseInt(invoice.dueTerm);
                  const d = new Date(newDate + "T00:00:00");
                  d.setDate(d.getDate() + days);
                  updateField(null, "dueDate", d.toISOString().split("T")[0]);
                }
              }} />
          </div>
          <div>
            <label style={styles.label}>Due Date</label>
            <select style={{ ...styles.input, appearance: "none", backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%238a8a82' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")", backgroundRepeat: "no-repeat", backgroundPosition: "right 12px center", paddingRight: 32, cursor: "pointer" }}
              value={invoice.dueTerm}
              onChange={(e) => {
                const term = e.target.value;
                updateField(null, "dueTerm", term);
                if (term === "other") {
                  updateField(null, "dueDate", "");
                } else if (term === "0") {
                  updateField(null, "dueDate", invoice.date);
                } else if (invoice.date) {
                  const d = new Date(invoice.date + "T00:00:00");
                  d.setDate(d.getDate() + parseInt(term));
                  updateField(null, "dueDate", d.toISOString().split("T")[0]);
                }
              }}>
              <option value="0">Due on Issue</option>
              <option value="30">Net 30 Days</option>
              <option value="45">Net 45 Days</option>
              <option value="60">Net 60 Days</option>
              <option value="other">Other</option>
            </select>
            {invoice.dueTerm === "other" && (
              <input type="date" style={{ ...styles.input, marginTop: 8 }} value={invoice.dueDate}
                onChange={(e) => updateField(null, "dueDate", e.target.value)}
                placeholder="Select date" />
            )}
          </div>
        </div>
        <div style={{ marginTop: 18 }}>
          <label style={styles.label}>Currency</label>
          <div style={styles.currencyGroup}>
            {Object.entries(CURRENCIES).map(([code, c]) => (
              <button
                key={code}
                style={invoice.currency === code ? styles.currencyBtnActive : styles.currencyBtn}
                onClick={() => updateField(null, "currency", code)}
              >
                <span style={{ fontWeight: 600, fontSize: 15 }}>{c.symbol}</span>
                <span style={{ fontSize: 10, opacity: 0.6, letterSpacing: 0.5 }}>{code}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Issuer */}
      <div style={styles.section}>
        <SectionHead num="02" title="Issuer (From)" />
        <div style={{ display: "flex", gap: 20, marginBottom: 18 }}>
          <div style={{ flexShrink: 0 }}>
            <label style={styles.label}>Company Logo</label>
            <div
              style={{
                width: 100, height: 100, borderRadius: 6,
                border: invoice.issuer.logo ? "1px solid #dddcd6" : "2px dashed #c8c7c1",
                background: invoice.issuer.logo ? "#fff" : "#f7f7f5",
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer", position: "relative", overflow: "hidden",
                transition: "border-color 0.2s",
              }}
              onClick={() => document.getElementById("logo-upload").click()}
              onMouseEnter={(e) => { if (!invoice.issuer.logo) e.currentTarget.style.borderColor = "#8a8a82"; }}
              onMouseLeave={(e) => { if (!invoice.issuer.logo) e.currentTarget.style.borderColor = "#c8c7c1"; }}
            >
              {invoice.issuer.logo ? (
                <>
                  <img src={invoice.issuer.logo} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "contain", padding: 6 }} />
                  <div
                    onClick={(e) => { e.stopPropagation(); updateField("issuer", "logo", ""); }}
                    style={{
                      position: "absolute", top: 4, right: 4, width: 20, height: 20,
                      borderRadius: "50%", background: "rgba(0,0,0,0.5)", color: "#fff",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 12, cursor: "pointer", opacity: 0.7, transition: "opacity 0.15s",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.opacity = 1)}
                    onMouseLeave={(e) => (e.currentTarget.style.opacity = 0.7)}
                  >×</div>
                </>
              ) : (
                <div style={{ textAlign: "center" }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ margin: "0 auto 4px", display: "block", opacity: 0.35 }}>
                    <rect x="3" y="3" width="18" height="18" rx="3" stroke="#3d3d37" strokeWidth="1.5"/>
                    <circle cx="8.5" cy="8.5" r="2" stroke="#3d3d37" strokeWidth="1.2"/>
                    <path d="M3 16l5-5 4 4 3-3 6 6" stroke="#3d3d37" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  <div style={{ fontSize: 10, color: "#bab9b0", fontWeight: 500 }}>Upload</div>
                </div>
              )}
              <input
                id="logo-upload"
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 2 * 1024 * 1024) { notify("Logo must be under 2MB."); return; }
                  const reader = new FileReader();
                  reader.onload = (ev) => updateField("issuer", "logo", ev.target.result);
                  reader.readAsDataURL(file);
                  e.target.value = "";
                }}
              />
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={styles.grid2}>
              <AutocompleteInput
                label="Company Name *" value={invoice.issuer.name}
                onChange={(v) => { updateField("issuer", "name", v); selectSavedIssuer(v); }}
                suggestions={savedIssuers.map((i) => i.name)}
                placeholder="Your company name"
              />
              <div>
                <label style={styles.label}>Tax ID / EIN</label>
                <input style={styles.input} value={invoice.issuer.taxId}
                  onChange={(e) => updateField("issuer", "taxId", e.target.value)}
                  placeholder="00-0000000" />
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <label style={styles.label}>Address</label>
              <input style={styles.input} value={invoice.issuer.address}
                onChange={(e) => updateField("issuer", "address", e.target.value)}
                placeholder="Full address" />
            </div>
          </div>
        </div>
        <div style={{ ...styles.grid3, marginTop: 14 }}>
          <div>
            <label style={styles.label}>Email</label>
            <input style={styles.input} value={invoice.issuer.email}
              onChange={(e) => updateField("issuer", "email", e.target.value)}
              placeholder="billing@company.com" />
          </div>
          <div>
            <label style={styles.label}>Phone</label>
            <input style={styles.input} value={invoice.issuer.phone}
              onChange={(e) => updateField("issuer", "phone", e.target.value)}
              placeholder="+1 (555) 000-0000" />
          </div>
          <div>
            <label style={styles.label}>Website</label>
            <input style={styles.input} value={invoice.issuer.website}
              onChange={(e) => updateField("issuer", "website", e.target.value)}
              placeholder="www.company.com" />
          </div>
        </div>
      </div>

      {/* Recipient */}
      <div style={styles.section}>
        <SectionHead num="03" title="Recipient (Bill To)" />
        <div style={styles.grid2}>
          <AutocompleteInput
            label="Company Name *" value={invoice.recipient.name}
            onChange={(v) => { updateField("recipient", "name", v); selectSavedRecipient(v); }}
            suggestions={savedCompanies.map((c) => c.name)}
            placeholder="Client company name"
          />
          <div>
            <label style={styles.label}>Tax ID / EIN</label>
            <input style={styles.input} value={invoice.recipient.taxId}
              onChange={(e) => updateField("recipient", "taxId", e.target.value)}
              placeholder="00-0000000" />
          </div>
        </div>
        <div style={{ marginTop: 14 }}>
          <label style={styles.label}>Address</label>
          <input style={styles.input} value={invoice.recipient.address}
            onChange={(e) => updateField("recipient", "address", e.target.value)}
            placeholder="Full address" />
        </div>
        <div style={{ marginTop: 14 }}>
          <label style={styles.label}>Email</label>
          <input style={styles.input} value={invoice.recipient.email}
            onChange={(e) => updateField("recipient", "email", e.target.value)}
            placeholder="contact@client.com" />
        </div>
      </div>

      {/* Line Items */}
      <div style={styles.section}>
        <SectionHead num="04" title="Line Items" />
        <div style={styles.itemsTable}>
          <div style={styles.itemsHeader}>
            <span style={{ flex: 3 }}>Description</span>
            <span style={{ flex: 1, textAlign: "center" }}>Qty</span>
            <span style={{ flex: 1.5, textAlign: "right" }}>Unit Price</span>
            <span style={{ flex: 1.5, textAlign: "right" }}>Amount</span>
            <span style={{ width: 36 }} />
          </div>
          {invoice.items.map((item) => {
            const t = (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
            return (
              <div key={item.id} style={styles.itemRow}>
                <div style={{ flex: 3, paddingRight: 8 }}>
                  <input style={styles.inputCompact} value={item.description}
                    onChange={(e) => updateItem(item.id, "description", e.target.value)}
                    placeholder="Service or product description" />
                </div>
                <div style={{ flex: 1, paddingRight: 8 }}>
                  <input type="number" min="0" style={{ ...styles.inputCompact, textAlign: "center" }}
                    value={item.quantity}
                    onChange={(e) => updateItem(item.id, "quantity", e.target.value)} />
                </div>
                <div style={{ flex: 1.5, paddingRight: 8 }}>
                  <input type="number" min="0" step="0.01"
                    style={{ ...styles.inputCompact, textAlign: "right" }}
                    value={item.unitPrice}
                    onChange={(e) => updateItem(item.id, "unitPrice", e.target.value)} />
                </div>
                <div style={{ flex: 1.5, display: "flex", alignItems: "center", justifyContent: "flex-end",
                  fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, color: "#3d3d37", fontWeight: 500 }}>
                  {formatCurrency(t, invoice.currency)}
                </div>
                <div style={{ width: 36, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {invoice.items.length > 1 && (
                    <button onClick={() => removeItem(item.id)} style={styles.removeBtn}>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path d="M4 4l6 6M10 4l-6 6" stroke="#c45" strokeWidth="1.5" strokeLinecap="round"/>
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <button onClick={addItem} style={styles.addItemBtn}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ marginRight: 6 }}>
            <path d="M7 2v10M2 7h10" stroke="#8a8a82" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          Add Item
        </button>
        <div style={styles.totalBar}>
          <span style={{ fontSize: 12, color: "#8a8a82", textTransform: "uppercase", letterSpacing: 1.5, fontWeight: 600 }}>Total</span>
          <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 24, fontWeight: 600, color: "#1a1a18" }}>
            {formatCurrency(total, invoice.currency)}
          </span>
        </div>
      </div>

      {/* Bank Details */}
      <div style={styles.section}>
        <SectionHead num="05" title="Bank Details" />
        <div style={styles.grid2}>
          <AutocompleteInput
            label="Bank Name" value={invoice.bankDetails.bankName}
            onChange={(v) => { updateField("bankDetails", "bankName", v); selectSavedBank(v); }}
            suggestions={savedBanks.map((b) => b.bankName)}
            placeholder="Bank name"
          />
          <div>
            <label style={styles.label}>Branch / Agency</label>
            <input style={styles.input} value={invoice.bankDetails.agency}
              onChange={(e) => updateField("bankDetails", "agency", e.target.value)}
              placeholder="0000" />
          </div>
        </div>
        <div style={{ ...styles.grid2, marginTop: 14 }}>
          <div>
            <label style={styles.label}>Account Number</label>
            <input style={styles.input} value={invoice.bankDetails.account}
              onChange={(e) => updateField("bankDetails", "account", e.target.value)}
              placeholder="00000-0" />
          </div>
          <div>
            <label style={styles.label}>PIX Key</label>
            <input style={styles.input} value={invoice.bankDetails.pix}
              onChange={(e) => updateField("bankDetails", "pix", e.target.value)}
              placeholder="PIX key" />
          </div>
        </div>
        <div style={{ ...styles.grid2, marginTop: 14 }}>
          <div>
            <label style={styles.label}>SWIFT / BIC</label>
            <input style={styles.input} value={invoice.bankDetails.swift}
              onChange={(e) => updateField("bankDetails", "swift", e.target.value)}
              placeholder="SWIFT code" />
          </div>
          <div>
            <label style={styles.label}>IBAN</label>
            <input style={styles.input} value={invoice.bankDetails.iban}
              onChange={(e) => updateField("bankDetails", "iban", e.target.value)}
              placeholder="IBAN" />
          </div>
        </div>
      </div>

      {/* Notes */}
      <div style={styles.section}>
        <SectionHead num="06" title="Notes" />
        <textarea style={styles.textarea} value={invoice.notes}
          onChange={(e) => updateField(null, "notes", e.target.value)}
          placeholder="Payment terms, conditions, or additional notes..." rows={3} />
      </div>

      {/* Actions */}
      <div style={styles.actions}>
        <button onClick={() => setView("preview")} style={styles.ghostBtn}>Preview</button>
        <button onClick={handleSave} style={styles.primaryBtn}>Save Invoice</button>
      </div>
    </div>
  );
}

function SectionHead({ num, title }) {
  return (
    <div style={styles.sectionHeader}>
      <span style={styles.sectionNum}>{num}</span>
      <h2 style={styles.sectionTitle}>{title}</h2>
    </div>
  );
}

function PreviewView({ invoice, startNew, setView }) {
  const total = invoice.items.reduce(
    (s, i) => s + (parseFloat(i.quantity) || 0) * (parseFloat(i.unitPrice) || 0), 0
  );
  const fmtDate = (d) => {
    if (!d) return "—";
    try {
      return new Date(d + "T00:00:00").toLocaleDateString("en-US", {
        year: "numeric", month: "long", day: "numeric",
      });
    } catch { return d; }
  };

  const hasBankDetails = invoice.bankDetails.bankName || invoice.bankDetails.account || invoice.bankDetails.swift || invoice.bankDetails.iban;
  const hasContact = invoice.issuer.email || invoice.issuer.phone || invoice.issuer.website;

  return (
    <div style={{ maxWidth: 820, margin: "0 auto" }}>
      <div style={styles.previewActions}>
        <button onClick={() => setView("form")} style={styles.ghostBtn}>← Edit</button>
        <button onClick={startNew} style={styles.primaryBtn}>+ New Invoice</button>
      </div>

      <div style={styles.invoicePaper}>
        {/* Header */}
        <div style={styles.invHeader}>
          <div style={{ flex: 1, display: "flex", alignItems: "flex-start", gap: 16 }}>
            {invoice.issuer.logo && (
              <img src={invoice.issuer.logo} alt="Logo"
                style={{ width: 64, height: 64, objectFit: "contain", borderRadius: 4, flexShrink: 0 }} />
            )}
            <div>
              <div style={styles.invCompanyName}>
                {invoice.issuer.name || "Company Name"}
              </div>
              {invoice.issuer.address && <div style={styles.invSubtext}>{invoice.issuer.address}</div>}
              {invoice.issuer.taxId && <div style={styles.invSubtext}>Tax ID: {invoice.issuer.taxId}</div>}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={styles.invInvoiceLabel}>INVOICE</div>
            <div style={styles.invInvoiceNumber}>{invoice.number}</div>
          </div>
        </div>

        <div style={styles.invDivider} />

        {/* Meta + Bill To */}
        <div style={{ display: "flex", gap: 48, marginBottom: 36 }}>
          <div style={{ flex: 1 }}>
            <div style={styles.invFieldLabel}>Issued</div>
            <div style={styles.invFieldValue}>{fmtDate(invoice.date)}</div>
            {invoice.dueDate && (
              <>
                <div style={{ ...styles.invFieldLabel, marginTop: 14 }}>Due Date</div>
                <div style={styles.invFieldValue}>
                  {fmtDate(invoice.dueDate)}
                  {invoice.dueTerm && invoice.dueTerm !== "other" && invoice.dueTerm !== "0" && (
                    <span style={{ color: "#8a8a82", fontSize: 12, marginLeft: 6 }}>
                      (Net {invoice.dueTerm})
                    </span>
                  )}
                </div>
              </>
            )}
            <div style={{ ...styles.invFieldLabel, marginTop: 14 }}>Currency</div>
            <div style={styles.invFieldValue}>{invoice.currency} — {CURRENCIES[invoice.currency].name}</div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={styles.invFieldLabel}>Bill To</div>
            <div style={{ ...styles.invFieldValue, fontWeight: 600, fontSize: 15 }}>
              {invoice.recipient.name || "—"}
            </div>
            {invoice.recipient.taxId && <div style={styles.invSubtext2}>Tax ID: {invoice.recipient.taxId}</div>}
            {invoice.recipient.address && <div style={styles.invSubtext2}>{invoice.recipient.address}</div>}
            {invoice.recipient.email && <div style={styles.invSubtext2}>{invoice.recipient.email}</div>}
          </div>
        </div>

        {/* Items */}
        <div style={styles.invTableWrapper}>
          <div style={styles.invTableHead}>
            <span style={{ flex: 3 }}>Description</span>
            <span style={{ flex: 1, textAlign: "center" }}>Qty</span>
            <span style={{ flex: 1.5, textAlign: "right" }}>Unit Price</span>
            <span style={{ flex: 1.5, textAlign: "right" }}>Amount</span>
          </div>
          {invoice.items.map((item, idx) => {
            const t = (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
            return (
              <div key={idx} style={styles.invTableRow}>
                <span style={{ flex: 3, color: "#1a1a18" }}>{item.description || "—"}</span>
                <span style={{ flex: 1, textAlign: "center", color: "#6b6b63" }}>{item.quantity}</span>
                <span style={{ flex: 1.5, textAlign: "right", color: "#6b6b63", fontFamily: "'IBM Plex Mono', monospace", fontSize: 13 }}>
                  {formatCurrency(item.unitPrice, invoice.currency)}
                </span>
                <span style={{ flex: 1.5, textAlign: "right", fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, fontWeight: 500, color: "#1a1a18" }}>
                  {formatCurrency(t, invoice.currency)}
                </span>
              </div>
            );
          })}
        </div>

        <div style={styles.invTotalSection}>
          <div style={styles.invSubtotalRow}>
            <span>Subtotal</span>
            <span>{formatCurrency(total, invoice.currency)}</span>
          </div>
          <div style={styles.invGrandTotal}>
            <span>Total Due</span>
            <span>{formatCurrency(total, invoice.currency)}</span>
          </div>
        </div>

        {/* Bank + Contact */}
        {(hasBankDetails || hasContact) && (
          <div style={{ display: "flex", gap: 40, marginTop: 36 }}>
            {hasBankDetails && (
              <div style={{ flex: 1 }}>
                <div style={{ ...styles.invFieldLabel, marginBottom: 10 }}>Payment Details</div>
                <div style={styles.detailCard}>
                  {invoice.bankDetails.bankName && <DetailRow label="Bank" value={invoice.bankDetails.bankName} />}
                  {invoice.bankDetails.agency && <DetailRow label="Branch" value={invoice.bankDetails.agency} />}
                  {invoice.bankDetails.account && <DetailRow label="Account" value={invoice.bankDetails.account} />}
                  {invoice.bankDetails.pix && <DetailRow label="PIX" value={invoice.bankDetails.pix} />}
                  {invoice.bankDetails.swift && <DetailRow label="SWIFT" value={invoice.bankDetails.swift} />}
                  {invoice.bankDetails.iban && <DetailRow label="IBAN" value={invoice.bankDetails.iban} />}
                </div>
              </div>
            )}
            {hasContact && (
              <div style={{ flex: 1 }}>
                <div style={{ ...styles.invFieldLabel, marginBottom: 10 }}>Issuer Contact</div>
                <div style={styles.detailCard}>
                  {invoice.issuer.email && <DetailRow label="Email" value={invoice.issuer.email} />}
                  {invoice.issuer.phone && <DetailRow label="Phone" value={invoice.issuer.phone} />}
                  {invoice.issuer.website && <DetailRow label="Web" value={invoice.issuer.website} />}
                </div>
              </div>
            )}
          </div>
        )}

        {invoice.notes && (
          <div style={{ marginTop: 32, paddingTop: 20, borderTop: "1px solid #e8e7e2" }}>
            <div style={{ ...styles.invFieldLabel, marginBottom: 8 }}>Notes</div>
            <div style={{ fontSize: 13, color: "#6b6b63", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{invoice.notes}</div>
          </div>
        )}

        <div style={styles.invFooter}>
          <div style={styles.invFooterLine} />
          <div style={{ fontSize: 11, color: "#bab9b0", textAlign: "center", marginTop: 14, letterSpacing: 0.3 }}>
            {invoice.issuer.name || "Company"} — {invoice.number} — Generated {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 12.5 }}>
      <span style={{ color: "#8a8a82" }}>{label}</span>
      <span style={{ color: "#3d3d37", fontFamily: "'IBM Plex Mono', monospace", fontSize: 12 }}>{value}</span>
    </div>
  );
}

function HistoryView({ history, loadInvoice, startNew, onDelete }) {
  if (history.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "100px 20px", animation: "fadeIn 0.4s ease" }}>
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" style={{ marginBottom: 16, opacity: 0.25 }}>
          <rect x="6" y="6" width="36" height="36" rx="6" stroke="#3d3d37" strokeWidth="2"/>
          <path d="M14 16h20M14 24h12M14 32h16" stroke="#3d3d37" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
        <div style={{ fontSize: 17, color: "#8a8a82", fontFamily: "'Instrument Sans', sans-serif", marginBottom: 24, fontWeight: 500 }}>
          No invoices saved yet
        </div>
        <button onClick={startNew} style={styles.primaryBtn}>Create First Invoice</button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 820, margin: "0 auto", animation: "fadeIn 0.3s ease" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
        <h2 style={{ fontFamily: "'Instrument Serif', serif", fontSize: 26, color: "#1a1a18", margin: 0 }}>
          Invoice History
        </h2>
        <button onClick={startNew} style={styles.primaryBtn}>+ New Invoice</button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {[...history].reverse().map((inv, idx) => {
          const total = inv.items.reduce(
            (s, i) => s + (parseFloat(i.quantity) || 0) * (parseFloat(i.unitPrice) || 0), 0
          );
          return (
            <div key={idx} style={styles.historyCard}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#c8c7c1"; e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.04)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e8e7e2"; e.currentTarget.style.boxShadow = "none"; }}
            >
              <div onClick={() => loadInvoice(inv)} style={{ display: "flex", alignItems: "center", gap: 18, flex: 1, cursor: "pointer" }}>
                <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, fontWeight: 600, color: "#3d3d37", minWidth: 90 }}>
                  {inv.number}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, color: "#1a1a18", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {inv.recipient.name}
                  </div>
                  <div style={{ fontSize: 12, color: "#bab9b0", marginTop: 2 }}>
                    {inv.issuer.name}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 14, fontWeight: 600, color: "#1a1a18" }}>
                    {formatCurrency(total, inv.currency)}
                  </div>
                  <div style={{ fontSize: 11, color: "#bab9b0", marginTop: 2 }}>
                    {inv.date
                      ? new Date(inv.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                      : "—"}
                  </div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); onDelete(idx); }}
                  style={{ border: "none", background: "none", cursor: "pointer", padding: 4, opacity: 0.4 }}
                  onMouseEnter={(e) => (e.currentTarget.style.opacity = 1)}
                  onMouseLeave={(e) => (e.currentTarget.style.opacity = 0.4)}
                  title="Delete"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M4 4l8 8M12 4l-8 8" stroke="#c45" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f2f1ec",
    fontFamily: "'Instrument Sans', sans-serif",
    color: "#3d3d37",
    fontSize: 14,
  },
  header: {
    background: "#fafaf8",
    borderBottom: "1px solid #e8e7e2",
    position: "sticky",
    top: 0,
    zIndex: 100,
  },
  headerInner: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "10px 24px",
    maxWidth: 880,
    margin: "0 auto",
  },
  logo: { display: "flex", alignItems: "center", gap: 10 },
  logoMark: { display: "flex", alignItems: "center" },
  logoText: {
    fontSize: 17,
    fontWeight: 700,
    color: "#1a1a18",
    letterSpacing: -0.5,
  },
  nav: { display: "flex", gap: 2 },
  navBtn: {
    padding: "7px 14px", border: "none", background: "transparent", color: "#8a8a82",
    fontSize: 13, fontWeight: 500, cursor: "pointer", borderRadius: 5,
    fontFamily: "'Instrument Sans', sans-serif", transition: "all 0.15s",
    display: "flex", alignItems: "center", gap: 4,
  },
  navBtnActive: {
    padding: "7px 14px", border: "none", background: "#1a1a18", color: "#fafaf8",
    fontSize: 13, fontWeight: 500, cursor: "pointer", borderRadius: 5,
    fontFamily: "'Instrument Sans', sans-serif",
    display: "flex", alignItems: "center", gap: 4,
  },
  badge: {
    marginLeft: 4, background: "rgba(255,255,255,0.2)", fontSize: 10,
    padding: "1px 6px", borderRadius: 8, fontWeight: 600,
  },
  main: { padding: "28px 20px 80px" },
  formContainer: { maxWidth: 820, margin: "0 auto" },
  section: {
    background: "#fafaf8",
    borderRadius: 8,
    padding: "24px 28px",
    marginBottom: 12,
    border: "1px solid #e8e7e2",
  },
  sectionHeader: {
    display: "flex", alignItems: "center", gap: 12, marginBottom: 22,
  },
  sectionNum: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 10,
    fontWeight: 600,
    color: "#bab9b0",
    background: "#f2f1ec",
    padding: "3px 8px",
    borderRadius: 4,
    letterSpacing: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 600,
    color: "#1a1a18",
    margin: 0,
    fontFamily: "'Instrument Sans', sans-serif",
    letterSpacing: -0.2,
  },
  grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 },
  grid3: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 },
  label: {
    display: "block", fontSize: 11, fontWeight: 600, color: "#8a8a82",
    marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.8,
  },
  input: {
    width: "100%", padding: "10px 12px", border: "1px solid #dddcd6", borderRadius: 5,
    fontSize: 14, color: "#1a1a18", fontFamily: "'Instrument Sans', sans-serif",
    outline: "none", boxSizing: "border-box", transition: "border-color 0.2s",
    background: "#fff",
  },
  inputCompact: {
    width: "100%", padding: "9px 10px", border: "1px solid #dddcd6", borderRadius: 4,
    fontSize: 13, color: "#1a1a18", fontFamily: "'Instrument Sans', sans-serif",
    outline: "none", boxSizing: "border-box", background: "#fff",
  },
  textarea: {
    width: "100%", padding: "10px 12px", border: "1px solid #dddcd6", borderRadius: 5,
    fontSize: 14, color: "#1a1a18", fontFamily: "'Instrument Sans', sans-serif",
    outline: "none", boxSizing: "border-box", resize: "vertical", minHeight: 72,
    background: "#fff",
  },
  currencyGroup: { display: "flex", gap: 6, flexWrap: "wrap" },
  currencyBtn: {
    display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
    padding: "10px 18px", border: "1px solid #dddcd6", background: "#fff",
    borderRadius: 5, cursor: "pointer", fontSize: 14, color: "#6b6b63",
    fontFamily: "'Instrument Sans', sans-serif", transition: "all 0.15s",
  },
  currencyBtnActive: {
    display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
    padding: "10px 18px", border: "1px solid #1a1a18", background: "#1a1a18",
    borderRadius: 5, cursor: "pointer", fontSize: 14, color: "#fafaf8",
    fontFamily: "'Instrument Sans', sans-serif",
  },
  dropdown: {
    position: "absolute", top: "100%", left: 0, right: 0, background: "#fff",
    border: "1px solid #dddcd6", borderRadius: 5,
    boxShadow: "0 8px 24px rgba(0,0,0,0.06)",
    zIndex: 50, overflow: "hidden", marginTop: 2,
  },
  dropdownItem: {
    padding: "10px 12px", cursor: "pointer", fontSize: 13, color: "#3d3d37",
    transition: "background 0.1s",
  },
  itemsTable: { marginBottom: 14 },
  itemsHeader: {
    display: "flex", alignItems: "center", padding: "8px 4px", fontSize: 10,
    textTransform: "uppercase", letterSpacing: 1, color: "#bab9b0", fontWeight: 600,
    borderBottom: "1px solid #e8e7e2",
  },
  itemRow: {
    display: "flex", alignItems: "center", padding: "8px 4px",
    borderBottom: "1px solid #f2f1ec",
  },
  removeBtn: {
    width: 28, height: 28, border: "none", background: "#fef5f5",
    borderRadius: 5, cursor: "pointer", display: "flex",
    alignItems: "center", justifyContent: "center",
  },
  addItemBtn: {
    display: "flex", alignItems: "center", justifyContent: "center",
    padding: "11px 16px", border: "1px dashed #c8c7c1", background: "transparent",
    borderRadius: 5, cursor: "pointer", fontSize: 13, color: "#8a8a82",
    fontFamily: "'Instrument Sans', sans-serif", width: "100%", transition: "all 0.15s",
    fontWeight: 500,
  },
  totalBar: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "18px 0 0", marginTop: 14, borderTop: "2px solid #1a1a18",
  },
  actions: {
    display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8,
  },
  primaryBtn: {
    padding: "10px 22px", border: "none", background: "#1a1a18", color: "#fafaf8",
    borderRadius: 5, cursor: "pointer", fontSize: 13, fontWeight: 600,
    fontFamily: "'Instrument Sans', sans-serif", transition: "all 0.15s",
    letterSpacing: -0.1,
  },
  ghostBtn: {
    padding: "10px 22px", border: "1px solid #dddcd6", background: "#fafaf8",
    color: "#3d3d37", borderRadius: 5, cursor: "pointer", fontSize: 13,
    fontWeight: 500, fontFamily: "'Instrument Sans', sans-serif",
    transition: "all 0.15s",
  },
  previewActions: {
    display: "flex", justifyContent: "space-between", marginBottom: 20,
  },
  notification: {
    position: "fixed", top: 16, right: 16, background: "#1a1a18", color: "#fafaf8",
    padding: "12px 20px", borderRadius: 6, fontSize: 13, fontWeight: 500, zIndex: 200,
    boxShadow: "0 8px 28px rgba(0,0,0,0.12)", fontFamily: "'Instrument Sans', sans-serif",
    animation: "slideIn 0.3s ease", display: "flex", alignItems: "center",
  },
  invoicePaper: {
    background: "#fff", borderRadius: 3, padding: "52px 52px 44px",
    border: "1px solid #e8e7e2",
    boxShadow: "0 1px 4px rgba(0,0,0,0.03)",
  },
  invHeader: {
    display: "flex", justifyContent: "space-between", alignItems: "flex-start",
    marginBottom: 24,
  },
  invCompanyName: {
    fontSize: 26, fontFamily: "'Instrument Serif', serif", color: "#1a1a18",
    letterSpacing: -0.5, lineHeight: 1.2,
  },
  invSubtext: { fontSize: 13, color: "#8a8a82", marginTop: 3, lineHeight: 1.5 },
  invInvoiceLabel: {
    fontSize: 10, textTransform: "uppercase", letterSpacing: 4, color: "#bab9b0",
    marginBottom: 6, fontWeight: 600,
  },
  invInvoiceNumber: {
    fontFamily: "'IBM Plex Mono', monospace", fontSize: 20, fontWeight: 600, color: "#1a1a18",
  },
  invDivider: { height: 2, background: "#1a1a18", marginBottom: 32 },
  invFieldLabel: {
    fontSize: 10, textTransform: "uppercase", letterSpacing: 1.5, color: "#bab9b0",
    fontWeight: 600, marginBottom: 4,
  },
  invFieldValue: { fontSize: 14, color: "#1a1a18", lineHeight: 1.5 },
  invSubtext2: { fontSize: 13, color: "#6b6b63", lineHeight: 1.6 },
  invTableWrapper: {
    borderRadius: 5, overflow: "hidden", border: "1px solid #e8e7e2",
  },
  invTableHead: {
    display: "flex", padding: "10px 18px", background: "#f7f7f5", fontSize: 10,
    textTransform: "uppercase", letterSpacing: 1, color: "#8a8a82", fontWeight: 600,
  },
  invTableRow: {
    display: "flex", padding: "13px 18px", fontSize: 14, borderTop: "1px solid #f2f1ec",
    alignItems: "center",
  },
  invTotalSection: { marginTop: 18 },
  invSubtotalRow: {
    display: "flex", justifyContent: "space-between", padding: "8px 18px",
    fontSize: 14, color: "#8a8a82", fontFamily: "'IBM Plex Mono', monospace",
  },
  invGrandTotal: {
    display: "flex", justifyContent: "space-between", padding: "16px 18px",
    fontSize: 20, fontWeight: 700, color: "#1a1a18", borderTop: "2px solid #1a1a18",
    fontFamily: "'IBM Plex Mono', monospace", marginTop: 4,
  },
  detailCard: {
    background: "#f7f7f5", borderRadius: 5, padding: "12px 16px",
    border: "1px solid #eeeee8",
  },
  invFooter: { marginTop: 44 },
  invFooterLine: {
    height: 1,
    background: "linear-gradient(90deg, transparent, #dddcd6, transparent)",
  },
  historyCard: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "16px 20px", background: "#fafaf8", borderRadius: 6,
    border: "1px solid #e8e7e2", transition: "all 0.15s",
  },
};
