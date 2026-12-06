# ATLOS adapter (src/lib/payments/atlos.ts)
Sources (official docs): https://atlos.io/docs/api/overview, /docs/api/invoice/create, /docs/api/payment/create, /docs/api/payment/get, /docs/api/asset/list.
Flow: Asset/List (validates asset+network, gets decimals) -> Invoice/Create (OrderId = our order id) -> Payment/Create -> customer sends crypto to the shown address -> our poller calls Payment/Get. No postbacks/webhooks.
Auth: `ApiSecret` header = ATLOS_API_KEY. Needs ATLOS_MERCHANT_ID.
Status map (docs): 0 PENDING, 10 PROCESSING, 100 PAID, 55 FAILED, 59 EXPIRED. Unknown values throw (never guessed).
**Unverified assumptions:** JSON request bodies; raw-object responses; INR accepted as OrderCurrency (if not, checkout fails closed with a provider error); how ATLOS treats under/overpayment before returning Status 100 (docs silent); polling rate limits (docs silent: set PAYMENT_POLL_MIN_INTERVAL_SECONDS conservatively and ask ATLOS support).
**Verification limits:** Payment/Get returns no order or fiat fields, so we check payment id, asset, network, crypto amount and recipient address against values stored at creation. Order binding is our stored paymentId->order link.
**Not done:** Invoice/Cancel on our local expiry (late payments after local EXPIRED are not polled); live sandbox test.
