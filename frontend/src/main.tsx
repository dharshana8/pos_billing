import { useLayoutEffect } from "react";
import {
  lookup,
  sale,
  updateStock,
  fetchSales,
  fetchPurchases,
  createPurchase,
  type PurchaseEntry,
} from "./api";
import { flushSync } from "react-dom";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import * as I from "lucide-react";
import {
  categories,
  service,
  quote,
  productGst,
  parse,
  amount,
  money,
  empty,
  type Bill,
  type Product,
  type Receipt,
} from "./service";
import {
  BarcodeSvg,
  generateEan13,
  isValidEan13,
  type BarcodeFormat,
} from "./barcode";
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
            const Icon = nav[i++];
            return (
              <button
                key={label}
                title={label}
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
  const q = quote(r.bill);
  return (
    <>
      <b>
        DEMO #{r.id} · Counter 01 · {r.date}
      </b>
      <p>
        {r.bill.customer} · Sample GST · Simulated {r.mode}
      </p>
      {r.bill.lines.map((l) => {
        const lt = q.lineTaxes[l.p.code];
        return (
          <p key={l.p.code}>
            {l.p.name} ({l.p.unit}) × {l.q / (l.p.loose ? 1000 : 1)} @ ₹
            {money(l.p.price)} = ₹{money(amount(l))} · GST {l.p.tax}% (₹
            {money(lt?.gst ?? 0)})
          </p>
        );
      })}
      <Summary bill={r.bill} />
      {Object.entries(q.taxes).map(([rate, t]) => (
        <p key={rate}>
          Included GST at {rate}% · ₹{money(t)}
        </p>
      ))}
      <p>
        Received ₹{money(r.paid)} · Change ₹{money(r.paid - q.total)}
      </p>
      <div className="barcode-wrap">
        <BarcodeSvg
          code={`POS-${String(r.id).padStart(6, "0")}`}
          format="CODE128"
          height={36}
        />
      </div>
      <button className="box" onClick={() => window.print()}>
        Print preview
      </button>
    </>
  );
}
function App() {
  const [dark, setDark] = useState(localStorage.theme === "dark");
  const [bill, setBill] = useState<Bill>(empty),
    [history, save] = useState<Bill[]>([]);
  const [query, search] = useState(""),
    [group, filter] = useState(""),
    [recent, remember] = useState<Product[]>([]);
  const [modal, show] = useState(""),
    [value, enter] = useState(""),
    [product, pick] = useState<Product>(),
    [edit, setEdit] = useState(false);
  const [barcodeCode, setBarcodeCode] = useState("000001"),
    [barcodeFormat, setBarcodeFormat] = useState<BarcodeFormat>("auto"),
    [barcodeProduct, setBarcodeProduct] = useState<Product | undefined>(
      service.sample.lines[0].p,
    ),
    [copied, setCopied] = useState(false);
  const barcodeSvgRef = useRef<SVGSVGElement>(null);
  const [salesList, setSalesList] = useState<Receipt[]>([]);
  const [purchaseList, setPurchaseList] = useState<PurchaseEntry[]>([]);
  const [purchaseCode, setPurchaseCode] = useState("000001");
  const [purchaseQty, setPurchaseQty] = useState("10");
  const [purchaseSupplier, setPurchaseSupplier] = useState("Pondy Wholesale");
  const [storeName, setStoreName] = useState(
    () => localStorage.storeName || "Pondy Bazaar",
  );
  const [storeGstin, setStoreGstin] = useState(
    () => localStorage.storeGstin || "34AABCP1234F1Z5",
  );
  const [mode, select] = useState("Cash"),
    [cash, tender] = useState(""),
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

  const [found, setFound] = useState<(Product & { stock?: number })[]>([]),
    [offset, page] = useState(0);
  const term =
    modal === "Price Check" || modal === "Products" || modal === "Inventory"
      ? value
      : query;
  const results =
    !term && ["Recent", "Quick Sell"].includes(group)
      ? service.search("", group, recent)
      : found;
  useEffect(() => {
    let active = true;
    setFound([]);
    if (
      !term &&
      !group &&
      modal !== "Price Check" &&
      modal !== "Products" &&
      modal !== "Inventory"
    )
      return;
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
  // A complete EAN scan can be submitted even when the mobile app omits Enter.
  useEffect(() => {
    if (modal || pending || !/^[0-9]{13}$/.test(query)) return;
    const sum = [...query.slice(0, 12)].reduce(
      (n, digit, i) => n + Number(digit) * (i % 2 ? 3 : 1),
      0,
    );
    if ((10 - (sum % 10)) % 10 !== Number(query[12])) return;
    const timer = window.setTimeout(() => {
      if (scan.current?.value === query) commitCode(query);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, modal, pending]);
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
  function payment(method: string) {
    select(method);
    if (method === "Cash") requestAnimationFrame(() => paid.current?.select());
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
    if (
      ["Recent Bills", "Sales", "Reports", "Customers", "Loyalty"].includes(a)
    ) {
      service.receipts = [];
      fetchSales()
        .then((rows) => {
          service.receipts = rows;
          setSalesList(rows);
          if (a === "Recent Bills") tell("Receipts loaded");
        })
        .catch(() => warn("Receipts unavailable"));
    }
    if (a === "Purchases") {
      fetchPurchases()
        .then(setPurchaseList)
        .catch(() => warn("Purchases unavailable"));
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
      case "Products":
        setCopied(false);
        break;
      case "Inventory":
        break;
    }
    show(a);
  }
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (modal || pending) return;
      const target = e.target as HTMLElement;
      if (
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        ["c", "u", "d"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        if (!e.repeat)
          payment(
            ({ c: "Cash", u: "UPI", d: "Card" } as Record<string, string>)[
              e.key.toLowerCase()
            ],
          );
        return;
      }
      const editing = target.closest(
        'input,textarea,select,[contenteditable="true"]',
      );
      if (
        !editing &&
        /^[0-9]$/.test(e.key) &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey
      ) {
        e.preventDefault();
        flushSync(() => search((previous) => previous + e.key));
        scan.current?.focus();
        return;
      }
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
  function openBarcode(p?: Product) {
    if (p) {
      setBarcodeProduct(p);
      setBarcodeCode(p.code);
    }
    setCopied(false);
    enter("");
    warn("");
    show("Products");
  }
  function downloadBarcode(kind: "svg" | "png") {
    const svg = barcodeSvgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const filename = `barcode-${barcodeCode.trim() || "label"}.${kind}`;
    if (kind === "svg") {
      const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const img = new Image();
    const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = (svg.viewBox.baseVal.width || 240) * 2;
      canvas.height = (svg.viewBox.baseVal.height || 80) * 2;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = filename;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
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
                    <small>
                      {p.code} · GST {p.tax}%
                    </small>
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
            const lt = t.lineTaxes[p.code];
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
                    {p.name}{" "}
                    <small>
                      {p.unit} · GST {p.tax}%
                      {lt ? ` · ₹${money(lt.gst)}` : ""}
                    </small>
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
        <h3 title="Alt+C Cash · Alt+U UPI · Alt+D Card · Ctrl+Enter Pay">
          Payment Mode
        </h3>
        <div className="flex gap-2">
          {["Cash", "UPI", "Card"].map((a, i) => {
            const Icon = [I.Banknote, I.QrCode, I.CreditCard][i];
            return (
              <button
                key={a}
                className={"box flex-1 " + (a === mode ? "active" : "")}
                title={
                  ["Alt+C · Cash received", "Alt+U · UPI", "Alt+D · Card"][i]
                }
                onClick={() => payment(a)}
              >
                <Icon />
                {a}
              </button>
            );
          })}
        </div>
        <small className="payment-keys">
          Alt+C Cash · Alt+U UPI · Alt+D Card · Ctrl+Enter Pay
        </small>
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
            {modal === "Products" ? "Products & Barcode" : modal}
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
            found.map((p) => {
              const g = productGst(p);
              return (
                <div key={p.code} className="price-check-item">
                  <p>
                    <b>
                      {p.code} · {p.name} ({p.unit}) · ₹{money(p.price)}
                    </b>
                    <br />
                    <small>
                      Taxable ₹{money(g.taxable)} + GST {p.tax}% ₹{money(g.gst)}{" "}
                      (CGST ₹{money(g.cgst)} + SGST ₹{money(g.sgst)})
                    </small>
                  </p>
                  <button className="box" onClick={() => openBarcode(p)}>
                    <I.Barcode /> Barcode
                  </button>
                </div>
              );
            })}
          {modal === "Inventory" && (
            <div className="inventory-modal">
              <form onSubmit={(e) => e.preventDefault()}>
                <input
                  placeholder="Search inventory by name or barcode..."
                  value={value}
                  onChange={(e) => {
                    enter(e.target.value);
                    warn("");
                  }}
                />
                {value && (
                  <button type="button" onClick={() => enter("")}>
                    <I.X />
                  </button>
                )}
              </form>
              <div className="inventory-list">
                {found.length ? (
                  found.map((p) => {
                    const st = p.stock ?? 0;
                    const step = p.loose ? 5000 : 10;
                    return (
                      <div key={p.code} className="inventory-row">
                        <div>
                          <b>
                            {p.name} <small>({p.unit})</small>
                          </b>
                          <small>
                            {p.code} · ₹{money(p.price)} · GST {p.tax}%
                          </small>
                        </div>
                        <span
                          className={
                            st <= 0
                              ? "stock-bad"
                              : st <= (p.loose ? 5000 : 10)
                                ? "stock-low"
                                : "good"
                          }
                        >
                          {p.loose ? `${st / 1000} kg` : `${st} pcs`}
                        </span>
                        <div className="inventory-actions">
                          <button
                            type="button"
                            className="box"
                            title="Add stock"
                            onClick={async () => {
                              try {
                                const updated = await updateStock(
                                  p.code,
                                  st + step,
                                );
                                setFound((prev) =>
                                  prev.map((x) =>
                                    x.code === p.code ? updated : x,
                                  ),
                                );
                                tell(`Stock updated: ${p.name}`);
                              } catch {
                                warn("Failed to update stock");
                              }
                            }}
                          >
                            +{p.loose ? "5 kg" : "10"}
                          </button>
                          <button
                            type="button"
                            className="box"
                            onClick={() => openBarcode(p)}
                          >
                            <I.Barcode />
                          </button>
                          <button
                            type="button"
                            className="box"
                            onClick={() => add(p)}
                          >
                            <I.Plus />
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p>No matching products</p>
                )}
              </div>
            </div>
          )}
          {modal === "Purchases" && (
            <div className="module-modal">
              <form
                className="purchase-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const qty = Number(purchaseQty);
                  if (!Number.isInteger(qty) || qty <= 0)
                    return warn("Enter positive integer quantity");
                  try {
                    const { entry } = await createPurchase(
                      purchaseCode.trim(),
                      qty,
                      purchaseSupplier,
                    );
                    setPurchaseList((prev) => [entry, ...prev]);
                    tell(`Purchased +${qty} of ${entry.name}`);
                    warn("");
                  } catch (err) {
                    warn(
                      err instanceof Error ? err.message : "Purchase failed",
                    );
                  }
                }}
              >
                <input
                  placeholder="Product code (e.g. 000001)"
                  value={purchaseCode}
                  onChange={(e) => setPurchaseCode(e.target.value)}
                />
                <input
                  placeholder="Qty / grams"
                  value={purchaseQty}
                  onChange={(e) => setPurchaseQty(e.target.value)}
                />
                <input
                  placeholder="Supplier"
                  value={purchaseSupplier}
                  onChange={(e) => setPurchaseSupplier(e.target.value)}
                />
                <button>Record</button>
              </form>
              <div className="inventory-list">
                {purchaseList.length ? (
                  purchaseList.map((pr) => (
                    <div key={pr.id} className="inventory-row">
                      <div>
                        <b>
                          #{pr.id} · {pr.name} ({pr.code})
                        </b>
                        <small>
                          {pr.supplier} · {pr.date}
                        </small>
                      </div>
                      <span className="good">+{pr.qty}</span>
                    </div>
                  ))
                ) : (
                  <p>No purchases recorded in this session yet.</p>
                )}
              </div>
            </div>
          )}
          {modal === "Sales" && (
            <div className="module-modal">
              {(() => {
                const totalRev = salesList.reduce(
                  (s, r) => s + quote(r.bill).total,
                  0,
                );
                const byMode = salesList.reduce(
                  (acc, r) => {
                    acc[r.mode] = (acc[r.mode] || 0) + quote(r.bill).total;
                    return acc;
                  },
                  {} as Record<string, number>,
                );
                return (
                  <>
                    <div className="module-stats">
                      <div className="stat-card">
                        <small>Bills</small>
                        <b>{salesList.length}</b>
                      </div>
                      <div className="stat-card">
                        <small>Revenue</small>
                        <b>₹{money(totalRev)}</b>
                      </div>
                      {["Cash", "UPI", "Card"].map((m) => (
                        <div key={m} className="stat-card">
                          <small>{m}</small>
                          <b>₹{money(byMode[m] || 0)}</b>
                        </div>
                      ))}
                    </div>
                    <div className="inventory-list">
                      {salesList.length ? (
                        salesList.map((r) => (
                          <button
                            key={r.id}
                            className="inventory-row text-left"
                            onClick={() => {
                              view(r);
                              show("Receipt");
                            }}
                          >
                            <div>
                              <b>
                                Bill #{r.id} · {r.bill.customer}
                              </b>
                              <small>
                                {r.date} · {r.mode} · {r.bill.lines.length} items
                              </small>
                            </div>
                            <span className="good">
                              ₹{money(quote(r.bill).total)}
                            </span>
                          </button>
                        ))
                      ) : (
                        <p>No sales recorded yet.</p>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
          {modal === "Reports" && (
            <div className="module-modal">
              {(() => {
                const quotes = salesList.map((r) => quote(r.bill));
                const totalRev = quotes.reduce((s, q) => s + q.total, 0);
                const totalTaxable = quotes.reduce((s, q) => s + q.taxable, 0);
                const totalGst = quotes.reduce((s, q) => s + q.gst, 0);
                const slabs: Record<number, number> = {};
                for (const q of quotes) {
                  for (const [rate, amt] of Object.entries(q.taxes)) {
                    slabs[Number(rate)] = (slabs[Number(rate)] || 0) + amt;
                  }
                }
                return (
                  <>
                    <div className="module-stats">
                      <div className="stat-card">
                        <small>Gross Sales</small>
                        <b>₹{money(totalRev)}</b>
                      </div>
                      <div className="stat-card">
                        <small>Taxable</small>
                        <b>₹{money(totalTaxable)}</b>
                      </div>
                      <div className="stat-card">
                        <small>CGST + SGST</small>
                        <b>₹{money(totalGst)}</b>
                      </div>
                    </div>
                    <div className="inventory-list">
                      {Object.entries(slabs).length ? (
                        Object.entries(slabs).map(([rate, amt]) => (
                          <div key={rate} className="inventory-row">
                            <div>
                              <b>GST Slab {rate}%</b>
                              <small>
                                CGST ₹{money(Math.floor(amt / 2))} · SGST ₹
                                {money(amt - Math.floor(amt / 2))}
                              </small>
                            </div>
                            <span className="good">₹{money(amt)}</span>
                          </div>
                        ))
                      ) : (
                        <p>No GST data yet.</p>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
          {modal === "Customers" && (
            <div className="module-modal">
              <div className="inventory-list">
                {["Walk-in", "Demo member"].map((name) => {
                  const custSales = salesList.filter(
                    (r) => r.bill.customer === name,
                  );
                  const spend = custSales.reduce(
                    (s, r) => s + quote(r.bill).total,
                    0,
                  );
                  return (
                    <div key={name} className="inventory-row">
                      <div>
                        <b>
                          {name} {bill.customer === name ? "· Active" : ""}
                        </b>
                        <small>
                          {custSales.length} bills · Total spend ₹{money(spend)}
                        </small>
                      </div>
                      <button
                        type="button"
                        className={
                          "box " + (bill.customer === name ? "active" : "")
                        }
                        onClick={() => change({ ...bill, customer: name })}
                      >
                        {bill.customer === name ? "Selected" : "Select"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {modal === "Loyalty" && (
            <div className="module-modal">
              {(() => {
                const memberSpend = salesList
                  .filter((r) => r.bill.customer === "Demo member")
                  .reduce((s, r) => s + quote(r.bill).total, 0);
                const points = Math.floor(memberSpend / 10000);
                const tier =
                  points >= 50 ? "Gold" : points >= 10 ? "Silver" : "Bronze";
                const redeemValue = Math.min(points * 100, Math.max(0, t.gross - 100));
                return (
                  <>
                    <div className="module-stats">
                      <div className="stat-card">
                        <small>Demo Member Tier</small>
                        <b>{tier}</b>
                      </div>
                      <div className="stat-card">
                        <small>Points (1 / ₹100)</small>
                        <b>{points} pts</b>
                      </div>
                      <div className="stat-card">
                        <small>Member Spend</small>
                        <b>₹{money(memberSpend)}</b>
                      </div>
                    </div>
                    <p>
                      Demo member earns 1 loyalty point per ₹100 spent (1 pt = ₹1
                      discount).
                    </p>
                    <button
                      type="button"
                      className="box active"
                      disabled={!lines.length || redeemValue <= 0}
                      onClick={() => {
                        change({
                          ...bill,
                          customer: "Demo member",
                          discount: redeemValue,
                        });
                        tell(`Applied ₹${money(redeemValue)} loyalty discount`);
                      }}
                    >
                      Apply Loyalty Discount (₹{money(redeemValue)})
                    </button>
                  </>
                );
              })()}
            </div>
          )}
          {modal === "Settings" && (
            <div className="module-modal">
              <label className="setting-field">
                Store Name
                <input
                  className="box"
                  value={storeName}
                  onChange={(e) => {
                    setStoreName(e.target.value);
                    localStorage.storeName = e.target.value;
                  }}
                />
              </label>
              <label className="setting-field">
                Store GSTIN
                <input
                  className="box"
                  value={storeGstin}
                  onChange={(e) => {
                    setStoreGstin(e.target.value);
                    localStorage.storeGstin = e.target.value;
                  }}
                />
              </label>
              <div className="barcode-formats">
                <button
                  type="button"
                  className="box"
                  onClick={() => {
                    localStorage.theme = dark ? "light" : "dark";
                    setDark(!dark);
                  }}
                >
                  Theme: {dark ? "Dark" : "Light"}
                </button>
                <button
                  type="button"
                  className="box"
                  onClick={() => {
                    setStoreName("Pondy Bazaar");
                    setStoreGstin("34AABCP1234F1Z5");
                    localStorage.storeName = "Pondy Bazaar";
                    localStorage.storeGstin = "34AABCP1234F1Z5";
                  }}
                >
                  Reset Defaults
                </button>
              </div>
            </div>
          )}
          {modal === "Products" && (
            <div className="barcode-modal">
              <form onSubmit={(e) => e.preventDefault()}>
                <input
                  placeholder="Search product by name or code..."
                  value={value}
                  onChange={(e) => {
                    enter(e.target.value);
                    warn("");
                  }}
                />
                {value && (
                  <button type="button" onClick={() => enter("")}>
                    <I.X />
                  </button>
                )}
              </form>
              {found.length > 0 && (
                <div className="barcode-picks">
                  {found.slice(0, 8).map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      className={
                        "box " +
                        (barcodeProduct?.code === p.code ? "active" : "")
                      }
                      onClick={() => {
                        setBarcodeProduct(p);
                        setBarcodeCode(p.code);
                        setCopied(false);
                      }}
                    >
                      {p.name} ({p.code})
                    </button>
                  ))}
                </div>
              )}
              {barcodeProduct && (
                <div className="barcode-gst-info">
                  {(() => {
                    const g = productGst(barcodeProduct);
                    return (
                      <>
                        <strong>
                          {barcodeProduct.name} ({barcodeProduct.unit})
                        </strong>
                        <span>
                          Price ₹{money(barcodeProduct.price)} · MRP ₹
                          {money(barcodeProduct.mrp)} · Taxable ₹
                          {money(g.taxable)} + GST {g.rate}% ₹{money(g.gst)}
                        </span>
                      </>
                    );
                  })()}
                </div>
              )}
              <div className="barcode-controls">
                <input
                  className="box"
                  value={barcodeCode}
                  placeholder="Barcode value"
                  onChange={(e) => {
                    setBarcodeCode(e.target.value);
                    setCopied(false);
                  }}
                />
                <button
                  type="button"
                  className="box"
                  onClick={() => {
                    setBarcodeCode(generateEan13(barcodeProduct?.code));
                    setBarcodeFormat("EAN13");
                    setCopied(false);
                  }}
                >
                  <I.Sparkles /> Generate EAN-13
                </button>
              </div>
              <div className="barcode-formats">
                {(["auto", "CODE128", "EAN13"] as BarcodeFormat[]).map(
                  (fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      className={
                        "box " + (barcodeFormat === fmt ? "active" : "")
                      }
                      disabled={
                        fmt === "EAN13" &&
                        !/^[0-9]{12}$/.test(barcodeCode.trim()) &&
                        !isValidEan13(barcodeCode.trim())
                      }
                      onClick={() => setBarcodeFormat(fmt)}
                    >
                      {fmt === "auto" ? "Auto" : fmt}
                    </button>
                  ),
                )}
              </div>
              <div className="barcode-label">
                <div className="barcode-label-head">
                  <strong>Pondy Bazaar</strong>
                  {barcodeProduct && (
                    <span>
                      ₹{money(barcodeProduct.price)}
                      {barcodeProduct.mrp > barcodeProduct.price && (
                        <small> MRP ₹{money(barcodeProduct.mrp)}</small>
                      )}
                    </span>
                  )}
                </div>
                {barcodeProduct && (
                  <div className="barcode-label-sub">
                    <span>
                      {barcodeProduct.name} ({barcodeProduct.unit})
                    </span>
                    <span>Incl. GST {barcodeProduct.tax}%</span>
                  </div>
                )}
                <BarcodeSvg
                  ref={barcodeSvgRef}
                  code={barcodeCode}
                  format={barcodeFormat}
                  height={56}
                />
              </div>
              <div className="barcode-actions">
                <button
                  type="button"
                  className="box"
                  onClick={() => downloadBarcode("svg")}
                >
                  <I.Download /> SVG
                </button>
                <button
                  type="button"
                  className="box"
                  onClick={() => downloadBarcode("png")}
                >
                  <I.Image /> PNG
                </button>
                <button
                  type="button"
                  className="box"
                  onClick={() => window.print()}
                >
                  <I.Printer /> Print
                </button>
                <button
                  type="button"
                  className="box"
                  onClick={() => {
                    navigator.clipboard?.writeText(barcodeCode.trim());
                    setCopied(true);
                  }}
                >
                  <I.Copy /> {copied ? "Copied" : "Copy"}
                </button>
                {barcodeProduct && (
                  <button
                    type="button"
                    className="box active"
                    onClick={() => add(barcodeProduct)}
                  >
                    <I.Plus /> Add to Bill
                  </button>
                )}
              </div>
            </div>
          )}
        </dialog>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

import "./polish.css";
