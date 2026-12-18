export const categories = [
  "All Items",
  "Groceries",
  "Dairy",
  "Snacks",
  "Beverages",
  "Home Care",
  "Personal Care",
  "Fruits & Veg",
  "More",
];
function sku(
  name: string,
  unit: string,
  category: number,
  mrp: number,
  price: number,
  tax: number,
  alias = "",
) {
  return {
    name,
    unit,
    category,
    mrp: mrp * 100,
    price: price * 100,
    tax,
    alias,
    loose: unit === "kg",
  };
}
export const products = [
  sku("Aashirvaad Atta", "5 kg", 1, 280, 260, 5, "flour"),
  sku("Aavin Milk", "500 ml", 2, 26, 24, 0, "paal"),
  sku("Britannia Good Day", "75 g", 3, 28, 28, 18, "biscuit"),
  sku("Tata Salt", "1 kg", 1, 27, 27, 0),
  sku("Sunlight Detergent", "1 kg", 5, 120, 120, 18),
  sku("Apple Wheat Chappati", "1 pack", 1, 65, 60, 5),
  sku("Orange Juice", "1 L", 4, 105, 99, 12),
  sku("Neem Soap", "100 g", 6, 45, 40, 18),
  sku("Apple", "kg", 7, 180, 160, 0),
  sku("Tomato", "kg", 7, 40, 35, 0),
  sku("Ponni Rice", "kg", 1, 65, 60, 5, "arisi"),
  sku("Notebook", "80 pages", 8, 35, 30, 12),
  sku("Aavin Milk", "1 L", 2, 52, 48, 0),
].map((p, i) => ({ ...p, code: String(i + 1).padStart(6, "0") }));
export type Product = (typeof products)[number];
export type Line = { p: Product; q: number }; // grams or pieces
export type Bill = { lines: Line[]; discount: number; customer: string };
export const empty: Bill = { lines: [], discount: 0, customer: "Walk-in" };
export const money = (n: number) => (n / 100).toFixed(2);
export function parse(s: string, digits = 2) {
  if (!new RegExp("^[0-9]{1,7}([.][0-9]{1," + digits + "})?$").test(s))
    return -1;
  const [a, b = ""] = s.split(".");
  return Number(a + b.padEnd(digits, "0"));
}
export function amount({ p, q }: Line, price = p.price) {
  return Math.round((q * price) / (p.loose ? 1000 : 1));
}
export function productGst(p: Product, q = p.loose ? 1000 : 1, net?: number) {
  const gross = net ?? amount({ p, q });
  const taxable = Math.round((gross * 100) / (100 + p.tax));
  const gst = gross - taxable;
  const cgst = Math.floor(gst / 2);
  return {
    rate: p.tax,
    gross,
    taxable,
    gst,
    cgst,
    sgst: gst - cgst,
  };
}
export type LineTax = {
  rate: number;
  net: number;
  taxable: number;
  gst: number;
  cgst: number;
  sgst: number;
};
export function quote(b: Bill) {
  const gross = b.lines.reduce((s, l) => s + amount(l), 0);
  const mrp = b.lines.reduce((s, l) => s + amount(l, l.p.mrp), 0);
  const discount = Math.min(b.discount, gross);
  let cumulative = 0,
    allocated = 0,
    taxable = 0;
  const taxes: Record<number, number> = {};
  const lineTaxes: Record<string, LineTax> = {};
  // Round cumulative proportional discounts to keep every paise accounted for.
  for (const l of b.lines) {
    const value = amount(l);
    cumulative += value;
    const next = Number(
      (BigInt(discount) * BigInt(cumulative) + BigInt(Math.floor(gross / 2))) /
        BigInt(gross),
    );
    const net = value - next + allocated;
    allocated = next;
    const calc = productGst(l.p, l.q, net);
    taxable += calc.taxable;
    taxes[l.p.tax] = (taxes[l.p.tax] || 0) + calc.gst;
    lineTaxes[l.p.code] = {
      rate: calc.rate,
      net,
      taxable: calc.taxable,
      gst: calc.gst,
      cgst: calc.cgst,
      sgst: calc.sgst,
    };
  }
  const total = gross - discount,
    gst = total - taxable,
    cgst = Math.floor(gst / 2);
  return {
    gross,
    mrp,
    savings: mrp - gross,
    discount,
    total,
    taxable,
    gst,
    cgst,
    sgst: gst - cgst,
    taxes,
    lineTaxes,
  };
}
export type Receipt = {
  bill: Bill;
  mode: string;
  paid: number;
  id: number;
  date: string;
};
const receipts: Receipt[] = [],
  held: Bill[] = [];
export const service = {
  sample: {
    ...empty,
    lines: products.slice(0, 5).map((p, i) => ({ p, q: i === 1 ? 2 : 1 })),
  },
  search(query: string, group: string, recent: Product[]) {
    const key = query.toLowerCase().trim();
    const exact = products.find((p) => p.code === key);
    if (exact) return [exact];
    if (key)
      return products.filter((p) =>
        [p.name, p.alias, p.code, categories[p.category]].some((v) =>
          v.toLowerCase().includes(key),
        ),
      );
    if (group === "Recent") return recent;
    if (group === "Quick Sell") return products.slice(0, 6);
    if (group === "Loose Items") return products.filter((p) => p.loose);
    return products.filter(
      (p) => group === categories[0] || categories[p.category] === group,
    );
  },
  held,
  receipts,
  hold(b: Bill) {
    held.push(b);
  },
  resume(index: number, current: Bill) {
    const [b] = held.splice(index, 1);
    if (current.lines.length) held.push(current);
    return b;
  },
  complete(bill: Bill, mode: string, paid: number) {
    if (!bill.lines.length || paid < quote(bill).total)
      throw Error("Invalid payment");
    const r = {
      bill,
      mode,
      paid,
      id: receipts.length + 1,
      date: new Date().toLocaleString(),
    };
    receipts.unshift(r);
    return r;
  },
};
