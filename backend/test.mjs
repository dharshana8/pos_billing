import assert from "node:assert/strict";
const url = "http://127.0.0.1:4178/api/";
const product = async (code) =>
  (await (await fetch(url + "products?q=" + code)).json())[0];
const p = await product("013999");
const draft = {
  key: crypto.randomUUID(),
  bill: { lines: [{ p, q: 1 }], customer: "Walk-in", discount: 0 },
  paid: p.price,
  mode: "Cash",
};
const send = (data) =>
  fetch(url + "sales", {
    method: "POST",
    headers: { "content-type": "application/json", "x-pos": "demo" },
    body: JSON.stringify(data),
  });
assert.equal((await send({ ...draft, paid: 1 })).status, 422);
assert.equal(
  (
    await send({
      ...draft,
      bill: { ...draft.bill, lines: [{ p: { ...p, price: 1 }, q: 1 }] },
    })
  ).status,
  422,
);
const ids = await Promise.all(
  [send(draft), send(draft)].map(async (r) => {
    const res = await r;
    assert.equal(res.status, 200);
    return (await res.json()).id;
  }),
);
assert.equal(ids[0], ids[1]);
assert.equal((await product(p.code)).stock, p.stock - 1);
const other = await product("013996");
const race = {
  ...draft,
  paid: other.price * other.stock,
  bill: { ...draft.bill, lines: [{ p: other, q: other.stock }] },
};
if (other.stock > 0 && other.stock <= 999) {
  const statuses = await Promise.all(
    [1, 2].map(
      async () => (await send({ ...race, key: crypto.randomUUID() })).status,
    ),
  );
  assert.deepEqual(statuses.sort(), [200, 422]);
  assert.equal((await product(other.code)).stock, 0);
  console.log("Last stock race passed");
}
console.log("Price, tender, idempotency and stock checks passed");

