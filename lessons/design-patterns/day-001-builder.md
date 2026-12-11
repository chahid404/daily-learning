## Why it matters

Objects with many fields get hard to construct. You have seen this:

```java
new Order("A-1", "user-7", null, null, 3, true, false, "EUR", null);
```

Which `null` is the coupon? Which `true` is `giftWrap`? The compiler cannot help you. Reviewers cannot either.

Builder solves three real problems:

- **Telescoping constructors.** Five overloads that differ by one argument each.
- **Invalid objects.** Half-built instances leak out through setters.
- **Mutability.** You want an immutable object, but it has 12 fields.

In backend code you meet Builder everywhere: `HttpRequest.newBuilder()`, `ProblemDetail`, `ResponseEntity.ok()`, Lombok `@Builder`, test data factories, and DTOs for events and APIs.

## Core idea

**Separate how an object is built from the object itself.**

A `Builder` collects values step by step. A final `build()` call validates them and creates the real object. The product is usually immutable.

Key points:

- Named steps replace positional arguments.
- Optional fields get defaults.
- Validation happens once, in `build()`.
- The product has no setters.

Use Builder when you have **many optional parameters** or **invariants across fields**. Do not use it for a class with two required fields. A constructor or a `record` is better there.

## How it works

Roles in the classic (Effective Java style) Builder:

- **Product**: the immutable object (`Order`).
- **Builder**: a static nested class holding mutable state.
- **Fluent methods**: each sets a field and returns `this`.
- **`build()`**: checks invariants, calls the private constructor of the product.

![Diagram 1](img/day-001-builder-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
classDiagram
    class Order {
        -String id
        -String customerId
        -List~Item~ items
        -String currency
        -String coupon
        -boolean giftWrap
        +builder(id, customerId) Builder
        +getId() String
        +getItems() List~Item~
    }
    class Builder {
        -String id
        -String customerId
        -List~Item~ items
        -String currency
        -String coupon
        -boolean giftWrap
        +item(Item) Builder
        +currency(String) Builder
        +coupon(String) Builder
        +giftWrap(boolean) Builder
        +build() Order
    }
    class Item {
        +sku String
        +qty int
    }
    Order ..> Builder : created by
    Builder ..> Order : build()
    Order o-- Item
```

</details>

Flow of a call:

1. Caller gets a builder, passing **required** fields up front.
2. Caller chains optional setters.
3. `build()` validates and copies mutable state (like lists) into the product.
4. The caller receives an immutable `Order`.

A related variant is the **Director**, a class that knows a standard recipe ("a standard express order"). It is rare in modern Java. A static factory method on the product does the same job.

## Java / Spring example

An immutable `Order` with required fields in the builder constructor, optional fields with defaults, and validation in `build()`.

```java
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

public final class Order {

    public record Item(String sku, int qty) {
        public Item {
            Objects.requireNonNull(sku, "sku");
            if (qty <= 0) throw new IllegalArgumentException("qty must be > 0");
        }
    }

    private final String id;
    private final String customerId;
    private final List<Item> items;
    private final String currency;
    private final String coupon;      // optional, may be null
    private final boolean giftWrap;

    private Order(Builder b) {
        this.id = b.id;
        this.customerId = b.customerId;
        this.items = List.copyOf(b.items);   // defensive copy, immutable
        this.currency = b.currency;
        this.coupon = b.coupon;
        this.giftWrap = b.giftWrap;
    }

    public static Builder builder(String id, String customerId) {
        return new Builder(id, customerId);
    }

    public String id() { return id; }
    public String customerId() { return customerId; }
    public List<Item> items() { return items; }
    public String currency() { return currency; }
    public String coupon() { return coupon; }
    public boolean giftWrap() { return giftWrap; }

    public static final class Builder {
        private final String id;
        private final String customerId;
        private final List<Item> items = new ArrayList<>();
        private String currency = "EUR";   // default
        private String coupon;
        private boolean giftWrap;

        private Builder(String id, String customerId) {
            this.id = Objects.requireNonNull(id, "id");
            this.customerId = Objects.requireNonNull(customerId, "customerId");
        }

        public Builder item(String sku, int qty) {
            this.items.add(new Item(sku, qty));
            return this;
        }

        public Builder currency(String currency) {
            this.currency = Objects.requireNonNull(currency, "currency");
            return this;
        }

        public Builder coupon(String coupon) {
            this.coupon = coupon;
            return this;
        }

        public Builder giftWrap(boolean giftWrap) {
            this.giftWrap = giftWrap;
            return this;
        }

        public Order build() {
            if (items.isEmpty()) {
                throw new IllegalStateException("order needs at least one item");
            }
            if (giftWrap && coupon != null && coupon.startsWith("FREESHIP")) {
                throw new IllegalStateException("cross-field rule violated");
            }
            return new Order(this);
        }
    }
}
```

Usage in a Spring service:

```java
@Service
public class CheckoutService {

    private final OrderRepository repository;

    public CheckoutService(OrderRepository repository) {
        this.repository = repository;
    }

    public Order checkout(CheckoutRequest req) {
        Order.Builder b = Order.builder(UUID.randomUUID().toString(), req.customerId())
                .currency(req.currency() != null ? req.currency() : "EUR")
                .giftWrap(req.giftWrap());

        req.lines().forEach(l -> b.item(l.sku(), l.qty()));

        if (req.coupon() != null) {
            b.coupon(req.coupon());
        }
        return repository.save(b.build());
    }
}
```

Notes:

- The builder is **not a Spring bean**. It is short-lived and not thread-safe. Create a new one per use.
- Conditional steps are easy because the builder is a normal variable.
- With Lombok, `@Builder` generates most of this. You still need to write validation yourself, for example in a custom `build()` or in the constructor.
- For simple data carriers, a `record` with a compact constructor is often enough. Add a builder only when the field count hurts.

## Common mistakes

- **Reusing a builder across threads.** Builders hold mutable state. Do not share them.
- **Forgetting the defensive copy.** If `build()` passes the builder's `ArrayList` to the product, later builder calls mutate the "immutable" object. Use `List.copyOf`.
- **Validating in setters only.** Cross-field rules need to run in `build()`, when all values are known.
- **Putting required fields in optional setters.** Then `build()` fails at runtime. Take required fields in the builder factory method so the compiler enforces them.
- **Using Builder for tiny classes.** Two fields do not need one. Use a constructor or a `record`.
- **Lombok `@Builder` on JPA entities without care.** It can bypass invariants and clash with the no-args constructor JPA needs. Prefer a small, explicit factory for entities.
- **Using `@Builder` plus `@Data`.** You get setters back and lose immutability. Use `@Value` or plain `final` fields.
- **Returning a partially built object** from `build()` with nulls where you promised defaults.

## Cheat sheet

- **Intent:** build complex objects step by step, in a readable way.
- **Product:** immutable, private constructor, takes the builder.
- **Builder:** static nested class, fluent setters returning `this`.
- **Required fields:** pass to `builder(...)`. Optional fields: setters with defaults.
- **`build()`:** validate cross-field rules, copy collections, create the product.
- **Thread safety:** builders are not thread-safe. One builder per build.
- **Use it when:** 4+ parameters, many optional, or rules across fields.
- **Skip it when:** 1–3 simple fields. Use a constructor, static factory, or `record`.
- **Lombok:** `@Builder` is fine for DTOs and tests. Add validation manually.
- **JDK examples:** `StringBuilder`, `HttpRequest.newBuilder()`, `Stream.Builder`, `Locale.Builder`.
- **Spring examples:** `ResponseEntity.status(...).body(...)`, `UriComponentsBuilder`, `RestClient.builder()`.