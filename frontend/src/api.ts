import type { Product, Bill, Receipt } from "./service";
export async function lookup(
  q: string,
  group = "",
  offset = 0,
): Promise<Product[]> {
  const r = await fetch(
    "/api/products?" +
      new URLSearchParams({ q, group, offset: String(offset) }),
    { signal: AbortSignal.timeout(5000) },
  );
  if (!r.ok) throw Error();
  return r.json();
}
export async function updateStock(
  code: string,
  stock: number,
): Promise<Product & { stock: number }> {
  const response = await fetch("/api/inventory", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-POS": "demo" },
    body: JSON.stringify({ code, stock }),
    signal: AbortSignal.timeout(5000),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Failed to update stock");
  return data;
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
  const r = await fetch("/api/sales", { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw Error("Failed to load sales");
  return r.json();
}
export async function fetchPurchases(): Promise<PurchaseEntry[]> {
  const r = await fetch("/api/purchases", { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw Error("Failed to load purchases");
  return r.json();
}
export async function createPurchase(
  code: string,
  qty: number,
  supplier: string,
): Promise<{ entry: PurchaseEntry; product: Product & { stock: number } }> {
  const response = await fetch("/api/purchases", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-POS": "demo" },
    body: JSON.stringify({ code, qty, supplier }),
    signal: AbortSignal.timeout(5000),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Failed to record purchase");
  return data;
}
export async function sale(
  key: string,
  bill: Bill,
  mode: string,
  paid: number,
): Promise<Receipt> {
  const response = await fetch("/api/sales", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-POS": "demo" },
    body: JSON.stringify({ key, bill, mode, paid }),
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Retry payment");
  return data;
}
