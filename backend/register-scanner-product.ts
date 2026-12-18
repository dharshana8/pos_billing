import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
try {
 await db.product.createMany({data:[{code:"8901088726023",name:"Parachute Oil",unit:"100 ml",alias:"parchute coconut oil demo",category:6,price:4500,mrp:5000,tax:0,loose:false,stock:100}],skipDuplicates:true});
 console.log(await db.product.findUnique({where:{code:"8901088726023"}}));
} finally { await db.$disconnect(); }
