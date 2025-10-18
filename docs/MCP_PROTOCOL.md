# MCP Protocol (JSON over stdio)

Request (one line per request):

```
{"id":"<string>","method":"<string>","params":{...}}
```

Response:

```
{"id":"<string>","result":{...}}
```

or

```
{"id":"<string>","error":{"message":"..."}}
```

Supported methods:

- `health`

  - params: none
  - result: `{ ok: true }`

- `place_order`

  - params: `{ exchange, tradingsymbol, transaction_type, quantity, order_type, product, validity, price? }`
  - defaults: `exchange=NSE`, `order_type=MARKET`, `product=CNC`, `validity=DAY`
  - result: Kite order response

- `cancel_order`

  - params: `{ order_id }`
  - result: Kite cancel response

- `get_orders`

  - params: none

- `get_holdings`
  - params: none
  - result: Kite holdings response (equity holdings)
