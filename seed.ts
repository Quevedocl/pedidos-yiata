import "dotenv/config";
import { eq } from "drizzle-orm";
import {
  addresses,
  businesses,
  courierOffers,
  couriers,
  coupons,
  orderEvents,
  orderItems,
  orders,
  payments,
  productCategories,
  products,
  reviews,
  settings,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";

const IMG = {
  hero: "/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-1.webp",
  picada: "/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-2.webp",
  pizzeria: "/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-3.webp",
  sushi: "/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-4.webp",
  panaderia: "/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-5.webp",
  almacen: "/manus-storage/public/async-images/ayzGwCJhCoujWIzNsMvSZV/image-1.webp",
  petshop: "/manus-storage/public/async-images/ayzGwCJhCoujWIzNsMvSZV/image-2.webp",
  completo: "/manus-storage/public/async-images/ayzGwCJhCoujWIzNsMvSZV/image-3.webp",
  cafe: "/manus-storage/public/async-images/ayzGwCJhCoujWIzNsMvSZV/image-4.webp",
  empanada: "/manus-storage/public/async-images/ayzGwCJhCoujWIzNsMvSZV/image-5.webp",
};

export const HOURS = JSON.stringify({
  mon: "12:00–23:00",
  tue: "12:00–23:00",
  wed: "12:00–23:00",
  thu: "12:00–23:00",
  fri: "12:00–00:00",
  sat: "12:00–00:00",
  sun: "13:00–22:00",
});

async function main() {
  const maybeDb = await getDb();
  if (!maybeDb) throw new Error("DATABASE_URL no disponible");
  const db = maybeDb;

  const existing = await db.select({ id: businesses.id }).from(businesses).limit(1);
  if (existing.length > 0) {
    console.log("Semilla ya aplicada. Nada que hacer.");
    process.exit(0);
  }

  await db.insert(settings).values({ id: 1 }).onDuplicateKeyUpdate({ set: { city: "Quillota" } });

  // ---------------------------------------------------------------- usuarios
  const userRows = [
    { openId: "demo:cliente", name: "Camila Rojas", email: "camila.demo@altiro.cl", phone: "+56 9 6123 4567", isDemo: true },
    { openId: "demo:negocio", name: "Diego Fuentes", email: "diego.demo@altiro.cl", phone: "+56 9 6543 2109", isDemo: true },
    { openId: "demo:repartidor", name: "Matías Silva", email: "matias.demo@altiro.cl", phone: "+56 9 7812 3344", isDemo: true },
    { openId: "demo:admin", name: "Equipo Al Tiro", email: "admin.demo@altiro.cl", phone: "+56 9 5000 1000", isDemo: true, role: "admin" as const },
    { openId: "demo:owner2", name: "Renata Alviña", phone: "+56 9 8111 2222", isDemo: true },
    { openId: "demo:owner3", name: "Kenji Mori", phone: "+56 9 8222 3333", isDemo: true },
    { openId: "demo:owner4", name: "Lucía Herrera", phone: "+56 9 8333 4444", isDemo: true },
    { openId: "demo:owner5", name: "Rosa Muñoz", phone: "+56 9 8444 5555", isDemo: true },
    { openId: "demo:owner6", name: "Vicente Prat", phone: "+56 9 8555 6666", isDemo: true },
    { openId: "demo:owner7", name: "Antonia Vergara", phone: "+56 9 8666 7777", isDemo: true },
    { openId: "demo:repartidor2", name: "Francisca Lagos", phone: "+56 9 7000 8888", isDemo: true },
    { openId: "demo:repartidor3", name: "Pedro Cárdenas", phone: "+56 9 7000 9999", isDemo: true },
  ];
  for (const u of userRows) {
    await db
      .insert(users)
      .values({ ...u, loginMethod: "demo" })
      .onDuplicateKeyUpdate({ set: { name: u.name, phone: u.phone ?? null } });
  }
  const allUsers = await db.select().from(users);
  const byOpenId = new Map(allUsers.map(u => [u.openId, u]));
  const customer = byOpenId.get("demo:cliente")!;
  const admin = byOpenId.get("demo:admin")!;

  // --------------------------------------------------------------- direcciones
  const addrRows = await db
    .insert(addresses)
    .values([
      { userId: customer.id, label: "Casa", line1: "Av. O'Carroll 450, depto 302", details: "Portón negro, timbre 302", zone: "Centro", lat: "-32.883500", lng: "-71.250500", isDefault: true },
      { userId: customer.id, label: "Trabajo", line1: "San Martín 120, oficina 4", details: "Recepción en el primer piso", zone: "Centro", lat: "-32.879000", lng: "-71.247000" },
      { userId: customer.id, label: "Casa de mi mamá", line1: "Los Aromos 88", details: "Reja verde, frente a la plaza", zone: "Arrau", lat: "-32.870000", lng: "-71.260000" },
    ])
    .$returningId();
  const homeAddress = addrRows[0].id;

  // ---------------------------------------------------------------- comercios
  type SeedBusiness = {
    owner: string;
    name: string;
    slug: string;
    category: string;
    tagline: string;
    description: string;
    phone: string;
    addressLine: string;
    zone: string;
    lat: string;
    lng: string;
    coverUrl: string;
    rating: string;
    ratingCount: number;
    prepTimeMin: number;
    minOrder: number;
    deliveryFee: number;
    deliveryRadiusKm: string;
    ownDelivery: boolean;
    commissionPct: number;
  };

  const businessSeeds: SeedBusiness[] = [
    {
      owner: "demo:negocio", name: "La Picada del Puerto", slug: "la-picada-del-puerto", category: "restaurantes",
      tagline: "Sándwiches y completos al estilo porteño", description: "La picada de siempre, con pan amasado y palta de verdad. Cocina abierta hasta la medianoche.",
      phone: "+56 9 6543 2109", addressLine: "Calle Freire 235", zone: "Centro", lat: "-32.881200", lng: "-71.248700",
      coverUrl: IMG.picada, rating: "4.8", ratingCount: 214, prepTimeMin: 20, minOrder: 6000, deliveryFee: 1500,
      deliveryRadiusKm: "4.0", ownDelivery: false, commissionPct: 12,
    },
    {
      owner: "demo:owner2", name: "Pizzería Nápoli", slug: "pizzeria-napoli", category: "restaurantes",
      tagline: "Masa madre y horno a leña", description: "Pizzas de fermentación lenta, hechas a mano en el barrio de Arrau.",
      phone: "+56 9 8111 2222", addressLine: "Av. Condell 1180", zone: "Arrau", lat: "-32.877800", lng: "-71.255400",
      coverUrl: IMG.pizzeria, rating: "4.7", ratingCount: 168, prepTimeMin: 25, minOrder: 8000, deliveryFee: 1800,
      deliveryRadiusKm: "5.0", ownDelivery: false, commissionPct: 13,
    },
    {
      owner: "demo:owner3", name: "Sushi Palhuén", slug: "sushi-palhuen", category: "restaurantes",
      tagline: "Rolls frescos con pescado del litoral", description: "Cocina japonesa de barrio: rolls, hand rolls y ceviche del día.",
      phone: "+56 9 8222 3333", addressLine: "Prat 45, local 3", zone: "Centro", lat: "-32.884900", lng: "-71.245900",
      coverUrl: IMG.sushi, rating: "4.9", ratingCount: 97, prepTimeMin: 30, minOrder: 9000, deliveryFee: 2000,
      deliveryRadiusKm: "4.0", ownDelivery: false, commissionPct: 14,
    },
    {
      owner: "demo:owner4", name: "Panadería La Espiga", slug: "panaderia-la-espiga", category: "panaderias",
      tagline: "Pan caliente desde las 7 de la mañana", description: "Marraquetas, hallullas y dulces de la abuela. Reparto propio en bicicleta.",
      phone: "+56 9 8333 4444", addressLine: "Ohiggins 890", zone: "San Pedro", lat: "-32.889500", lng: "-71.254100",
      coverUrl: IMG.panaderia, rating: "4.9", ratingCount: 312, prepTimeMin: 10, minOrder: 3000, deliveryFee: 1200,
      deliveryRadiusKm: "3.0", ownDelivery: true, commissionPct: 10,
    },
    {
      owner: "demo:owner5", name: "Almacén Doña Rosa", slug: "almacen-dona-rosa", category: "almacenes",
      tagline: "La despensa del barrio, a un toque", description: "Abarrotes, frutas y bebidas. Pedimos lo que falta y te lo llevamos al toque.",
      phone: "+56 9 8444 5555", addressLine: "Los Carrera 12", zone: "Centro", lat: "-32.878300", lng: "-71.251200",
      coverUrl: IMG.almacen, rating: "4.6", ratingCount: 143, prepTimeMin: 15, minOrder: 4000, deliveryFee: 1400,
      deliveryRadiusKm: "3.5", ownDelivery: false, commissionPct: 8,
    },
    {
      owner: "demo:owner6", name: "PetShop Guau", slug: "petshop-guau", category: "mascotas",
      tagline: "Todo para tu mascota, sin salir de casa", description: "Alimentos, arena y juguetes. Reparto propio en Miraflores.",
      phone: "+56 9 8555 6666", addressLine: "Av. 21 de Mayo 340", zone: "Miraflores", lat: "-32.869100", lng: "-71.243600",
      coverUrl: IMG.petshop, rating: "4.8", ratingCount: 56, prepTimeMin: 15, minOrder: 5000, deliveryFee: 2000,
      deliveryRadiusKm: "6.0", ownDelivery: true, commissionPct: 10,
    },
    {
      owner: "demo:owner7", name: "Café Aconcagua", slug: "cafe-aconcagua", category: "cafes",
      tagline: "Café de grano y dulces caseros", description: "Café de especialidad tostado en el valle, kuchen y sándwiches.",
      phone: "+56 9 8666 7777", addressLine: "San Martín 78", zone: "Centro", lat: "-32.880600", lng: "-71.246800",
      coverUrl: IMG.cafe, rating: "4.7", ratingCount: 89, prepTimeMin: 12, minOrder: 3000, deliveryFee: 1300,
      deliveryRadiusKm: "3.0", ownDelivery: false, commissionPct: 10,
    },
  ];

  const businessIds = new Map<string, number>();
  for (const seed of businessSeeds) {
    const owner = byOpenId.get(seed.owner)!;
    const [inserted] = await db
      .insert(businesses)
      .values({
        ownerUserId: owner.id,
        name: seed.name,
        slug: seed.slug,
        category: seed.category,
        tagline: seed.tagline,
        description: seed.description,
        phone: seed.phone,
        addressLine: seed.addressLine,
        zone: seed.zone,
        lat: seed.lat,
        lng: seed.lng,
        coverUrl: seed.coverUrl,
        rating: seed.rating,
        ratingCount: seed.ratingCount,
        prepTimeMin: seed.prepTimeMin,
        minOrder: seed.minOrder,
        deliveryFee: seed.deliveryFee,
        deliveryRadiusKm: seed.deliveryRadiusKm,
        ownDelivery: seed.ownDelivery,
        commissionPct: seed.commissionPct,
        isOpen: true,
        status: "active",
        hours: HOURS,
      })
      .$returningId();
    businessIds.set(seed.slug, inserted.id);
  }

  // ------------------------------------------------------------------- menús
  type OptionGroup = { name: string; required: boolean; max?: number; choices: Array<{ name: string; price: number }> };
  type SeedProduct = {
    category: string;
    name: string;
    description: string;
    price: number;
    image?: string;
    featured?: boolean;
    options?: OptionGroup[];
  };
  type SeedMenu = { business: string; categories: string[]; products: SeedProduct[] };

  const extras: OptionGroup = {
    name: "Extras",
    required: false,
    max: 3,
    choices: [
      { name: "Palta", price: 700 },
      { name: "Queso", price: 600 },
      { name: "Huevo frito", price: 500 },
      { name: "Tocino", price: 800 },
    ],
  };

  const fallbackImages: Record<string, string> = {
    "la-picada-del-puerto": IMG.picada,
    "pizzeria-napoli": IMG.pizzeria,
    "sushi-palhuen": IMG.sushi,
    "panaderia-la-espiga": IMG.panaderia,
    "almacen-dona-rosa": IMG.almacen,
    "petshop-guau": IMG.petshop,
    "cafe-aconcagua": IMG.cafe,
  };
  const fallbackImage = (slug: string) => fallbackImages[slug] ?? null;

  const menus: SeedMenu[] = [
    {
      business: "la-picada-del-puerto",
      categories: ["Sándwiches", "Completos", "Acompañamientos", "Bebidas"],
      products: [
        { category: "Sándwiches", name: "Churrasco italiano", description: "Lomo de vacuno, palta y tomate en pan amasado.", price: 6990, image: IMG.picada, featured: true, options: [
          { name: "Término", required: true, choices: [{ name: "Jugoso", price: 0 }, { name: "A punto", price: 0 }, { name: "Bien cocido", price: 0 }] },
          extras,
        ] },
        { category: "Sándwiches", name: "As italiano", description: "Carne mechada, palta, tomate y mayo casera.", price: 5990, options: [extras] },
        { category: "Sándwiches", name: "Barros Luco", description: "Carne y queso derretido en pan frica.", price: 5490, options: [extras] },
        { category: "Completos", name: "Completo italiano", description: "Vienesa, palta, tomate y mayo.", price: 3990, image: IMG.completo, featured: true, options: [extras] },
        { category: "Completos", name: "Completo a la chilena", description: "Palta, tomate, cebolla y ají.", price: 3490 },
        { category: "Acompañamientos", name: "Papas fritas grandes", description: "Porción para compartir.", price: 2990 },
        { category: "Bebidas", name: "Bebida en lata", description: "Coca-Cola, Sprite o Fanta 350 ml.", price: 1500, options: [
          { name: "Sabor", required: true, choices: [{ name: "Coca-Cola", price: 0 }, { name: "Sprite", price: 0 }, { name: "Fanta", price: 0 }] },
        ] },
        { category: "Bebidas", name: "Jugo natural", description: "Frambuesa, mango o chirimoya.", price: 2500 },
      ],
    },
    {
      business: "pizzeria-napoli",
      categories: ["Pizzas", "Entradas", "Bebidas"],
      products: [
        { category: "Pizzas", name: "Pizza Margarita", description: "Salsa de tomate San Marzano, mozzarella y albahaca.", price: 8990, image: IMG.pizzeria, featured: true, options: [
          { name: "Tamaño", required: true, choices: [{ name: "Mediana 30 cm", price: 0 }, { name: "Familiar 40 cm", price: 4000 }] },
          { name: "Masa", required: true, choices: [{ name: "Clásica", price: 0 }, { name: "Integral", price: 0 }] },
        ] },
        { category: "Pizzas", name: "Pepperoni", description: "Pepperoni artesanal y mozzarella.", price: 10990, options: [
          { name: "Tamaño", required: true, choices: [{ name: "Mediana 30 cm", price: 0 }, { name: "Familiar 40 cm", price: 4000 }] },
        ] },
        { category: "Pizzas", name: "Cuatro quesos", description: "Mozzarella, gorgonzola, parmesano y provolone.", price: 10990 },
        { category: "Pizzas", name: "Napolitana", description: "Tomate, ajo, orégano y mozzarella.", price: 9990 },
        { category: "Entradas", name: "Pan de ajo", description: "Con mantequilla de ajo y perejil.", price: 2990 },
        { category: "Entradas", name: "Bruschetta", description: "Pan tostado, tomate, albahaca y aceite de oliva.", price: 4490 },
        { category: "Bebidas", name: "Bebida 1,5 L", description: "Coca-Cola o Sprite.", price: 3200 },
      ],
    },
    {
      business: "sushi-palhuen",
      categories: ["Rolls", "Hand rolls", "Bebidas"],
      products: [
        { category: "Rolls", name: "Palhuén roll", description: "Salmón, palta, queso crema y cebollín.", price: 7490, image: IMG.sushi, featured: true, options: [
          { name: "Cantidad", required: true, choices: [{ name: "8 piezas", price: 0 }, { name: "16 piezas", price: 6500 }] },
        ] },
        { category: "Rolls", name: "California roll", description: "Kanikama, palta y pepino.", price: 6490 },
        { category: "Rolls", name: "Acevichado", description: "Camarón, palta y leche de tigre.", price: 7990 },
        { category: "Hand rolls", name: "Hand roll salmón", description: "Con arroz caliente y alga nori.", price: 3990 },
        { category: "Bebidas", name: "Té verde frío", description: "Botella 500 ml.", price: 2200 },
      ],
    },
    {
      business: "panaderia-la-espiga",
      categories: ["Pan", "Dulces", "Café"],
      products: [
        { category: "Pan", name: "Marraqueta 1 kg", description: "Recién salida del horno.", price: 1990, image: IMG.panaderia, featured: true },
        { category: "Pan", name: "Hallulla 1 kg", description: "Corteza dorada, miga suave.", price: 2190 },
        { category: "Pan", name: "Pan de molde artesanal", description: "Sin conservantes, 700 g.", price: 2990 },
        { category: "Dulces", name: "Empanada de manzana", description: "Masa hojaldre y manzana caramelizada.", price: 990, image: IMG.empanada, featured: true },
        { category: "Dulces", name: "Kuchen de lúcuma", description: "Porción individual.", price: 3500 },
        { category: "Café", name: "Café con leche", description: "Café de grano 250 ml.", price: 2200 },
      ],
    },
    {
      business: "almacen-dona-rosa",
      categories: ["Despensa", "Frutas y verduras", "Bebidas"],
      products: [
        { category: "Despensa", name: "Leche entera 1 L", description: "Larga vida.", price: 1290, featured: true },
        { category: "Despensa", name: "Huevos color 12 unidades", description: "De campo.", price: 3990 },
        { category: "Despensa", name: "Arroz grado 1 · 1 kg", description: "Grano largo.", price: 1490 },
        { category: "Despensa", name: "Aceite vegetal 1 L", description: "Para cocinar y freír.", price: 2990 },
        { category: "Frutas y verduras", name: "Plátano 1 kg", description: "Fresco del día.", price: 1290 },
        { category: "Frutas y verduras", name: "Manzana roja 1 kg", description: "Crujiente y dulce.", price: 1890 },
        { category: "Bebidas", name: "Agua mineral 1,6 L", description: "Sin gas.", price: 990 },
      ],
    },
    {
      business: "petshop-guau",
      categories: ["Alimentos", "Accesorios", "Higiene"],
      products: [
        { category: "Alimentos", name: "Dog Chow adulto 3 kg", description: "Pollo y arroz.", price: 12990, image: IMG.petshop, featured: true },
        { category: "Alimentos", name: "Gatos adultos 1,5 kg", description: "Pescado y verduras.", price: 8990 },
        { category: "Accesorios", name: "Collar reflectante", description: "Tallas S, M y L.", price: 5990 },
        { category: "Accesorios", name: "Juguete kong", description: "Caucho resistente.", price: 3990 },
        { category: "Higiene", name: "Arena aglomerante 4 kg", description: "Control de olores.", price: 6990 },
      ],
    },
    {
      business: "cafe-aconcagua",
      categories: ["Café", "Dulces", "Sándwiches"],
      products: [
        { category: "Café", name: "Cappuccino", description: "Espresso doble y leche vaporizada.", price: 2900, image: IMG.cafe, featured: true },
        { category: "Café", name: "Espresso", description: "Origen Aconcagua.", price: 1900 },
        { category: "Café", name: "Latte grande", description: "400 ml.", price: 3200 },
        { category: "Dulces", name: "Kuchen de manjar", description: "Porción casera.", price: 3900 },
        { category: "Dulces", name: "Brownie", description: "Con nueces.", price: 2500 },
        { category: "Sándwiches", name: "Panini caprese", description: "Tomate, mozzarella y albahaca.", price: 4900 },
      ],
    },
  ];

  for (const menu of menus) {
    const businessId = businessIds.get(menu.business)!;
    const categoryIds = new Map<string, number>();
    for (let i = 0; i < menu.categories.length; i++) {
      const [row] = await db
        .insert(productCategories)
        .values({ businessId, name: menu.categories[i], sortOrder: i })
        .$returningId();
      categoryIds.set(menu.categories[i], row.id);
    }
    for (let i = 0; i < menu.products.length; i++) {
      const p = menu.products[i];
      await db.insert(products).values({
        businessId,
        categoryId: categoryIds.get(p.category) ?? null,
        name: p.name,
        description: p.description,
        price: p.price,
        imageUrl: p.image ?? (p.category === "Bebidas" ? null : fallbackImage(menu.business)),
        featured: p.featured ?? false,
        options: p.options ? JSON.stringify(p.options) : null,
        sortOrder: i,
      });
    }
  }

  // -------------------------------------------------------------- repartidores
  const courierSeeds = [
    { openId: "demo:repartidor", vehicle: "bici" as const, zone: "Centro", isOnline: true, rating: "4.9", deliveries: 126 },
    { openId: "demo:repartidor2", vehicle: "moto" as const, zone: "Arrau", isOnline: true, rating: "4.7", deliveries: 88 },
    { openId: "demo:repartidor3", vehicle: "auto" as const, zone: "San Pedro", isOnline: false, rating: "4.8", deliveries: 41 },
  ];
  for (const c of courierSeeds) {
    const user = byOpenId.get(c.openId)!;
    await db.insert(couriers).values({
      userId: user.id,
      vehicle: c.vehicle,
      zone: c.zone,
      status: "active",
      isOnline: c.isOnline,
      rating: c.rating,
      deliveries: c.deliveries,
    });
  }
  const courierRows = await db.select().from(couriers);
  const mainCourier = courierRows.find(c => c.userId === byOpenId.get("demo:repartidor")!.id)!;

  // ------------------------------------------------------------------ cupones
  await db.insert(coupons).values([
    { code: "BIENVENIDA", kind: "percent", value: 15, minSubtotal: 8000, maxUses: 500, active: true },
    { code: "PICADA10", kind: "fixed", value: 1000, minSubtotal: 8000, businessId: businessIds.get("la-picada-del-puerto")!, maxUses: 200, active: true },
    { code: "PANALCALIENTE", kind: "fixed", value: 1000, minSubtotal: 4000, businessId: businessIds.get("panaderia-la-espiga")!, maxUses: 100, active: true },
  ]);

  // ------------------------------------------------- pedidos de ejemplo
  const picada = await db.select().from(businesses).where(eq(businesses.slug, "la-picada-del-puerto")).limit(1);
  const picadaBusiness = picada[0];
  const picadaProducts = await db.select().from(products).where(eq(products.businessId, picadaBusiness.id));
  const churrasco = picadaProducts.find(p => p.name === "Churrasco italiano")!;
  const completo = picadaProducts.find(p => p.name === "Completo italiano")!;

  async function seedOrder(opts: {
    status: (typeof orders.$inferInsert)["status"];
    code: string;
    courierId?: number | null;
    createdAt: Date;
    subtotal: number;
    deliveryFee: number;
    commission: number;
    courierFee: number;
    paymentMethod: "card" | "cash";
    deliveryCode: string;
    lines: Array<{ product: typeof products.$inferSelect; qty: number; options?: string[] }>;
    events: Array<{ status: string; actorType: "customer" | "business" | "courier" | "system"; note: string; at: Date }>;
    deliveredAt?: Date;
    acceptedAt?: Date;
    readyAt?: Date;
    pickedAt?: Date;
  }) {
    const total = opts.subtotal + opts.deliveryFee;
    const [row] = await db
      .insert(orders)
      .values({
        code: opts.code,
        customerId: customer.id,
        businessId: picadaBusiness.id,
        courierId: opts.courierId ?? null,
        deliveryMode: "platform",
        status: opts.status,
        subtotal: opts.subtotal,
        deliveryFee: opts.deliveryFee,
        total,
        commissionPct: picadaBusiness.commissionPct,
        commissionAmount: opts.commission,
        courierFee: opts.courierFee,
        paymentMethod: opts.paymentMethod,
        paymentStatus: opts.status === "delivered" ? "paid" : opts.paymentMethod === "card" ? "paid" : "pending",
        addressLabel: "Casa",
        addressLine: "Av. O'Carroll 450, depto 302",
        addressDetails: "Portón negro, timbre 302",
        addressZone: "Centro",
        addressLat: "-32.883500",
        addressLng: "-71.250500",
        distanceKm: "1.10",
        deliveryCode: opts.deliveryCode,
        etaMinutes: 28,
        etaAt: new Date(opts.createdAt.getTime() + 28 * 60_000),
        createdAt: opts.createdAt,
        acceptedAt: opts.acceptedAt ?? null,
        readyAt: opts.readyAt ?? null,
        pickedAt: opts.pickedAt ?? null,
        deliveredAt: opts.deliveredAt ?? null,
      })
      .$returningId();

    for (const line of opts.lines) {
      await db.insert(orderItems).values({
        orderId: row.id,
        productId: line.product.id,
        name: line.product.name,
        unitPrice: line.product.price,
        qty: line.qty,
        options: line.options ? JSON.stringify(line.options) : null,
        lineTotal: line.product.price * line.qty,
      });
    }
    for (const ev of opts.events) {
      await db.insert(orderEvents).values({
        orderId: row.id,
        status: ev.status,
        actorType: ev.actorType,
        actorId: ev.actorType === "customer" ? customer.id : null,
        note: ev.note,
        createdAt: ev.at,
      });
    }
    await db.insert(payments).values({
      orderId: row.id,
      method: opts.paymentMethod,
      status: opts.status === "delivered" ? "paid" : "pending",
      amount: total,
      commission: opts.commission,
      courierFee: opts.courierFee,
      provider: opts.paymentMethod === "card" ? "tarjeta-demo" : "manual",
      providerRef: opts.paymentMethod === "card" ? `SIM-${Math.floor(Math.random() * 1e10)}` : null,
      createdAt: opts.createdAt,
    });
    return row.id;
  }

  const now = Date.now();
  const dayAgo = new Date(now - 26 * 3600_000);
  const twoDaysAgo = new Date(now - 50 * 3600_000);

  const delivered1 = await seedOrder({
    status: "delivered",
    code: "AT-DEMO1",
    courierId: mainCourier.id,
    createdAt: twoDaysAgo,
    acceptedAt: new Date(twoDaysAgo.getTime() + 2 * 60_000),
    readyAt: new Date(twoDaysAgo.getTime() + 20 * 60_000),
    pickedAt: new Date(twoDaysAgo.getTime() + 26 * 60_000),
    deliveredAt: new Date(twoDaysAgo.getTime() + 36 * 60_000),
    subtotal: 10980,
    deliveryFee: 1500,
    commission: 1318,
    courierFee: 1600,
    paymentMethod: "card",
    deliveryCode: "4821",
    lines: [
      { product: churrasco, qty: 1, options: ["A punto", "Palta"] },
      { product: completo, qty: 1, options: ["Palta"] },
    ],
    events: [
      { status: "pending", actorType: "customer", note: "Pedido enviado al comercio", at: twoDaysAgo },
      { status: "accepted", actorType: "business", note: "Aceptado · 20 min", at: new Date(twoDaysAgo.getTime() + 2 * 60_000) },
      { status: "ready", actorType: "business", note: "Listo para entregar", at: new Date(twoDaysAgo.getTime() + 20 * 60_000) },
      { status: "picked_up", actorType: "courier", note: "Pedido recogido", at: new Date(twoDaysAgo.getTime() + 26 * 60_000) },
      { status: "delivered", actorType: "courier", note: "Entrega confirmada con código", at: new Date(twoDaysAgo.getTime() + 36 * 60_000) },
    ],
  });

  await seedOrder({
    status: "delivered",
    code: "AT-DEMO2",
    courierId: mainCourier.id,
    createdAt: dayAgo,
    acceptedAt: new Date(dayAgo.getTime() + 1 * 60_000),
    readyAt: new Date(dayAgo.getTime() + 18 * 60_000),
    pickedAt: new Date(dayAgo.getTime() + 24 * 60_000),
    deliveredAt: new Date(dayAgo.getTime() + 33 * 60_000),
    subtotal: 9480,
    deliveryFee: 1500,
    commission: 1138,
    courierFee: 1600,
    paymentMethod: "cash",
    deliveryCode: "7390",
    lines: [
      { product: churrasco, qty: 1, options: ["Jugoso"] },
      { product: picadaProducts.find(p => p.name === "Papas fritas grandes")!, qty: 1 },
    ],
    events: [
      { status: "pending", actorType: "customer", note: "Pedido enviado al comercio", at: dayAgo },
      { status: "accepted", actorType: "business", note: "Aceptado · 18 min", at: new Date(dayAgo.getTime() + 1 * 60_000) },
      { status: "ready", actorType: "business", note: "Listo para entregar", at: new Date(dayAgo.getTime() + 18 * 60_000) },
      { status: "picked_up", actorType: "courier", note: "Pedido recogido", at: new Date(dayAgo.getTime() + 24 * 60_000) },
      { status: "delivered", actorType: "courier", note: "Entrega confirmada con código", at: new Date(dayAgo.getTime() + 33 * 60_000) },
    ],
  });

  await db.insert(reviews).values({
    orderId: delivered1,
    businessId: picadaBusiness.id,
    customerId: customer.id,
    rating: 5,
    comment: "El churrasco venía calentito y la palta era de verdad. Llegó antes de lo prometido.",
  });

  await seedOrder({
    status: "preparing",
    code: "AT-DEMO3",
    createdAt: new Date(now - 12 * 60_000),
    acceptedAt: new Date(now - 10 * 60_000),
    subtotal: 7990,
    deliveryFee: 1500,
    commission: 959,
    courierFee: 0,
    paymentMethod: "card",
    deliveryCode: "5510",
    lines: [
      { product: picadaProducts.find(p => p.name === "As italiano")!, qty: 1, options: ["Queso"] },
    ],
    events: [
      { status: "pending", actorType: "customer", note: "Pedido enviado al comercio", at: new Date(now - 12 * 60_000) },
      { status: "accepted", actorType: "business", note: "Aceptado · 20 min", at: new Date(now - 10 * 60_000) },
      { status: "preparing", actorType: "business", note: "En preparación", at: new Date(now - 8 * 60_000) },
    ],
  });

  const awaiting = await seedOrder({
    status: "awaiting_courier",
    code: "AT-DEMO4",
    createdAt: new Date(now - 32 * 60_000),
    acceptedAt: new Date(now - 30 * 60_000),
    readyAt: new Date(now - 6 * 60_000),
    subtotal: 6990,
    deliveryFee: 1500,
    commission: 839,
    courierFee: 1600,
    paymentMethod: "cash",
    deliveryCode: "2048",
    lines: [{ product: churrasco, qty: 1, options: ["A punto"] }],
    events: [
      { status: "pending", actorType: "customer", note: "Pedido enviado al comercio", at: new Date(now - 32 * 60_000) },
      { status: "accepted", actorType: "business", note: "Aceptado · 20 min", at: new Date(now - 30 * 60_000) },
      { status: "preparing", actorType: "business", note: "En preparación", at: new Date(now - 25 * 60_000) },
      { status: "awaiting_courier", actorType: "business", note: "Listo, buscando repartidor", at: new Date(now - 6 * 60_000) },
    ],
  });

  await db.insert(courierOffers).values({
    orderId: awaiting,
    courierId: mainCourier.id,
    payout: 1600,
    distanceKm: "1.10",
  });

  console.log("Semilla lista:");
  console.log(`- ${businessSeeds.length} comercios, ${menus.reduce((s, m) => s + m.products.length, 0)} productos`);
  console.log(`- Cliente demo: ${customer.name} (openId demo:cliente)`);
  console.log(`- Admin demo: ${admin.name} (openId demo:admin)`);
  console.log(`- Pedido esperando repartidor: ${awaiting}`);
  console.log(`- Dirección principal: ${homeAddress}`);
  process.exit(0);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
