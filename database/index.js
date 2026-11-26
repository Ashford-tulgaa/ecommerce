const path = require("node:path");
const fs = require("node:fs");
const Database = require("better-sqlite3");

const databasePath = path.join(__dirname, "store.sqlite");
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

// better-sqlite3 stores the shop's data in this local SQLite file.
const db = new Database(databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Create the tables the app needs the first time it starts.
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    image_url TEXT NOT NULL,
    badge TEXT,
    image_author TEXT NOT NULL DEFAULT 'Unknown',
    image_license TEXT NOT NULL DEFAULT 'CC BY-SA 4.0',
    image_license_url TEXT NOT NULL DEFAULT 'https://creativecommons.org/licenses/by-sa/4.0/',
    image_source_url TEXT NOT NULL DEFAULT 'https://commons.wikimedia.org/'
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    customer_name TEXT NOT NULL,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    total_cents INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id),
    product_name TEXT NOT NULL,
    unit_price_cents INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0)
  );
`);

// Add image-credit fields to databases created before the product photos were updated.
const productColumns = new Set(db.pragma("table_info(products)").map((column) => column.name));
const imageColumns = [
  ["image_author", "TEXT NOT NULL DEFAULT 'Unknown'"],
  ["image_license", "TEXT NOT NULL DEFAULT 'CC BY-SA 4.0'"],
  ["image_license_url", "TEXT NOT NULL DEFAULT 'https://creativecommons.org/licenses/by-sa/4.0/'"],
  ["image_source_url", "TEXT NOT NULL DEFAULT 'https://commons.wikimedia.org/'"]
];
imageColumns.forEach(([name, definition]) => {
  if (!productColumns.has(name)) db.exec(`ALTER TABLE products ADD COLUMN ${name} ${definition}`);
});

// These sample products are inserted when the shop first starts.
const seedProducts = [
  {
    name: "iPhone 17 Pro",
    category: "Smartphone",
    description: "Pro camera system, brilliant display and all-day performance.",
    priceCents: 109900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/IPhone_17_Pro_%282025-12-28%29.jpg/960px-IPhone_17_Pro_%282025-12-28%29.jpg",
    badge: "Apple",
    imageAuthor: "Olgierd Rudak",
    imageLicense: "CC0 1.0",
    imageLicenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:IPhone_17_Pro_(2025-12-28).jpg"
  },
  {
    name: "iPhone 17",
    category: "Smartphone",
    description: "A powerful everyday phone with a bright, immersive display.",
    priceCents: 79900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/White_iPhone_17.jpg/960px-White_iPhone_17.jpg",
    badge: "Apple",
    imageAuthor: "Ahmad Ali Karim",
    imageLicense: "CC0 1.0",
    imageLicenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:White_iPhone_17.jpg"
  },
  {
    name: "MacBook Air 13″ M4",
    category: "Laptop",
    description: "A remarkably light laptop with fast, efficient M4 performance.",
    priceCents: 99900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/MacBook_Air_%2813-inch%2C_M4%2C_Silver%29.jpg/960px-MacBook_Air_%2813-inch%2C_M4%2C_Silver%29.jpg",
    badge: "Apple",
    imageAuthor: "AzureSaturn",
    imageLicense: "CC0 1.0",
    imageLicenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:MacBook_Air_(13-inch,_M4,_Silver).jpg"
  },
  {
    name: "MacBook Pro 16″ M4 Pro",
    category: "Laptop",
    description: "A 16-inch pro laptop for demanding creative and technical work.",
    priceCents: 249900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/MacBook_Pro_%2816-inch%2C_M4_Pro%2C_Silver%29.jpg/960px-MacBook_Pro_%2816-inch%2C_M4_Pro%2C_Silver%29.jpg",
    badge: "Apple",
    imageAuthor: "AzureSaturn",
    imageLicense: "CC0 1.0",
    imageLicenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:MacBook_Pro_(16-inch,_M4_Pro,_Silver).jpg"
  },
  {
    name: "iPad Air 11″ M3",
    category: "Tablet",
    description: "A versatile, lightweight tablet for notes, art and entertainment.",
    priceCents: 59900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/IPad_Air_11-inch_%28M3%29.jpg/960px-IPad_Air_11-inch_%28M3%29.jpg",
    badge: "Apple",
    imageAuthor: "茅野ふたば",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:IPad_Air_11-inch_(M3).jpg"
  },
  {
    name: "Apple Watch Series 10",
    category: "Wearable",
    description: "Health insights, activity tracking and quick connections at a glance.",
    priceCents: 39900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Apple_Watch_Series_10.png/960px-Apple_Watch_Series_10.png",
    badge: "Apple",
    imageAuthor: "KK IN HK",
    imageLicense: "Public domain",
    imageLicenseUrl: "https://commons.wikimedia.org/wiki/Commons:Public_domain",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Apple_Watch_Series_10.png"
  },
  {
    name: "AirPods Pro 2",
    category: "Audio",
    description: "Active noise cancellation and rich, detailed wireless sound.",
    priceCents: 24900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/AirPods_Pro_%282nd_generation%29.jpg/960px-AirPods_Pro_%282nd_generation%29.jpg",
    badge: "Apple",
    imageAuthor: "Hajoon0102",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:AirPods_Pro_(2nd_generation).jpg"
  },
  {
    name: "Galaxy S25 Ultra",
    category: "Smartphone",
    description: "A premium Galaxy phone with an advanced camera and S Pen.",
    priceCents: 129900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Samsung_Galaxy_S25_Ultra.jpg/960px-Samsung_Galaxy_S25_Ultra.jpg",
    badge: "Samsung",
    imageAuthor: "Jakub CA",
    imageLicense: "CC BY 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_S25_Ultra.jpg"
  },
  {
    name: "Galaxy S25",
    category: "Smartphone",
    description: "Flagship speed and Galaxy AI features in a compact design.",
    priceCents: 79900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Galaxy_S25_Black.png/500px-Galaxy_S25_Black.png",
    badge: "Samsung",
    imageAuthor: "Mandy Harper",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Galaxy_S25_Black.png"
  },
  {
    name: "Galaxy Z Fold6",
    category: "Foldable phone",
    description: "A pocketable phone that unfolds into a spacious multitasking screen.",
    priceCents: 189900,
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/0/0c/Samsung_Galaxy_Z_Fold6.png",
    badge: "Samsung",
    imageAuthor: "Mandy Harper",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Z_Fold6.png"
  },
  {
    name: "Galaxy Z Flip6",
    category: "Foldable phone",
    description: "A pocket-friendly foldable with a flexible cover display.",
    priceCents: 109900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Samsung_Galaxy_Z_Flip_6.jpg/960px-Samsung_Galaxy_Z_Flip_6.jpg",
    badge: "Samsung",
    imageAuthor: "Miyako Fujimiya",
    imageLicense: "CC BY 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Z_Flip_6.jpg"
  },
  {
    name: "Galaxy Tab S10 Ultra",
    category: "Tablet",
    description: "A large AMOLED tablet with S Pen for work and creative flow.",
    priceCents: 119900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Tab_S10_Ultra_frontal_image.png/500px-Tab_S10_Ultra_frontal_image.png",
    badge: "Samsung",
    imageAuthor: "Hinothi1",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Tab_S10_Ultra_frontal_image.png"
  },
  {
    name: "Galaxy Watch Ultra",
    category: "Wearable",
    description: "Durable fitness tracking and navigation for outdoor adventures.",
    priceCents: 64900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Galaxy_Watch_Ultra.jpg/960px-Galaxy_Watch_Ultra.jpg",
    badge: "Samsung",
    imageAuthor: "Kyu3a",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Galaxy_Watch_Ultra.jpg"
  },
  {
    name: "Galaxy Buds3",
    category: "Audio",
    description: "Open-fit wireless earbuds with clear sound and a compact charging case.",
    priceCents: 17900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Samsung_Galaxy_Z_Flip_6_and_Buds3.jpg/960px-Samsung_Galaxy_Z_Flip_6_and_Buds3.jpg",
    badge: "Samsung",
    imageAuthor: "ScribblingGeek",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Z_Flip_6_and_Buds3.jpg"
  },
  {
    name: "Surface Laptop 7",
    category: "Laptop",
    description: "A refined Copilot+ PC with a vivid touchscreen and all-day battery.",
    priceCents: 99900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Microsoft_Surface_Laptop_7.jpg/960px-Microsoft_Surface_Laptop_7.jpg",
    badge: "Microsoft",
    imageAuthor: "StrangeApparition2011",
    imageLicense: "CC0 1.0",
    imageLicenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Microsoft_Surface_Laptop_7.jpg"
  },
  {
    name: "Surface Pro 11",
    category: "2-in-1 computer",
    description: "A flexible 2-in-1 Copilot+ PC for tablet freedom and laptop work.",
    priceCents: 99900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/Surface_Pro_11_-_2.jpg/960px-Surface_Pro_11_-_2.jpg",
    badge: "Microsoft",
    imageAuthor: "Kyu3a",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Surface_Pro_11_-_2.jpg"
  },
  {
    name: "Surface Laptop Studio",
    category: "Laptop",
    description: "A powerful creative workstation with a versatile touchscreen.",
    priceCents: 199900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Surface_Laptop_Studio_-_2.jpg/960px-Surface_Laptop_Studio_-_2.jpg",
    badge: "Microsoft",
    imageAuthor: "KKPCW",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Surface_Laptop_Studio_-_2.jpg"
  },
  {
    name: "Xbox Series X",
    category: "Gaming",
    description: "Fast-loading 4K gaming with a deep library of Xbox titles.",
    priceCents: 49900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Xbox_Series_X_2.jpg/960px-Xbox_Series_X_2.jpg",
    badge: "Microsoft",
    imageAuthor: "Der. Bellemer",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Xbox_Series_X_2.jpg"
  },
  {
    name: "Xbox Series S",
    category: "Gaming",
    description: "All-digital next-gen gaming in a compact console.",
    priceCents: 29900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/54/Xbox_Series_S_with_controller.jpg/960px-Xbox_Series_S_with_controller.jpg",
    badge: "Microsoft",
    imageAuthor: "AsmodeanUnderscore",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Xbox_Series_S_with_controller.jpg"
  },
  {
    name: "Xbox Series X Wireless Controller",
    category: "Gaming accessory",
    description: "A comfortable Series X wireless controller for Xbox and compatible PCs.",
    priceCents: 6400,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Xbox_Wireless_Controllers_%28Xbox_Series_X_Blue_Controller%2C_Xbox_One_X_Black_Controller%29.jpg/960px-Xbox_Wireless_Controllers_%28Xbox_Series_X_Blue_Controller%2C_Xbox_One_X_Black_Controller%29.jpg",
    badge: "Microsoft",
    imageAuthor: "AlexZade",
    imageLicense: "CC BY-SA 4.0",
    imageLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:Xbox_Wireless_Controllers_(Xbox_Series_X_Blue_Controller,_Xbox_One_X_Black_Controller).jpg"
  },
  {
    name: "Microsoft Arc Mouse",
    category: "Computer accessory",
    description: "A travel-ready Bluetooth mouse that snaps flat for storage.",
    priceCents: 7900,
    imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/MS-Arc-Mouse.jpg/960px-MS-Arc-Mouse.jpg",
    badge: "Microsoft",
    imageAuthor: "Evan-Amos",
    imageLicense: "Public domain",
    imageLicenseUrl: "https://commons.wikimedia.org/wiki/Commons:Public_domain",
    imageSourceUrl: "https://commons.wikimedia.org/wiki/File:MS-Arc-Mouse.jpg"
  }
];

// Replace the earlier homeware demo products with the first six tech products.
const oldSeedNames = [
  "Everyday Ceramic Mug",
  "Soft Form Throw",
  "Daily Carry Tote",
  "Sunday Glass Set",
  "Quiet Hours Candle",
  "Field Notes Journal"
];
const insertProduct = db.prepare(`
    INSERT INTO products (
      name, category, description, price_cents, image_url, badge,
      image_author, image_license, image_license_url, image_source_url
    )
    VALUES (
      @name, @category, @description, @priceCents, @imageUrl, @badge,
      @imageAuthor, @imageLicense, @imageLicenseUrl, @imageSourceUrl
    )
  `);
const updateProduct = db.prepare(`
  UPDATE products
  SET name = @name, category = @category, description = @description,
      price_cents = @priceCents, image_url = @imageUrl, badge = @badge,
      image_author = @imageAuthor, image_license = @imageLicense,
      image_license_url = @imageLicenseUrl, image_source_url = @imageSourceUrl
  WHERE id = @id
