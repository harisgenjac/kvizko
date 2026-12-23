// Podaci za dugme "Pokreni" na kod pitanjima, po id-u pitanja. Pitanje kojeg nema ovdje nema dugme.
// Sve je običan JavaScript (i za TS pitanja). content/runnable.test.ts pokreće svako uzorno rješenje.

export type Example =
  | string // izraz koji se izvrši i prikaže kao "izraz → rezultat"
  | {
      code: string;
      label?: string; // šta se prikaže umjesto koda
      throws?: boolean; // ovaj poziv treba baciti grešku
    };

export interface Runnable {
  setup?: string; // podaci i lažne funkcije dostupne kodu (korisnik ih smije ponovo deklarisati)
  before?: string; // izvrši se poslije korisnikovog koda, prije primjera
  showVariables?: boolean; // prikaži varijable koje je korisnik deklarisao (kad zadatak ne propisuje ime)
  examples?: Example[]; // "$fn" = zadnja funkcija koju je korisnik napisao (kad ime nije propisano)
}

const RESPOND = `// Lažni server: fetch ne ide na mrežu
const respond = (status, body) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });
`;

const PRODUCTS = `const products = [
  { id: 1, name: "Miš", price: 25, category: "oprema" },
  { id: 2, name: "Monitor", price: 300, category: "ekrani" },
  { id: 3, name: "Kabl", price: 8, category: "oprema" },
  { id: 4, name: "Laptop", price: 1200, category: "racunari" },
];`;

const CART = `const cart = [
  { productId: 3, qty: 1 },
  { productId: 5, qty: 2 },
];`;

const FIND_BY_ID: Runnable = {
  setup: `const products = [
  { id: 1, name: "Miš" },
  { id: 2, name: "Monitor" },
];`,
  examples: ["findById(products, 2)", "findById(products, 99)"],
};

