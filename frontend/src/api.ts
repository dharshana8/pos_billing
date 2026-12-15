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
