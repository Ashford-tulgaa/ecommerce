const path = require("node:path");
const fs = require("node:fs");
const Database = require("better-sqlite3");

const saleDiscountPercent = 15;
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
    sale_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (sale_price_cents >= 0),
    image_url TEXT NOT NULL,
    badge TEXT,
    image_author TEXT NOT NULL DEFAULT 'Unknown',
    image_license TEXT NOT NULL DEFAULT 'CC BY-SA 4.0',
    image_license_url TEXT NOT NULL DEFAULT 'https://creativecommons.org/licenses/by-sa/4.0/',
    image_source_url TEXT NOT NULL DEFAULT 'https://commons.wikimedia.org/',
    specifications_json TEXT NOT NULL DEFAULT '[]',
    specification_source_url TEXT NOT NULL DEFAULT ''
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

// Add product details and sale pricing to databases created by older versions.
const productColumns = new Set(db.pragma("table_info(products)").map((column) => column.name));
const productMetadataColumns = [
  ["image_author", "TEXT NOT NULL DEFAULT 'Unknown'"],
  ["image_license", "TEXT NOT NULL DEFAULT 'CC BY-SA 4.0'"],
  ["image_license_url", "TEXT NOT NULL DEFAULT 'https://creativecommons.org/licenses/by-sa/4.0/'"],
  ["image_source_url", "TEXT NOT NULL DEFAULT 'https://commons.wikimedia.org/'"],
  ["sale_price_cents", "INTEGER NOT NULL DEFAULT 0 CHECK (sale_price_cents >= 0)"],
  ["specifications_json", "TEXT NOT NULL DEFAULT '[]'"],
  ["specification_source_url", "TEXT NOT NULL DEFAULT ''"]
];
productMetadataColumns.forEach(([name, definition]) => {
  if (!productColumns.has(name)) db.exec(`ALTER TABLE products ADD COLUMN ${name} ${definition}`);
});
db.exec("UPDATE products SET sale_price_cents = price_cents WHERE sale_price_cents = 0");