export const RUNNABLE: Record<string, Runnable | undefined> = {
  // ---------- js ----------
  "js-code-001": { examples: ["applyDiscount(200)", "applyDiscount(200, 25)"] },
  "js-code-002": { examples: ["getGrade(95)", "getGrade(90)", "getGrade(75)", "getGrade(50)", "getGrade(49)"] },
  "js-code-003": { setup: PRODUCTS, showVariables: true },
  "js-code-004": {
    setup: `const cart = [
  { name: "Olovka", price: 2, qty: 5 },
  { name: "Sveska", price: 4, qty: 2 },
];`,
    showVariables: true,
  },
  "js-code-005": {
    setup: `const orders = [
  { id: 1, status: "paid" },
  { id: 2, status: "pending" },
  { id: 3, status: "paid" },
];`,
    examples: ["countByStatus(orders)", "countByStatus([])"],
  },
  "js-code-006": {
    setup: `const users = [
  { id: 1, name: "Ana", active: false },
  { id: 2, name: "Ivo", active: false },
];`,
    showVariables: true,
    examples: [{ code: "users", label: "users (original)" }],
  },
  "js-code-007": { setup: PRODUCTS, showVariables: true, examples: [{ code: "products", label: "products (original)" }] },
  "js-code-008": { examples: ['formatUser({ name: "Ana", city: "Zenice" })', 'formatUser({ name: "Ivo" })'] },
  "js-code-009": {
    setup: `const form = { email: "a@b.ba", password: "tajna", name: "Ana" };`,
    examples: ["safeData", { code: "form", label: "form (original)" }],
  },
  "js-code-010": {
    setup: `${RESPOND}
let serverStatus = 200;
const fetch = async (url) => {
  if (url !== "/api/users") return respond(404, { message: "Ruta ne postoji" });
  return respond(serverStatus, serverStatus === 200 ? [{ id: 1, name: "Ana" }, { id: 2, name: "Ivo" }] : {});
};`,
    examples: ["loadUsers()", { code: "(serverStatus = 500, loadUsers())", label: "loadUsers() kad server vrati 500" }],
  },
  "js-code-011": {
    setup: `const later = (value) => new Promise((resolve) => setTimeout(() => resolve(value), 300));
const getUser = () => later({ id: 1, name: "Ana" });
const getOrders = () => later([{ id: 10, total: 50 }, { id: 11, total: 20 }]);`,
    examples: ["user", "orders"],
  },
  "js-code-012": {
    setup: `${RESPOND}
let serverStatus = 201;
const fetch = async (url, options = {}) => {
  if (url !== "/api/tasks" || options.method !== "POST") return respond(404, { message: "Ruta ne postoji" });
  if (serverStatus !== 201) return respond(serverStatus, {});
  return respond(201, { id: 1, ...JSON.parse(options.body) });
};`,
    examples: [
      'createTask({ title: "Kupi mlijeko" })',
      { code: '(serverStatus = 400, createTask({ title: "" }))', label: "createTask(...) kad server vrati 400", throws: true },
    ],
  },
  "js-code-013": { examples: ['toNumber("12.5")', 'toNumber("0")', 'toNumber("")', 'toNumber("   ")', 'toNumber("abc")'] },
  "js-code-014": {
    before: "const testCounter = createCounter();",
    examples: [
      { code: "testCounter.get()", label: "get() na početku" },
      { code: "(testCounter.increment(), testCounter.increment(), testCounter.get())", label: "get() nakon 2× increment()" },
      { code: "createCounter().get()", label: "get() na drugom brojaču" },
      { code: "testCounter.count", label: "counter.count (privatno)" },
    ],
  },
  "js-code-015": { examples: ["formatPrice(12.5)", 'formatPrice(99, "EUR")'] },
  "js-code-016": { examples: ["shippingCost(100)", "shippingCost(99.99)", { code: "shippingCost(-5)", throws: true }] },
  "js-code-017": { examples: ['statusLabel("pending")', 'statusLabel("paid")', 'statusLabel("shipped")', 'statusLabel("xyz")'] },
  "js-code-018": {
    setup: `const product = { id: 1, name: "Miš", price: 25, stock: 4 };`,
    examples: ['pick(product, ["name", "price"])', 'pick(product, ["name", "nepostojeci"])'],
  },
  "js-code-019": { setup: `const stock = { laptop: 3, mis: 10, monitor: 0 };` },
  "js-code-020": {
    setup: `const orders = [
  { id: 1, status: "paid", total: 100 },
  { id: 2, status: "pending", total: 40 },
  { id: 3, status: "paid", total: 60 },
];`,
    showVariables: true,
  },
  "js-code-021": { setup: PRODUCTS, examples: ["groupByCategory(products)", "groupByCategory([])"] },
  "js-code-022": { setup: PRODUCTS, examples: ["uniqueCategories(products)"] },
  "js-code-023": { setup: PRODUCTS, showVariables: true, examples: [{ code: "products", label: "products (original)" }] },
  "js-code-024": { setup: CART, showVariables: true, examples: [{ code: "cart", label: "cart (original)" }] },
  "js-code-025": { setup: CART, showVariables: true, examples: [{ code: "cart", label: "cart (original)" }] },
  "js-code-026": {
    setup: `const product = { id: 1, name: "Miš", price: 25 };`,
    examples: ["updateProduct(product, { price: 20 })", { code: "product", label: "product (original)" }],
  },
  "js-code-027": { examples: ["sum(1, 2, 3)", "sum(10)", "sum()"] },
  "js-code-029": {
    examples: [
      {
        code: "(async () => { const start = Date.now(); await wait(300); return Math.round((Date.now() - start) / 100) * 100; })()",
        label: "await wait(300), trajanje u ms (zaokruženo)",
      },
    ],
  },
  "js-code-030": {
    setup: `${RESPOND}
let ordersStatus = 200;
const fetch = async (url) => {
  await new Promise((resolve) => setTimeout(resolve, 200));
  if (url === "/api/products") return respond(200, [{ id: 1, name: "Miš" }]);
  if (url === "/api/orders") return respond(ordersStatus, ordersStatus === 200 ? [{ id: 10, total: 50 }] : {});
  return respond(404, { message: "Ruta ne postoji" });
};`,
    examples: [
      "loadDashboard()",
      { code: "(ordersStatus = 500, loadDashboard())", label: "loadDashboard() kad /api/orders vrati 500", throws: true },
    ],
  },
  "js-code-031": {
    setup: `// Pravi async funkciju koja padne zadani broj puta, a zatim uspije
const failTimes = (times) => {
  let attempt = 0;
  return async () => {
    attempt++;
    console.log("pokušaj " + attempt);
    if (attempt <= times) throw new Error("Neuspjeh " + attempt);
    return "uspjeh";
  };
};`,
    examples: ["retry(failTimes(2), 3)", { code: "retry(failTimes(5), 3)", throws: true }],
  },
  "js-code-032": {
    setup: `${RESPOND}
const fetch = async (url, options = {}) => {
  if (options.method !== "PATCH" || url !== "/api/products/5") return respond(404, { message: "Proizvod ne postoji" });
  return respond(200, { id: 5, name: "Miš", ...JSON.parse(options.body) });
};`,
    examples: ["updateStock(5, 12)", { code: "updateStock(999, 12)", throws: true }],
  },
  "js-code-033": {
    setup: `${RESPOND}
// Narudžba 1 postoji, za 500 server padne bez JSON tijela, ostale ne postoje
const fetch = async (url, options = {}) => {
  if (options.method !== "DELETE") return respond(405, { message: "Pogrešna metoda" });
  if (url === "/api/orders/1") return respond(204);
  if (url === "/api/orders/500") return respond(500);
  return respond(404, { message: "Narudžba ne postoji" });
};`,
    examples: ["deleteOrder(1)", { code: "deleteOrder(999)", throws: true }, { code: "deleteOrder(500)", throws: true }],
  },
  "js-code-034": {
    examples: ['buildQuery({ search: "crni miš", page: 2 })', 'buildQuery({ search: "", page: 1, sort: null })', "buildQuery({})"],
  },
  "js-code-035": {
    setup: `const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];`,
    examples: ["paginate(items, 1, 3)", "paginate(items, 4, 3)", "paginate(items, 5, 3)"],
  },

  // ---------- ts ----------
  "ts-code-002": { examples: ['statusLabel("pending")', 'statusLabel("paid")', 'statusLabel("shipped")'] },
  "ts-code-003": { examples: ["formatId(42)", 'formatId("ab12")'] },
  "ts-code-005": { examples: ["calculateTotal([{ price: 2, qty: 5 }, { price: 4, qty: 2 }])", "calculateTotal([])"] },
  "ts-code-006": { examples: ["last([1, 2, 3])", 'last(["a", "b"])', "last([])"] },
  "ts-code-007": FIND_BY_ID,
  "ts-code-013": { examples: ["formatId(42)", 'formatId("ab12")'] },
  "ts-code-014": {
    examples: [
      'render({ status: "idle" })',
      'render({ status: "loading" })',
      'render({ status: "success", data: [{ id: 1, name: "Miš" }] })',
      'render({ status: "error", message: "Nema mreže" })',
    ],
  },
  "ts-code-015": { examples: ['$fn("pending")', '$fn("paid")', { code: '$fn("refunded")', throws: true }] },
  "ts-code-016": { examples: ["applyDiscount(200)", "applyDiscount(200, 25)", { code: "applyDiscount(200, 150)", throws: true }] },
  "ts-code-017": { examples: ['required("")', 'required("Miš")', 'minLength3("ab")', 'minLength3("abc")'] },
  "ts-code-018": FIND_BY_ID,
  "ts-code-019": {
    setup: `${RESPOND}
const fetch = async (url) => {
  if (url === "/api/products") return respond(200, [{ id: 1, name: "Miš" }]);
  if (url === "/api/offline") throw new TypeError("Failed to fetch");
  return respond(404, {});
};`,
    examples: ['getJson("/api/products")', 'getJson("/api/nepostojeca")', 'getJson("/api/offline")'],
  },
  "ts-code-021": { examples: ["totalStock({ laptop: 3, mis: 10 })", "totalStock({})"] },
};
