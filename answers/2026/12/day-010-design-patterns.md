# Day 010 · Adapter pattern: converting vendor interfaces

3/4 correct

### 1. ✅ `A`

What is the main job of an Adapter?

- **A.** Convert one interface into another interface
- **B.** Add new behavior to an existing object
- **C.** Hide a complex subsystem behind one simple class
- **D.** Create objects without naming their exact classes

Answer: `A`

An Adapter makes an incompatible class fit the interface your code expects. For example, it turns a vendor's makePayment call into your pay method.

### 2. ✅ `C`

Why should the adapter return your own types instead of the vendor's types?

For example, `PaymentResult` instead of `AcmeResponse`.

- **A.** It makes the adapter easier to test with a fake
- **B.** Java does not allow returning classes from other libraries
- **C.** So your client code depends only on your interface, not the vendor
- **D.** Vendor types are always slower to run

Answer: `C`

If the vendor type leaks out, clients depend on the vendor again. Returning your own types keeps the vendor hidden behind the adapter.

### 3. ✅ `throw`

Inside an adapter, a vendor exception must become your own exception. Fill the gap:

```java
try {
    client.makePayment(orderId, cents, currency);
} catch (VendorTimeoutException e) {
    ____ new PaymentFailedException(e);
}
```

Answer: `throw`

The keyword throw sends an exception up the call stack. Mapping vendor errors to domain exceptions keeps vendor types out of your services.

### 4. ⏭️ Skipped

Explain in 2–3 sentences why a service should own its data. What goes wrong when two services share one database?

Answer: A service should own its data so it can change its tables without breaking others. If two services share one database, a change for one service can break the other. Other services should ask the owner through its API instead.


