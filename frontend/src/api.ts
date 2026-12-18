import {
  products as seedProducts,
  service,
  type Product,
  type Bill,
  type Receipt,
} from "./service";

type StockProduct = Product & { stock?: number };

const LS_STOCK = "pondy_stock_v1";
const LS_SALES = "pondy_sales_v1";
const LS_PURCHASES = "pondy_purchases_v1";

function loadStockMap(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(LS_STOCK) || "{}");
  } catch {
    return {};
  }
}
function localCatalog(): (Product & { stock: number })[] {
  const map = loadStockMap();
  return seedProducts.map((p) => ({
    ...p,
    stock: map[p.code] ?? (p.loose ? 100000 : 100),
  }));
}
function loadLocalSales(): Receipt[] {
  try {
    return JSON.parse(localStorage.getItem(LS_SALES) || "[]");
  } catch {
    return [];
  }
}
function loadLocalPurchases(): PurchaseEntry[] {
  try {
    return JSON.parse(localStorage.getItem(LS_PURCHASES) || "[]");
  } catch {
    return [];
  }
}
function isJsonResponse(r: Response) {
  return r.headers.get("content-type")?.includes("application/json");
}

export async function lookup(
  q: string,
  group = "",
  offset = 0,
): Promise<StockProduct[]> {
  try {
    const r = await fetch(
      "/api/products?" +
        new URLSearchParams({ q, group, offset: String(offset) }),
      { signal: AbortSignal.timeout(5000) },
    );
    if (r.ok && isJsonResponse(r)) return r.json();
  } catch {
    // Fall back to static catalog when no backend is running (e.g. Netlify).
  }
  const stockMap = loadStockMap();
  const rows = service.search(q, group || "All Items", []).map((p) => ({
    ...p,
    stock: stockMap[p.code] ?? (p.loose ? 100000 : 100),
  }));
  return rows.slice(offset, offset + 24);
}
export async function updateStock(
  code: string,
  stock: number,
): Promise<Product & { stock: number }> {
  try {
    const response = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-POS": "demo" },
      body: JSON.stringify({ code, stock }),
      signal: AbortSignal.timeout(5000),
    });
    if (isJsonResponse(response)) {
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Failed to update stock");
      return data;
    }
  } catch (err) {
    if (err instanceof Error && err.message === "Failed to update stock")
      throw err;
  }
  const item = localCatalog().find((p) => p.code === code);
  if (!item) throw Error("Product not found");
  const map = loadStockMap();
  map[code] = stock;
  localStorage.setItem(LS_STOCK, JSON.stringify(map));
  return { ...item, stock };
}
export type PurchaseEntry = {
  id: number;
  code: string;
  name: string;
  qty: number;
  supplier: string;
  date: string;
};
export async function fetchSales(): Promise<Receipt[]> {
  try {
    const r = await fetch("/api/sales", { signal: AbortSignal.timeout(5000) });
    if (r.ok && isJsonResponse(r)) return r.json();
  } catch {
    // Static fallback
  }
  return loadLocalSales();
}
export async function fetchPurchases(): Promise<PurchaseEntry[]> {
  try {
    const r = await fetch("/api/purchases", { signal: AbortSignal.timeout(5000) });
    if (r.ok && isJsonResponse(r)) return r.json();
  } catch {
    // Static fallback
  }
  return loadLocalPurchases();
}
export async function createPurchase(
  code: string,
  qty: number,
  supplier: string,
): Promise<{ entry: PurchaseEntry; product: Product & { stock: number } }> {
  try {
    const response = await fetch("/api/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-POS": "demo" },
      body: JSON.stringify({ code, qty, supplier }),
      signal: AbortSignal.timeout(5000),
    });
    if (isJsonResponse(response)) {
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Failed to record purchase");
      return data;
    }
  } catch (err) {
    if (err instanceof Error && err.message !== "Failed to fetch") throw err;
  }
  const item = localCatalog().find((p) => p.code === code);
  if (!item) throw Error("Product not found");
  const updated = await updateStock(code, item.stock + qty);
  const list = loadLocalPurchases();
  const entry: PurchaseEntry = {
    id: list.length + 1,
    code: item.code,
    name: item.name,
    qty,
    supplier: supplier.trim() || "Local Supplier",
    date: new Date().toLocaleString("en-IN"),
  };
  list.unshift(entry);
  localStorage.setItem(LS_PURCHASES, JSON.stringify(list));
  return { entry, product: updated };
}
export async function sale(
  key: string,
  bill: Bill,
  mode: string,
  paid: number,
): Promise<Receipt> {
  try {
    const response = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-POS": "demo" },
      body: JSON.stringify({ key, bill, mode, paid }),
      signal: AbortSignal.timeout(10000),
    });
    if (isJsonResponse(response)) {
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Retry payment");
      return data;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes("fetch")) throw err;
  }
  const receipt = service.complete(bill, mode, paid);
  const map = loadStockMap();
  for (const { p, q } of bill.lines) {
    const cur = map[p.code] ?? (p.loose ? 100000 : 100);
    map[p.code] = Math.max(0, cur - q);
  }
  localStorage.setItem(LS_STOCK, JSON.stringify(map));
  const list = loadLocalSales();
  const saved = { ...receipt, id: list.length + 1 };
  list.unshift(saved);
  localStorage.setItem(LS_SALES, JSON.stringify(list));
  return saved;
}
