import { sql } from "drizzle-orm";
import { getDb } from "../server/db";

const map: Record<string, string> = {
  "la-picada-del-puerto": "/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-2.webp",
  "pizzeria-napoli": "/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-3.webp",
  "sushi-palhuen": "/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-4.webp",
  "panaderia-la-espiga": "/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-5.webp",
  "almacen-dona-rosa": "/manus-storage/public/async-images/ayzGwCJhCoujWIzNsMvSZV/image-1.webp",
  "petshop-guau": "/manus-storage/public/async-images/ayzGwCJhCoujWIzNsMvSZV/image-2.webp",
  "cafe-aconcagua": "/manus-storage/public/async-images/ayzGwCJhCoujWIzNsMvSZV/image-4.webp",
};

async function main() {
  const db = await getDb();
  if (!db) throw new Error("no db");
  for (const [slug, url] of Object.entries(map)) {
    await db.execute(sql`
      update products p join businesses b on b.id = p.businessId
      set p.imageUrl = ${url}
      where b.slug = ${slug} and p.imageUrl is null and p.categoryId not in (
        select id from product_categories where businessId = b.id and name = 'Bebidas'
      )
    `);
  }
  const rows = (await db.execute(sql`select count(*) as total, sum(case when imageUrl is null then 1 else 0 end) as sinImagen from products`))[0] as unknown as Array<{
    total: number;
    sinImagen: number;
  }>;
  console.log(rows[0]);
  process.exit(0);
}

main();
