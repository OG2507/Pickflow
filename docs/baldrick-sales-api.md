# Baldrick sales feed

`POST /api/baldrick/sales` — read-only, server-to-server. Header
`x-commerce84-api-key: <BALDRICK_API_SECRET>` (the same key Baldrick uses for
the stock feed, see `commerce84-stock-api.md`).

Request: `{ "from": "2026-01", "to": "2026-03" }` (UK months, both included).

Response: `{ source, observedAt, from, to, lines }`. Each line is one product in
one month on one channel: `month`, `pickflow_sku`, `name`, `channel`, `orders`,
`units` (single units), `recognised` (false when the SKU matches no product).

Never add customer details, addresses or order numbers to this feed.

Cancelled orders are left out. So are backorder child orders, because the
original order keeps its full quantity.
