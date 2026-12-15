import fs from 'node:fs';

const SHOPS = [
  {
    id: 'modelmatic',
    name: 'Modelmatic',
    url: 'https://modelmatic.uk',
    badge: 'MM',
    color: '#22c55e',
    shipping: 'Free UK delivery over £50',
    tags: ['1:64', 'Hot Wheels', 'Mini GT']
  },
  {
    id: 'jadlam',
    name: 'Jadlam Toys & Models',
    url: 'https://www.jadlamracingmodels.com',
    collection: 'diecast',
    badge: 'JD',
    color: '#3b82f6',
    shipping: 'Fast UK tracked delivery',
    tags: ['Mini GT', 'Corgi', 'Diecast']
  },
  {
    id: 'gadsbys',
    name: "Gadsby's Collectables",
    url: 'https://www.gadsbyscollectables.co.uk',
    collection: '1-64',
    badge: 'GC',
    color: '#a855f7',
    shipping: 'Free UK delivery over £65',
    tags: ['1:64', 'Mini GT', 'Hot Wheels']
  },
  {
    id: 'dmc',
    name: 'Diecast Model Centre',
    url: 'https://diecastmodelcentre.co.uk',
    collection: 'mini-gt',
    badge: 'DM',
    color: '#f59e0b',
    shipping: 'UK Diecast Specialist',
    tags: ['Mini GT', 'Kaido House', '1:64']
  },
  {
    id: 'superfast',
    name: 'Superfast Diecast',
    url: 'https://superfastdiecast.co.uk',
    badge: 'SF',
    color: '#ef4444',
    shipping: 'UK Diecast & Resin',
    tags: ['1:64', '1:43', '1:18']
  },
  {
    id: 'phillipshobbies',
    name: 'Phillips Hobbies',
    url: 'https://www.phillipshobbies.co.uk',
    collection: 'diecast-models',
    badge: 'PH',
    color: '#06b6d4',
    shipping: 'UK Hobby & Diecast Shop',
    tags: ['Diecast', 'Oxford', 'Corgi']
  },
  {
    id: 'rmtoys',
    name: 'R.M. Toys Ltd',
    url: 'https://www.rmtoys.co.uk',
    collection: 'model-cars',
    badge: 'RM',
    color: '#ec4899',
    shipping: 'UK Diecast & Model Cars',
    tags: ['Diecast', '1:43', 'Corgi']
  },
    {
    id: 'agrmodels',
    name: 'AGR Models',
    url: 'https://agrmodels.uk',
    collection: 'mini-gt',
    filter164: true,
    badge: 'AG',
    color: '#10b981',
    shipping: 'UK 1:64 Diecast Specialist',
    tags: ['1:64', 'Mini GT', 'Kaido House']
  },
  {
    id: '64collectorshub',
    name: '64 Collectors Hub',
    url: 'https://64collectorshub.co.uk',
    filter164: true,
    badge: '64',
    color: '#38bdf8',
    shipping: 'Free UK shipping over £25',
    tags: ['1:64', 'Hot Wheels', 'Matchbox']
  },
  {
    id: 'xscalemodelstore',
    name: 'Xscale Model Store',
    url: 'https://xscalemodelstore.co.uk',
    filter164: true,
    badge: 'XS',
    color: '#f97316',
    shipping: 'UK Diecast & Sealed Cases',
    tags: ['1:64', 'Mini GT', 'Hot Wheels']
  },
  {
    id: 'dashudiecast',
    name: 'Dashu Diecast',
    url: 'https://dashu-diecast.myshopify.com',
    filter164: true,
    badge: 'DD',
    color: '#e879f9',
    shipping: 'UK 1:64 Collectible Diecast',
    tags: ['1:64', 'Pop Race', 'Mini GT']
  }
];

async function fetchShopProducts(shop) {
  const products = [];
  const basePath = shop.collection
    ? `${shop.url}/collections/${shop.collection}/products.json`
    : `${shop.url}/products.json`;

  // Scan up to 4 pages (1,000 products max per shop to stay polite & fast)
  for (let page = 1; page <= 4; page++) {
    try {
      const res = await fetch(`${basePath}?limit=250&page=${page}`, {
        headers: { 'User-Agent': 'DiecastRadarUK-Scanner/1.0' }
      });
      if (!res.ok) break;
      const data = await res.json();
      if (!data.products || data.products.length === 0) break;
      products.push(...data.products);
      if (data.products.length < 250) break;
    } catch {
      break;
    }
  }
  return products;
}

function analyseShop(shop, products) {
  const now = Date.now();
  const dayMs = 86400000;
  const dailyArrivals = new Array(30).fill(0);

  let inStock = 0;
  let new7d = 0;
  const inStockList = [];

  for (const p of products) {
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const available = variants.some(v => v.available === true);
    const createdMs = new Date(p.published_at || p.created_at).getTime();
    const daysAgo = Math.floor((now - createdMs) / dayMs);

    if (available) {
      inStock++;
      const firstAvail = variants.find(v => v.available) || variants[0];
      inStockList.push({
        title: p.title,
        price: firstAvail ? `£${Number(firstAvail.price).toFixed(2)}` : '',
        url: `${shop.url}/products/${p.handle}`,
        image: p.images?.[0]?.src || '',
        createdAt: p.published_at || p.created_at,
        createdMs
      });
    }

    if (daysAgo >= 0 && daysAgo < 7) {
      new7d++;
    }
    if (daysAgo >= 0 && daysAgo < 30) {
      dailyArrivals[29 - daysAgo]++;
    }
  }

  inStockList.sort((a, b) => b.createdMs - a.createdMs);

  return {
    id: shop.id,
    name: shop.name,
    url: shop.url,
    badge: shop.badge,
    color: shop.color,
    shipping: shop.shipping,
    tags: shop.tags,
    status: products.length > 0 ? 'live' : 'unavailable',
    tracked: products.length,
    inStock,
    new7d,
    arrivals30dTotal: dailyArrivals.reduce((sum, n) => sum + n, 0),
    dailyArrivals,
    latestDrops: inStockList.slice(0, 5).map(({ createdMs, ...item }) => item)
  };
}

async function run() {
  const results = [];
  for (const shop of SHOPS) {
    console.log(`Scanning ${shop.name}...`);
    const products = await fetchShopProducts(shop);
    const summary = analyseShop(shop, products);
    console.log(` -> ${summary.tracked} tracked, ${summary.inStock} in stock, +${summary.new7d} new (7d)`);
    results.push(summary);
  }

  const output = {
    lastUpdated: new Date().toISOString(),
    shops: results
  };

  fs.writeFileSync('shops.json', JSON.stringify(output, null, 2));
  console.log('Saved shops.json successfully!');
}

run();
