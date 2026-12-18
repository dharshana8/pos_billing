import "dotenv/config";
import express from "express";
import { PrismaClient } from "@prisma/client";
import { quote, categories } from "../frontend/src/service";
const db = new PrismaClient();
const app = express();
app.use(express.json({ limit: "64kb" }));
app.use((req, res, next) => {
  if (
    !["127.0.0.1", "localhost"].includes(req.hostname) ||
    (req.method === "POST" &&
      (!req.is("application/json") || req.headers["x-pos"] !== "demo"))
  )
    return res.sendStatus(403);
  next();
});
app.get("/api/products", async (req, res) => {
  const q = String(req.query.q || "")
    .trim()
    .slice(0, 80);
  const category = categories.indexOf(String(req.query.group));
  const where = q
    ? /^\d+$/.test(q)
      ? { code: q }
      : {
          OR: ["name", "alias"].map((k) => ({
            [k]: { contains: q, mode: "insensitive" },
          })),
        }
    : category > 0
      ? { category }
      : req.query.group === "Loose Items"
        ? { loose: true }
        : {};
  res.json(
    await db.product.findMany({
      where,
      orderBy: { code: "asc" },
      take: 24,
      skip: Math.min(14000, Math.max(0, Number(req.query.offset) | 0)),
    }),
  );
});
function receipt(s) {
  return { ...s.snapshot, id: s.id, date: s.created.toLocaleString("en-IN") };
}
app.get("/api/sales", async (_, res) =>
  res.json(
    (await db.sale.findMany({ orderBy: { id: "desc" }, take: 30 })).map(
      receipt,
    ),
  ),
);
class Invalid extends Error {}
function check(ok, msg = "Invalid bill") {
  if (!ok) throw new Invalid(msg);
}
app.post("/api/sales", async (req, res) => {
  const { key, bill, mode, paid } = req.body || {};
  check(
    typeof key === "string" &&
      /^[a-f0-9-]{36}$/.test(key) &&
      ["Cash", "UPI", "Card"].includes(mode),
  );
  check(
    Array.isArray(bill?.lines) &&
      bill.lines.length > 0 &&
      bill.lines.length <= 100 &&
      ["Walk-in", "Demo member"].includes(bill.customer),
  );
  const fingerprint = JSON.stringify({ bill, mode, paid });
  const saved = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${key}))`;
    const old = await tx.sale.findUnique({ where: { key } });
    if (old) {
      check(old.fingerprint === fingerprint, "Request changed");
      return old;
    }
    const codes = bill.lines.map((l) => l?.p?.code);
    check(
      codes.every((c) => typeof c === "string") &&
        new Set(codes).size === codes.length,
    );
    const catalog = await tx.product.findMany({
      where: { code: { in: codes } },
    });
    const lines = bill.lines.map(({ p, q }) => {
      const item = catalog.find((x) => x.code === p.code);
      check(
        item &&
          ["price", "tax", "mrp", "loose", "unit", "name"].every(
            (k) => item[k] === p[k],
          ),
        "Product changed · rescan",
      );
      check(Number.isInteger(q) && q > 0 && q <= (item.loose ? 99999 : 999));
      return { p: item, q };
    });
    const draft = { lines, customer: bill.customer, discount: bill.discount };
    check(Number.isSafeInteger(draft.discount) && draft.discount >= 0);
    const totals = quote(draft);
    check(
      totals.total > 0 &&
        Number.isSafeInteger(paid) &&
        paid <= 999999999 &&
        (mode === "Cash" ? paid >= totals.total : paid === totals.total),
      "Check payment or discount",
    );
    for (const { p, q } of [...lines].sort((a, b) =>
      a.p.code.localeCompare(b.p.code),
    )) {
      const updated = await tx.product.updateMany({
        where: { code: p.code, stock: { gte: q }, price: p.price, tax: p.tax },
        data: { stock: { decrement: q } },
      });
      check(updated.count, "Insufficient stock · " + p.code);
    }
    return tx.sale.create({
      data: { key, fingerprint, snapshot: { bill: draft, mode, paid, totals } },
    });
  });
  res.json(receipt(saved));
});
app.post("/api/inventory", async (req, res) => {
  const { code, stock } = req.body || {};
  check(
    typeof code === "string" &&
      code.length > 0 &&
      Number.isInteger(stock) &&
      stock >= 0 &&
      stock <= 1000000,
    "Invalid stock value",
  );
  const existing = await db.product.findUnique({ where: { code } });
  check(!!existing, "Product not found");
  const updated = await db.product.update({
    where: { code },
    data: { stock },
  });
  res.json(updated);
});
const purchases: {
  id: number;
  code: string;
  name: string;
  qty: number;
  supplier: string;
  date: string;
}[] = [];
app.get("/api/purchases", (_, res) => res.json(purchases));
app.post("/api/purchases", async (req, res) => {
  const { code, qty, supplier } = req.body || {};
  check(
    typeof code === "string" &&
      code.length > 0 &&
      Number.isInteger(qty) &&
      qty > 0 &&
      qty <= 100000,
    "Invalid purchase quantity",
  );
  const existing = await db.product.findUnique({ where: { code } });
  check(!!existing, "Product not found");
  const updated = await db.product.update({
    where: { code },
    data: { stock: { increment: qty } },
  });
  const entry = {
    id: purchases.length + 1,
    code: updated.code,
    name: updated.name,
    qty,
    supplier: String(supplier || "Local Supplier").trim().slice(0, 40) || "Local Supplier",
    date: new Date().toLocaleString("en-IN"),
  };
  purchases.unshift(entry);
  res.json({ entry, product: updated });
});
app.use((err, req, res, next) => {
  if (err instanceof Invalid)
    return res.status(422).json({ error: err.message });
  console.error(err.message);
  res.status(503).json({ error: "Server unavailable · retry" });
});
app.listen(4178, "127.0.0.1", () => console.log("Demo API on 4178"));