`);
const productsByName = db.prepare("SELECT id, name FROM products");
const productByName = db.prepare("SELECT id FROM products WHERE name = ?");
const renameProduct = db.prepare("UPDATE products SET name = ? WHERE id = ?");
const oldProducts = db.prepare(`
  SELECT id FROM products WHERE name IN (${oldSeedNames.map(() => "?").join(",")}) ORDER BY id
`);
const renamedProducts = [
  ["MacBook Pro 14″ M4", "MacBook Pro 16″ M4 Pro"],
  ["Galaxy Buds3 Pro", "Galaxy Buds3"],
  ["Surface Laptop Studio 2", "Surface Laptop Studio"],
  ["Xbox Series S 1TB", "Xbox Series S"],
  ["Xbox Wireless Controller", "Xbox Series X Wireless Controller"],
  ["Surface Arc Mouse", "Microsoft Arc Mouse"]
];
// Refresh image links and credits on existing records, while keeping their product IDs.
db.transaction(() => {
  oldProducts.all(...oldSeedNames).forEach((row, index) => {
    if (seedProducts[index]) updateProduct.run({ ...seedProducts[index], id: row.id });
  });

  renamedProducts.forEach(([oldName, newName]) => {
    const oldProduct = productByName.get(oldName);
    if (oldProduct && !productByName.get(newName)) renameProduct.run(newName, oldProduct.id);
  });

  const existingProducts = new Map(productsByName.all().map((product) => [product.name, product.id]));
  seedProducts.forEach((product) => {
    const existingId = existingProducts.get(product.name);
    if (existingId) {
      updateProduct.run({ ...product, id: existingId });
    } else {
      const result = insertProduct.run(product);
      existingProducts.set(product.name, result.lastInsertRowid);
    }
  });
})();

module.exports = db;
