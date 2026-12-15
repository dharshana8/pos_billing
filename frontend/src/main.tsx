import { useLayoutEffect } from "react";
import { lookup, sale } from "./api";
import { flushSync } from "react-dom";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import * as I from "lucide-react";
import {
  categories,
  service,
  quote,
  parse,
  amount,
  money,
  empty,
  type Bill,
  type Product,
  type Receipt,
} from "./service";
import "./style.css";
const icons = [
  I.ShoppingBasket,
  I.ShoppingBag,
  I.Milk,
  I.Popcorn,
  I.CupSoda,
  I.SprayCan,
  I.Bath,
  I.Apple,
  I.Ellipsis,
];
const actions = [
  "Loose Item",
  "Enter Weight",
  "Price Check",
  "Add Discount",
  "Add by Code",
  "Customer",
];
const keys = [
  "Search",
  "Scan",
  "Add by Code",
  "Undo",
  "Hold",
  "Price Check",
  "Enter Weight",
  "Add Discount",
  "Pay",
];
const codes = [2, 3, 4, 5, 6, 7, 8, 10, 12];
const groups = [
  ["Billing", "Checkout", "Held Bills", "Recent Bills"],
  ["Operations", "Products", "Inventory", "Purchases"],
  ["Reports", "Sales", "Reports"],
  ["Customers", "Customers", "Loyalty"],
  ["Settings", "Settings"],
];
const nav = [
  I.ShoppingCart,
  I.Bookmark,
  I.Clock,
  I.Box,
  I.Layers,
  I.Truck,
  I.ChartColumn,
  I.FileText,
  I.Users,
  I.Star,
  I.Settings,
];
function Sidebar({ act }: { act: (s: string) => void }) {
  let i = 0;
  return (
    <aside>
      <strong>
        <b>PB</b>
        <div>
          Pondy Bazaar<small>Supermarket</small>
        </div>
      </strong>
      {groups.map(([title, ...items]) => (
        <section key={title}>
          {title.toUpperCase()}
          {items.map((label) => {
            const Icon = nav[i++],
              locked = i > 3;
            return (
              <button
                key={label}
                disabled={locked}
                title={locked ? "Future module" : label}
                onClick={() => act(label)}
              >
                <Icon />
                {label}
                {label === "Held Bills" &&
                  service.held.length > 0 &&
                  " · " + service.held.length}
              </button>
            );
          })}
        </section>
      ))}
      <strong>
        <i>DC</i>
        <div>
          Demo Cashier<small>Cashier</small>
        </div>
        <I.LogOut aria-label="Sign-out unavailable" />
      </strong>
    </aside>
  );
}
function Header({
  dark,
  toggle,
  act,
}: {
  dark: boolean;
  toggle: () => void;
  act: (s: string) => void;
}) {
  const [now, set] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => set(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  return (
    <header>
      Billing / <b>Checkout</b>
      <button className="box ml-auto" onClick={() => act("Counter")}>
        <I.Monitor />
        Counter 01
        <I.ChevronDown />
      </button>
      <span className="good">● Local demo</span>
      <span>
        {now.toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })}
      </span>
      <button aria-label="Switch theme" onClick={toggle}>
        {dark ? <I.Moon /> : <I.Sun color="#de8300" />}
      </button>
      <button onClick={() => act("Cashier")}>
        <i>
          <I.User />
        </i>
        Cashier
        <I.ChevronDown />
      </button>
    </header>
  );
}
function Summary({ bill }: { bill: Bill }) {
  const t = quote(bill);
  return (
    <div className="summary">
      <h2>
        <I.FileText /> Bill Summary
      </h2>
      {Object.entries({
        "MRP Total": t.mrp,
        Savings: t.savings,
        ...(t.discount ? { Discount: t.discount } : {}),
        "Taxable Amount": t.taxable,
        CGST: t.cgst,
        SGST: t.sgst,
        "Total GST": t.gst,
      }).map(([k, v]) => (
        <div
          key={k}
          className={["Savings", "Discount"].includes(k) ? "good" : ""}
        >
          {k}
          <b>
            {["Savings", "Discount"].includes(k) ? "− " : ""}₹ {money(v)}
          </b>
        </div>
      ))}
      <h2 className="green">
        Net Payable <strong>₹ {money(t.total)}</strong>
      </h2>
    </div>
  );
}
function Preview({ r }: { r: Receipt }) {
  return (
    <>
      <b>
        DEMO #{r.id} · Counter 01 · {r.date}
      </b>
      <p>
        {r.bill.customer} · Sample GST · Simulated {r.mode}
      </p>
      {r.bill.lines.map((l) => (
        <p key={l.p.code}>
          {l.p.name} ({l.p.unit}) × {l.q / (l.p.loose ? 1000 : 1)} @ ₹
          {money(l.p.price)} = ₹{money(amount(l))}
        </p>
      ))}
      <Summary bill={r.bill} />
      {Object.entries(quote(r.bill).taxes).map(([rate, t]) => (
        <p key={rate}>
          Included GST at {rate}% · ₹{money(t)}
        </p>
      ))}
      <p>
        Received ₹{money(r.paid)} · Change ₹
        {money(r.paid - quote(r.bill).total)}
      </p>
      <button className="box" onClick={() => window.print()}>
        Print preview
      </button>
    </>
  );
}
function App() {
  const [dark, setDark] = useState(localStorage.theme === "dark");
  const [bill, setBill] = useState<Bill>(service.sample),
    [history, save] = useState<Bill[]>([]);
  const [query, search] = useState(""),
    [group, filter] = useState(""),
    [recent, remember] = useState<Product[]>([]);
  const [modal, show] = useState(""),
    [value, enter] = useState(""),
    [product, pick] = useState<Product>(),
    [edit, setEdit] = useState(false);
  const [mode, select] = useState("Cash"),
    [cash, tender] = useState("500.00"),
    [receipt, view] = useState<Receipt>();
  const [note, tell] = useState(""),
    [error, warn] = useState("");
  const scan = useRef<HTMLInputElement>(null),
    paid = useRef<HTMLInputElement>(null);
  const { lines } = bill,
    t = quote(bill),
    cashMode = mode === "Cash",
    received = cashMode ? parse(cash) : t.total;
  const [pending, busy] = useState(false),
    [waiting, count] = useState(0);
  const valid =
    !pending &&
    !waiting &&
    t.total > 0 &&
    !!lines.length &&
    received >= t.total;

  const [found, setFound] = useState<Product[]>([]),
    [offset, page] = useState(0);
  const term = modal === "Price Check" ? value : query;
  const results =
    !term && ["Recent", "Quick Sell"].includes(group)
      ? service.search("", group, recent)
      : found;
  useEffect(() => {
    let active = true;
    setFound([]);
    if (!term && !group && modal !== "Price Check") return;
    const timer = setTimeout(
      () =>
        lookup(term, modal ? "" : group, offset)
          .then((rows) => {
            if (active) setFound(rows);
          })
          .catch(() => {
            if (active) warn("Catalog offline");
          }),
      80,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, group, offset, modal]);
  const queue = useRef(Promise.resolve()),
    latest = useRef(add),
    dialog = useRef(modal);
  latest.current = add;
  dialog.current = modal;
  function commitCode(code: string, manual = false) {
    if (!code.trim()) return;
    if (!manual) {
      search("");
      filter("");
      page(0);
    }
    count((n) => n + 1);
    queue.current = queue.current
      .then(async () => {
        const rows = await lookup(code);
        if (dialog.current && dialog.current !== "Add by Code")
          return warn("Finish dialog and rescan");
        if (rows.length === 1 && (!manual || rows[0].code === code))
          flushSync(() => {
            const partial = scan.current?.value;
            latest.current(rows[0]);
            if (partial && !manual) search(partial);
          });
        else {
          warn(
            rows.length
              ? "Choose an exact product"
              : "Unknown barcode · Try a name",
          );
          if (rows.length && !manual) search(code);
        }
      })
      .catch(() => warn("Catalog offline · rescan"))
      .finally(() => count((n) => n - 1));
  }
  const request = useRef({ body: "", key: "" });

  function reset(g = "") {
    page(0);
    filter(g);
    search("");
    show("");
    warn("");
    requestAnimationFrame(() => scan.current?.focus());
  }
  function change(next: Bill, record = true) {
    save(record ? [...history.slice(-49), bill] : []);
    setBill({ ...next, discount: quote(next).discount });
    tender("");
    select("Cash");
    tell("");
    reset();
  }
  function update(p: Product, q: number) {
    if (q > (p.loose ? 99999 : 999)) {
      warn("Quantity limit reached");
      return;
    }
    const next = lines
      .map((l) => (l.p.code === p.code ? { p, q } : l))
      .filter((l) => l.q);
    if (!lines.some((l) => l.p.code === p.code)) next.push({ p, q });
    change({ ...bill, lines: next });
    if (q) {
      tell(p.name);
      remember([p, ...recent.filter((x) => x.code !== p.code)].slice(0, 9));
      requestAnimationFrame(() =>
        document.getElementById(p.code)?.scrollIntoView({ block: "nearest" }),
      );
    }
  }
  function add(p: Product, editing = false) {
    const q = lines.find((l) => l.p.code === p.code)?.q || 0;
    if (p.loose) {
      pick(p);
      setEdit(editing);
      enter(editing ? String(q / 1000) : "");
      warn("");
      show("Weight");
    } else update(p, q + 1);
  }
  async function finish() {
    if (!valid) return;
    const body = JSON.stringify({ bill, mode, received });
    if (request.current.body !== body)
      request.current = { body, key: crypto.randomUUID() };
    busy(true);
    try {
      const saved = await sale(request.current.key, bill, mode, received);
      view(saved);
      request.current.body = "";
      change(empty, false);
      show("Receipt");
    } catch (e) {
      warn(
        e instanceof Error && e.message.length < 42
          ? e.message
          : "Check recent bills · retry",
      );
    } finally {
      busy(false);
    }
  }
  function act(a: string) {
    if (pending || (waiting && a !== "Undo")) return;
    page(0);
    if (a === "Recent Bills") {
      service.receipts = [];
      fetch("/api/sales")
        .then((r) => r.json())
        .then((rows) => {
          service.receipts = rows;
          tell("Receipts loaded");
        })
        .catch(() => warn("Receipts unavailable"));
    }
    warn("");
    enter("");
    switch (a) {
      case "Search":
      case "Scan":
      case "Checkout":
        reset();
        scan.current?.select();
        return;
      case "Undo":
        if (history.length) {
          change(history.at(-1)!, false);
          save(history.slice(0, -1));
        }
        return;
      case "Hold":
        if (lines.length) {
          service.hold(bill);
          change(empty, false);
          tell("Bill held");
        }
        return;
      case "Loose Item":
      case "Enter Weight":
        reset("Loose Items");
        return;
      case "Pay":
        if (!valid) {
          paid.current?.select();
          return;
        }
        if (cashMode) {
          finish();
          return;
        }
        show("Confirm simulated " + mode);
        return;
      case "Add Discount":
        if (!lines.length) {
          warn("Add a product first");
          return;
        }
        enter(money(t.discount));
        break;
    }
    show(a);
  }
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (modal) return;
      const n =
        e.ctrlKey && e.key === "Enter"
          ? 8
          : codes.indexOf(Number(e.key.match(/^F(\d+)$/)?.[1]));
      if (n >= 0) {
        e.preventDefault();
        if (!e.repeat) act(keys[n]);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function submit() {
    if (modal === "Weight") {
      const q = parse(value, 3);
      if (q <= 0) return warn("Enter positive kg with up to three decimals");
      update(
        product!,
        q + (edit ? 0 : lines.find((l) => l.p.code === product!.code)?.q || 0),
      );
    }
    if (modal === "Add Discount") {
      const discount = parse(value);
      if (discount < 0 || discount >= t.gross)
        return warn("Enter ₹0 up to less than the selling total");
      change({ ...bill, discount });
    }
    if (modal === "Add by Code") {
      commitCode(value, true);
    }
  }
  const tiles = !!(group || query);
  return (
    <main className={dark ? "dark" : ""} inert={pending}>
      <Sidebar act={act} />
      <Header
        dark={dark}
        toggle={() => {
          localStorage.theme = dark ? "light" : "dark";
          setDark(!dark);
        }}
        act={act}
      />
      <div className="title">
        <h1>Checkout</h1>Scan, search or add items to the bill
        <span className="ml-auto text-sm">
          Sample products & GST · Simulated payments
        </span>
      </div>
      <article className="left">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitCode(query);
          }}
        >
          <I.ScanBarcode />
          <input
            autoFocus
            ref={scan}
            placeholder="Scan barcode or search product..."
            value={query}
            onChange={(e) => {
              page(0);
              search(e.target.value);
              warn("");
            }}
          />
          {query ? (
            <button type="button" onClick={() => reset()}>
              <I.X />
            </button>
          ) : (
            <kbd>F3</kbd>
          )}
          <button aria-label="Search">
            <I.Search />
          </button>
        </form>
        <small role="status">
          {waiting ? "Scanning…" : !modal && (error || (note && "✓ " + note))}
        </small>
        <h3>
          {offset > 0 && (
            <button onClick={() => page(offset - 24)}>Prev</button>
          )}
          {results.length === 24 && (
            <button onClick={() => page(offset + 24)}>Next</button>
          )}
          {query ? "Results" : group || "Categories"}
          <button onClick={() => (tiles ? reset() : act("View All"))}>
            {tiles ? "Back" : "View All"}
            <I.ArrowRight />
          </button>
        </h3>
        <div className={tiles ? "tiles catalog" : "tiles"}>
          {tiles
            ? results.length
              ? results.map((p) => (
                  <button key={p.code} onClick={() => add(p)}>
                    {p.name}
                    <small>
                      {p.unit} · ₹{money(p.price)}
                    </small>
                    <small>{p.code}</small>
                  </button>
                ))
              : "No matching products"
            : categories.map((c, i) => {
                const Icon = icons[i];
                return (
                  <button key={c} onClick={() => reset(c)}>
                    <Icon
                      color={
                        [
                          "currentColor",
                          "#be721c",
                          "#38678b",
                          "#df8113",
                          "#d74c47",
                          "#168ac1",
                          "#9764ce",
                          "#619b32",
                          "currentColor",
                        ][i]
                      }
                    />
                    {c}
                  </button>
                );
              })}
        </div>
        <h3>Quick Actions</h3>
        <div className="tiles actions">
          {[I.Scale, I.Weight, I.Tag, I.Percent, I.Barcode, I.User].map(
            (Icon, i) => (
              <button key={i} onClick={() => act(actions[i])}>
                <Icon />
                {actions[i]}
              </button>
            ),
          )}
        </div>
      </article>
      <article className="cart">
        <div className="tools">
          <h2>Current Bill</h2>
          <small>{lines.length} Items</small>
          {["Hold", "Undo", "Clear"].map((a, i) => {
            const Icon = [I.Bookmark, I.Undo2, I.Trash2][i];
            return (
              <button
                key={a}
                className="box"
                disabled={!(i === 1 ? history : lines).length}
                onClick={() => act(a)}
              >
                <Icon />
                {a}
                {[" (F6)", " (F5)", ""][i]}
              </button>
            );
          })}
        </div>
        <div className="row head">
          <span>#</span>
          <span>Product</span> <span>MRP (₹)</span>
          <span>Rate (₹)</span>
          <center>Qty</center>
          <span>Amount (₹)</span>
        </div>
        <div className="overflow-auto">
          {lines.map(({ p, q }, i) => {
            const Icon = icons[p.category];
            return (
              <div
                id={p.code}
                className={"row " + (p.name === note ? "highlight" : "")}
                key={p.code}
              >
                <center>{i + 1}</center>
                <label>
                  <Icon />
                  <span>
                    {p.name} <small>{p.unit}</small>
                  </span>
                </label>
                <span>{money(p.mrp)}</span>
                <span>{money(p.price)}</span>
                {p.loose ? (
                  <button className="box" onClick={() => add(p, true)}>
                    {q / 1000} kg
                  </button>
                ) : (
                  <div className="step">
                    <button onClick={() => update(p, q - 1)}>−</button>
                    {q}
                    <button onClick={() => add(p)}>+</button>
                  </div>
                )}
                <b>{money(amount({ p, q }))}</b>
                <button
                  aria-label={"Remove " + p.name}
                  onClick={() => update(p, 0)}
                >
                  <I.Trash2 />
                </button>
              </div>
            );
          })}
        </div>
      </article>

      <article className="pay">
        <Summary bill={bill} />
        <h3>Payment Mode</h3>
        <div className="flex gap-2">
          {["Cash", "UPI", "Card"].map((a, i) => {
            const Icon = [I.Banknote, I.QrCode, I.CreditCard][i];
            return (
              <button
                key={a}
                className={"box flex-1 " + (a === mode ? "active" : "")}
                onClick={() => select(a)}
              >
                <Icon />
                {a}
              </button>
            );
          })}
        </div>
        {cashMode ? (
          <>
            <label>
              Received (₹)
              <input
                ref={paid}
                className="box"
                value={cash}
                onFocus={(e) => e.target.select()}
                onChange={(e) => tender(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.ctrlKey && !e.repeat) act("Pay");
                }}
              />
              <button
                className="box"
                aria-label="Cash suggestions"
                onClick={() => act("Tender")}
              >
                <I.Banknote />
              </button>
            </label>
            <div className="green">
              {received < 0 && cash
                ? "Invalid cash"
                : received < t.total
                  ? "Still owed (₹)"
                  : "Change (₹)"}
              <b>{money(Math.abs(Math.max(0, received) - t.total))}</b>
            </div>
          </>
        ) : (
          <p>Simulated {mode} · Confirmation required</p>
        )}
        <button
          className="complete"
          disabled={!valid}
          onClick={() => act("Pay")}
        >
          <I.CircleCheck /> Complete Sale <kbd>F12</kbd>
        </button>
      </article>
      <footer>
        <I.Keyboard />
        Shortcuts:
        {keys.map((a, i) => (
          <button key={a} onClick={() => act(a)}>
            <kbd>F{codes[i]}</kbd>
            {i === 6 ? "Weight" : i === 7 ? "Discount" : a}
          </button>
        ))}
      </footer>
      {modal && (
        <dialog
          key={modal}
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onCancel={() => reset()}
        >
          <h2>
            {modal}
            <button className="ml-auto" onClick={() => reset()}>
              <I.X />
            </button>
          </h2>
          {modal === "View All" &&
            ["All Items", "Quick Sell", "Loose Items", "Recent"].map((g) => (
              <button className="box" key={g} onClick={() => reset(g)}>
                {g}
              </button>
            ))}
          {modal === "Clear" && (
            <button className="box" onClick={() => change(empty)}>
              Clear current bill
            </button>
          )}
          {modal === "Customer" &&
            ["Walk-in", "Demo member"].map((customer) => (
              <button
                key={customer}
                className="box"
                onClick={() => change({ ...bill, customer })}
              >
                {customer}
                {customer === bill.customer ? " ✓" : ""}
              </button>
            ))}
          {modal === "Held Bills" &&
            (service.held.length ? (
              <>
                <p>Resuming will hold any current items.</p>
                {service.held.map((b, i) => (
                  <button
                    className="box"
                    key={i}
                    onClick={() => change(service.resume(i, bill), false)}
                  >
                    Resume {i + 1} · {b.lines[0].p.name} · ₹
                    {money(quote(b).total)}
                  </button>
                ))}
              </>
            ) : (
              "No held bills"
            ))}
          {modal === "Recent Bills" &&
            (service.receipts.length
              ? service.receipts.map((r) => (
                  <button
                    key={r.id}
                    className="box"
                    onClick={() => {
                      view(r);
                      show("Receipt");
                    }}
                  >
                    #{r.id} · {r.date} · ₹{money(quote(r.bill).total)}
                  </button>
                ))
              : "No receipts yet")}
          {modal === "Receipt" && <Preview r={receipt!} />}
          {modal === "Counter" && "Counter 01 · Single-counter demo"}
          {modal === "Cashier" &&
            "Demo cashier · Sales saved locally. Reload resets drafts."}
          {modal === "Tender" &&
            [t.total, 10000, 20000, 50000, 100000].map(
              (v, i) =>
                v >= t.total && (
                  <button
                    className="box"
                    key={i}
                    onClick={() => {
                      tender(money(v));
                      reset();
                    }}
                  >
                    {!i ? "Exact " : ""}₹{money(v)}
                  </button>
                ),
            )}
          {modal.startsWith("Confirm") && (
            <button className="box" disabled={pending} onClick={finish}>
              Confirm demo payment ₹{money(t.total)}
            </button>
          )}
          {modal === "Weight" && (
            <>
              <p>
                {product?.name} · {edit ? "Replace" : "Add"} weight (kg)
              </p>
              {["0.25", "0.5", "1"].map((v) => (
                <button
                  className="box inline-flex"
                  key={v}
                  onClick={() => enter(v)}
                >
                  {v} kg
                </button>
              ))}
            </>
          )}
          {["Price Check", "Weight", "Add Discount", "Add by Code"].includes(
            modal,
          ) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <input
                ref={(el) => {
                  if (el && document.activeElement !== el) el.focus();
                }}
                onFocus={(e) => e.target.select()}
                placeholder={
                  modal === "Weight"
                    ? "kg"
                    : modal === "Add Discount"
                      ? "Discount ₹"
                      : "Barcode e.g. 000001"
                }
                value={value}
                onChange={(e) => {
                  enter(e.target.value);
                  warn("");
                }}
              />
              {modal !== "Price Check" && <button>Apply</button>}
            </form>
          )}
          {error}
          {modal === "Price Check" &&
            found.map((p) => (
              <p key={p.code}>
                {p.code} · {p.name} ({p.unit}) · ₹{money(p.price)}
              </p>
            ))}
        </dialog>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

import "./polish.css";