// These sample products are inserted when the shop first starts.
const seedProducts = [
  {
    name: "iPhone 17 Pro",
    category: "Smartphone",
    description: "Pro camera system, brilliant display and all-day performance.",
    specifications: [
      { label: "Display", value: "6.3-inch Super Retina XDR OLED with ProMotion up to 120Hz" },
      { label: "Chip", value: "Apple A19 Pro" },
      { label: "Rear cameras", value: "48MP Fusion Main, 48MP Ultra Wide and 48MP Telephoto" },
      { label: "Storage", value: "256GB, 512GB or 1TB" }
    ],
    specificationSourceUrl: "https://support.apple.com/en-us/125090",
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
    specifications: [
      { label: "Display", value: "6.3-inch Super Retina XDR OLED with ProMotion up to 120Hz" },
      { label: "Chip", value: "Apple A19" },
      { label: "Rear cameras", value: "48MP Fusion Main and 48MP Fusion Ultra Wide" },
      { label: "Storage", value: "256GB or 512GB" }
    ],
    specificationSourceUrl: "https://support.apple.com/en-us/125089",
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
    specifications: [
      { label: "Display", value: "13.6-inch Liquid Retina, up to 500 nits" },
      { label: "Chip", value: "Apple M4 with a 10-core CPU and up to 10-core GPU" },
      { label: "Camera", value: "12MP Center Stage camera" },
      { label: "Battery", value: "Up to 18 hours of video streaming" }
    ],
    specificationSourceUrl: "https://support.apple.com/en-us/122209",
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
    specifications: [
      { label: "Display", value: "16.2-inch Liquid Retina XDR display" },
      { label: "Chip", value: "Apple M4 Pro with a 14-core CPU and 20-core GPU" },
      { label: "Connections", value: "Thunderbolt 5, HDMI, SDXC, MagSafe 3 and headphone jack" },
      { label: "Battery", value: "Up to 24 hours of video streaming" }
    ],
    specificationSourceUrl: "https://support.apple.com/en-us/121554",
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
    specifications: [
      { label: "Display", value: "11-inch Liquid Retina display" },
      { label: "Chip", value: "Apple M3" },
      { label: "Cameras", value: "12MP rear camera and 12MP landscape front camera" },
      { label: "Accessories", value: "Supports Apple Pencil Pro and Magic Keyboard" }
    ],
    specificationSourceUrl: "https://support.apple.com/en-us/122241",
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
    specifications: [
      { label: "Case sizes", value: "42mm or 46mm aluminum or titanium" },
      { label: "Display", value: "Always-On Retina LTPO3 OLED, up to 2,000 nits" },
      { label: "Health", value: "ECG, heart-rate, temperature and sleep tracking features" },
      { label: "Water resistance", value: "Rated to 50 metres; suitable for swimming" }
    ],
    specificationSourceUrl: "https://support.apple.com/en-us/121202",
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
    specifications: [
      { label: "Audio", value: "Active Noise Cancellation, Adaptive Audio and Transparency mode" },
      { label: "Chip", value: "Apple H2 headphone chip" },
      { label: "Listening time", value: "Up to 6 hours per charge with Active Noise Cancellation" },
      { label: "Charging case", value: "USB-C MagSafe case with speaker and Precision Finding" }
    ],
    specificationSourceUrl: "https://support.apple.com/en-us/111851",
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
    specifications: [
      { label: "Display", value: "6.9-inch QHD+ Dynamic AMOLED 2X, adaptive 1–120Hz" },
      { label: "Chip", value: "Snapdragon 8 Elite for Galaxy" },
      { label: "Rear cameras", value: "200MP Main, 50MP Ultra Wide, 50MP 5x Telephoto and 10MP 3x Telephoto" },
      { label: "Battery", value: "5,000mAh; built-in S Pen" }
    ],
    specificationSourceUrl: "https://www.samsung.com/uk/smartphones/galaxy-s25-ultra/specs/",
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
    specifications: [
      { label: "Display", value: "6.2-inch FHD+ Dynamic AMOLED 2X, adaptive 1–120Hz" },
      { label: "Chip", value: "Snapdragon 8 Elite for Galaxy" },
      { label: "Rear cameras", value: "50MP Main, 12MP Ultra Wide and 10MP 3x Telephoto" },
      { label: "Battery", value: "4,000mAh" }
    ],
    specificationSourceUrl: "https://www.samsung.com/uk/smartphones/galaxy-s25/specs/",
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
    specifications: [
      { label: "Main display", value: "7.6-inch QXGA+ Dynamic AMOLED 2X, up to 120Hz" },
      { label: "Cover display", value: "6.3-inch HD+ Dynamic AMOLED 2X, up to 120Hz" },
      { label: "Chip", value: "Snapdragon 8 Gen 3 for Galaxy" },
      { label: "Rear cameras", value: "50MP Main, 12MP Ultra Wide and 10MP 3x Telephoto" }
    ],
    specificationSourceUrl: "https://news.samsung.com/global/samsung-unveils-galaxy-z-fold6-and-z-flip6",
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
    specifications: [
      { label: "Main display", value: "6.7-inch FHD+ Dynamic AMOLED 2X, up to 120Hz" },
      { label: "Cover display", value: "3.4-inch Super AMOLED FlexWindow" },
      { label: "Chip", value: "Snapdragon 8 Gen 3 for Galaxy" },
      { label: "Rear cameras", value: "50MP wide and 12MP Ultra Wide" }
    ],
    specificationSourceUrl: "https://news.samsung.com/global/samsung-unveils-galaxy-z-fold6-and-z-flip6",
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
    specifications: [
      { label: "Display", value: "14.6-inch Dynamic AMOLED 2X with anti-reflection technology" },
      { label: "Chip", value: "MediaTek Dimensity 9300+" },
      { label: "Battery", value: "11,200mAh" },
      { label: "Cameras", value: "13MP and 8MP rear cameras; dual 12MP front cameras" }
    ],
    specificationSourceUrl: "https://news.samsung.com/global/samsung-unveils-galaxy-tab-s10-series-the-first-tablet-with-galaxy-ai",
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
    specifications: [
      { label: "Case", value: "47mm titanium with a 1.5-inch Super AMOLED display" },
      { label: "Chip", value: "Exynos W1000, 3nm processor" },
      { label: "Battery", value: "590mAh; up to 100 hours in power-saving mode" },
      { label: "Durability", value: "10ATM and IP68 water and dust resistance" }
    ],
    specificationSourceUrl: "https://news.samsung.com/global/samsung-expands-galaxy-wearables-portfolio-with-galaxy-watch7-and-galaxy-watch-ultra",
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
    specifications: [
      { label: "Design", value: "Open-type earbuds with 11mm dynamic speakers" },
      { label: "Audio", value: "Active Noise Cancellation and Adaptive EQ" },
      { label: "Listening time", value: "Up to 5 hours with noise cancellation enabled" },
      { label: "Charging case", value: "USB-C case; up to 24 hours total listening with noise cancellation" }
    ],
    specificationSourceUrl: "https://news.samsung.com/global/samsung-unveils-galaxy-buds3-and-buds3-pro-introducing-a-new-era-of-audio-excellence",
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
    specifications: [
      { label: "Display", value: "13.8-inch or 15-inch PixelSense Flow touchscreen, up to 120Hz" },
      { label: "Processor", value: "Snapdragon X Plus or Snapdragon X Elite, depending on configuration" },
      { label: "Memory and storage", value: "Configuration varies by model" },
      { label: "Connections", value: "USB-C with USB4, USB-A, Surface Connect and 3.5mm headphone jack" }
    ],
    specificationSourceUrl: "https://news.microsoft.com/source/2024/05/20/introducing-copilot-pcs/",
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
    specifications: [
      { label: "Display", value: "13-inch PixelSense Flow touchscreen, up to 120Hz" },
      { label: "Processor", value: "Snapdragon X Plus or Snapdragon X Elite, depending on configuration" },
      { label: "Display options", value: "LCD or OLED, depending on model" },
      { label: "Connections", value: "Two USB-C USB4 ports and Surface Connect; keyboard sold separately" }
    ],
    specificationSourceUrl: "https://news.microsoft.com/source/2024/05/20/introducing-copilot-pcs/",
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
    specifications: [
      { label: "Display", value: "14.4-inch PixelSense Flow touchscreen, 2400 × 1600, up to 120Hz" },
      { label: "Design", value: "Hinged display moves between laptop, stage and studio positions" },
      { label: "Input", value: "Touchscreen with support for Surface Pen" },
      { label: "Configuration", value: "Processor and graphics depend on the generation and model" }
    ],
    specificationSourceUrl: "",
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
    specifications: [
      { label: "Performance", value: "12 teraflops GPU with a custom AMD Zen 2 CPU" },
      { label: "Gaming", value: "Designed for 4K gaming at up to 120 frames per second" },
      { label: "Storage", value: "1TB custom NVMe SSD" },
      { label: "Disc drive", value: "4K UHD Blu-ray optical drive" }
    ],
    specificationSourceUrl: "https://www.xbox.com/en-US/consoles/xbox-series-x",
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
    specifications: [
      { label: "Performance", value: "Custom AMD Zen 2 CPU and RDNA 2 GPU" },
      { label: "Gaming", value: "Designed for digital gaming at up to 1440p and 120 frames per second" },
      { label: "Storage", value: "Available with 512GB or 1TB custom NVMe SSD, depending on edition" },
      { label: "Disc drive", value: "All-digital console; no optical disc drive" }
    ],
    specificationSourceUrl: "https://www.xbox.com/en-US/consoles/xbox-series-s",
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
    specifications: [
      { label: "Compatibility", value: "Xbox Series X|S, Xbox One, Windows PCs, iOS and Android" },
      { label: "Controls", value: "Hybrid D-pad, textured triggers and a dedicated Share button" },
      { label: "Connectivity", value: "Xbox Wireless and Bluetooth; USB-C wired connection" },
      { label: "Power", value: "Two AA batteries or a compatible rechargeable battery pack" }
    ],
    specificationSourceUrl: "https://www.xbox.com/en-US/accessories/controllers/xbox-wireless-controller",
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
    specifications: [
      { label: "Design", value: "Curved for use; snaps flat for storage and travel" },
      { label: "Connection", value: "Bluetooth 4.0 wireless" },
      { label: "Controls", value: "Full scroll plane supports vertical and horizontal scrolling" },
      { label: "Compatibility", value: "Windows 10 or later; Bluetooth 4.0 or later required" }
    ],
    specificationSourceUrl: "https://www.microsoft.com/en-us/d/microsoft-arc-mouse/8mkc6j7j",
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
      name, category, description, price_cents, sale_price_cents, image_url, badge,
      image_author, image_license, image_license_url, image_source_url,
      specifications_json, specification_source_url
    )
    VALUES (
      @name, @category, @description, @priceCents, @salePriceCents, @imageUrl, @badge,
      @imageAuthor, @imageLicense, @imageLicenseUrl, @imageSourceUrl,
      @specificationsJson, @specificationSourceUrl
    )
  `);
const updateProduct = db.prepare(`
  UPDATE products
  SET name = @name, category = @category, description = @description,
      price_cents = @priceCents, sale_price_cents = @salePriceCents,
      image_url = @imageUrl, badge = @badge,
      image_author = @imageAuthor, image_license = @imageLicense,
      image_license_url = @imageLicenseUrl, image_source_url = @imageSourceUrl,
      specifications_json = @specificationsJson,
      specification_source_url = @specificationSourceUrl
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
const productParameters = (product) => {
  const { specifications, ...fields } = product;
  return {
    ...fields,
    salePriceCents: Math.round(fields.priceCents * (100 - saleDiscountPercent) / 100),
    specificationsJson: JSON.stringify(specifications)
  };
};
// Refresh image links and credits on existing records, while keeping their product IDs.
db.transaction(() => {
  oldProducts.all(...oldSeedNames).forEach((row, index) => {
    if (seedProducts[index]) updateProduct.run({ ...productParameters(seedProducts[index]), id: row.id });
  });

  renamedProducts.forEach(([oldName, newName]) => {
    const oldProduct = productByName.get(oldName);
    if (oldProduct && !productByName.get(newName)) renameProduct.run(newName, oldProduct.id);
  });

  const existingProducts = new Map(productsByName.all().map((product) => [product.name, product.id]));
  seedProducts.forEach((product) => {
    const existingId = existingProducts.get(product.name);
    if (existingId) {
      updateProduct.run({ ...productParameters(product), id: existingId });
    } else {
      const result = insertProduct.run(productParameters(product));
      existingProducts.set(product.name, result.lastInsertRowid);
    }
  });
})();

module.exports = db;
