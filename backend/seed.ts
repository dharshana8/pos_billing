import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { products } from "../frontend/src/service";
const db = new PrismaClient();
for (let start = 0; start < 14000; start += 500) {
  const data = Array.from({ length: 500 }, (_, offset) => {
    const i = start + offset,
      p = products[i % products.length];
    const code = String(i + 1).padStart(6, "0");
    return {
      ...p,
      code,
      name: i < products.length ? p.name : "Demo " + p.name + " " + code,
      stock: p.loose ? 100000 : 100,
    };
  });
  await db.product.createMany({ data, skipDuplicates: true });
}
console.log("Demo catalog", await db.product.count());
await db.$disconnect();
