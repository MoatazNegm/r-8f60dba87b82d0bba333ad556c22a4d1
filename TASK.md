# Task: a write request without a JSON body must be refused, not crash

## Fault
When a write request has no body, or a body that is not JSON (plain text, a form), `req.body` is `undefined` and some
handlers read a field of it. The server answers 500 with an error page. Nothing is stored.

## Required
These requests, sent with `req.body` undefined, answer **400** with a JSON body `{ error, errorAr }` (an English and an Arabic
text, for example "the request has no JSON body, nothing was changed") and store nothing:

1. `POST /api/v1/<collection>` for every collection. Exception: `ledger` already answers its own 400; keep it.
2. `PUT /api/v1/<collection>/:id` on an existing record, for `orders`, `customers`, `users` and `settings`.
3. `POST /api/v1/orders/:id/items` on an existing order.
4. `PUT /api/v1/orders/:id/items/:itemId` on an existing line.

Order of refusals (important): a role or lock refusal (**403**) comes first. Whoever gets 403 for the same request with the body
`{}` must get the same 403 without a body, never 400 and never 500. This includes refusals written **below** the place where the
handler fails today (see the `users` and `userGroups` gates). A missing order, record or line answers **404** as today.

## Must not change
- Every request that has a JSON object body, `{}` included, behaves exactly as before (same status, same texts, same stored data).
- `PUT` of the other collections without a body keeps answering as today.

## Where to work (server.js)
- Change or add lines **only between the region markers** `//==== region rNN ====` / `//==== end rNN ====`. Nothing outside them
  is taken back, so define anything you need inside a region (a value defined at the top of region r01, above the first function,
  is visible to all regions).
- Lines `[block n]` stand for code that is not shown. Keep each of them exactly once, unchanged, in the same order.
- The code that is not shown **reads fields of `req.body` directly**. So when a request reaches a `[block n]` line, `req.body` must
  be an object, or the request must already have been answered. A `?.` on the visible lines alone is not enough.
- Do not use names from `lib/helpers.js` that the handlers do not already use (for example `hidden`); they exist only here.

## How it is measured
`node --test` passes, plus further tests of the rules above (every route, body missing, roles `admin`, `other`, `sales` on a record
whose status is `LOCKED`, and unchanged behaviour with a JSON body). In the stand-ins `send(..)` without `body` is a request
without a JSON body.
