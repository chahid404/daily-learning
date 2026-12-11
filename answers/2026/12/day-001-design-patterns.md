# Day 001 · Build a query string with optional parameters

## Question

Implement the static method `buildQuery` in class `QueryBuilder`. It takes a `path` and a `Map<String, String>` of parameters, and returns the path followed by a query string.

Rules:
- Skip entries whose value is `null`.
- Sort the remaining keys alphabetically.
- Join entries as `key=value` with `&`, and start the query with `?`.
- If no entries remain, return the path unchanged.
- Only `java.util.*` and `java.util.stream.*` may be imported.

Example: `buildQuery("/orders", {sort=date, coupon=null, customer=u7})` returns `/orders?customer=u7&sort=date`.

## Answer

[src/main/java/daily/day001/QueryBuilder.java](../../../src/main/java/daily/day001/QueryBuilder.java)
