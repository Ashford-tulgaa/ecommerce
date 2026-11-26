# Ashford Tech Store

A tech-store e-commerce demo featuring Apple, Samsung, and Microsoft products. The frontend (HTML, CSS, and vanilla JavaScript) is in `frontend/`, the Express REST API is in `backend/`, and SQLite data access/schema is in `database/`.

## Run locally

1. Install Node.js 22 or newer.
2. From the project root, run `npm.cmd install`.
3. Run `npm.cmd run start:backend` to start the app at [http://localhost:3000](http://localhost:3000). Express serves the frontend while the frontend, backend, and database code remain in separate folders.

The SQLite database is created at `database/store.sqlite` on the first API start. The 21-product catalogue is seeded automatically; the products, prices, and 15% seasonal discount are demo data. Set `SESSION_SECRET` to a long, random value before deployment; production startup requires it, and `NODE_ENV=production` enables secure session cookies when served over HTTPS.

## Features

- Product catalogue loaded from SQLite, with products grouped by brand.
- Open a product-details modal to view product-specific specifications and manufacturer sources, add it to the basket, or buy it now.
- Product-specific Commons photos, with creator and licence credits kept in the image-credit section.
- Black Friday and Christmas sale: 15% off all products, reflected in basket totals and saved order prices.
- Add products to a session basket, adjust quantities, or remove items.
- Register and sign in; passwords are stored as bcrypt hashes.
- Enter delivery details and place a simulated order.
- Responsive layout built with vanilla JavaScript and CSS.

## How the parts work together

1. Your browser opens `frontend/index.html` and loads its CSS and JavaScript.
2. `frontend/app.js` asks the server for products and builds the product cards.
3. The Express code in `backend/server.js` handles those requests and reads or writes data through the database module.
4. `database/index.js` stores products, product specifications, original and sale prices, accounts, and orders in SQLite.

In short: the browser displays the shop, the backend handles the rules, and SQLite remembers products, accounts, and orders. The current basket is kept in the browser's server session.

## API

- `GET /api/products` — retrieve the catalogue from SQLite.
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` — account/session operations.
- `GET /api/me` — current signed-in user.
- `GET /api/cart`, `POST /api/cart`, `PATCH /api/cart/:productId`, `DELETE /api/cart/:productId` — session basket operations.
- `POST /api/checkout` — save an order and its line items (sign-in required).

## Project layout

- `frontend/` — HTML, CSS, and vanilla JavaScript storefront, served by Express.
- `backend/` — Express API, authentication, sessions and checkout.
- `database/` — SQLite schema, seed products and database connection, installed as a backend workspace dependency.
