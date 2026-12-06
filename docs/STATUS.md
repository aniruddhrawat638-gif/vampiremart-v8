# Status (nothing has been executed: lint, tests and build have NOT been run)
| Feature | Implementation status | Test status | Remaining issues |
|---|---|---|---|
| Storefront (home, catalogue, product, cart, checkout, order status, status pages, legal, FAQ, 404) | Implemented but untested | Not run | No breadcrumbs, category filter, mobile menu; no logo uploaded |
| Gothic styling | Partially implemented | Not run | Needs visual review with real photos/logo |
| Admin products | Partially implemented | Not run | No image upload (URLs only), no hard delete (archive only) |
| Admin inventory (quantity/unique/manual, CSV preview import, movements) | Implemented but untested | Not run | No Excel import |
| Orders admin, analytics, audit log | Implemented but untested | Not run | No refund workflow, date-range reports, customer lookup page |
| Admin settings/profile/admin management | Partially implemented | Not run | Storefront settings only; no admin profile/user management UI; no slide-out nav |
| Auth, rate limiting | Implemented but untested | Not run | Rate limit is in-memory |
| Payment verification (polling, idempotency, REVIEW, expiry) | Implemented but untested | Written, not run | Needs real adapters |
| FamGateway adapter | Blocked by external requirement | n/a | Official API docs needed |
| ATLOS adapter | Blocked by external requirement | n/a | Official API docs needed |
| Delivery of unique codes to customer | Implemented but untested | Not run | Order lookup is number+email only |
| Discord DM notification | Implemented but untested | Not run | Needs bot setup; real test |
| Polling scheduler | Partially implemented | n/a | Instructions in docs/DEPLOYMENT.md; you must configure it |
| Automated tests | Implemented but untested | Not run | Run `npm test` |

## v8 update
| ATLOS adapter | Implemented but untested (code written from official docs; mocked-fetch unit tests written, not executed) | Not run | See docs/ATLOS.md assumptions; needs live sandbox test |
| FamGateway adapter | Blocked by external requirement | n/a | Only a Python SDK README was found; no REST endpoint/auth docs. Send the official REST docs |
| Refund tracking (status only) | Implemented but untested | Not run | Does not call any provider refund API |
| Category filter | Implemented but untested | Not run | |
| Excel import, image upload, customer lookup page, admin profile/nav, mobile menu, logo | Not implemented | n/a | Logo needs your asset file |
