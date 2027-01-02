## Why it matters

Big systems fail when every service shares one model of the business. The word "Customer" means different things to Sales, Billing and Shipping. One shared `Customer` class grows fields for all of them. Every team then fights over it.

Bounded contexts fix this. Each context owns its own model and its own language. You draw service boundaries around these contexts, not around database tables.

As a senior developer, you will often hear "split by domain". A bounded context gives you a way to do that.

## Core idea

A **bounded context** is a boundary where one domain model and one language apply. Inside the boundary, each word has one clear meaning. Outside it, the same word can mean something else.

**Everyday example:** Think about the word "table" in a restaurant. For the waiter, it is a place where guests sit. For the chef, it is a steel surface for cutting. For the accountant, it is a row in a report. The restaurant works fine because each person uses their own meaning in their own area. They only need to agree when they talk to each other.

Key terms:

- **Ubiquitous language:** the shared words that developers and domain experts use inside one context.
- **Context map:** a diagram or document that shows how contexts relate.
- **Anti-corruption layer (ACL):** code that translates another context's model into your own model.
- **Published language:** a stable event or API format that one context shares with others.

A rule of thumb: one bounded context usually maps to one team and one service. It can also be a module in a modular monolith.

## How it works

1. Talk to domain experts. Find where the same word has different meanings.
2. Draw a boundary around each area with one consistent meaning.
3. Give each context its own code and its own database.
4. Let contexts talk only through a published language, such as events or APIs.
5. Translate at the border. The receiving context maps the message to its own model.

In this flow, Sales publishes a small event. Shipping translates it into a `Shipment`.

![Diagram 1](img/day-027-ddd-bounded-contexts-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Sales Context
    participant B as Message Broker
    participant A as Shipping ACL
    participant H as Shipping Context

    C->>S: POST /orders
    S->>S: Create Order (price, customer, lines)
    S->>B: Publish OrderPlaced event
    B->>A: Deliver OrderPlaced
    A->>A: Translate to Shipment model
    A->>H: createShipment(shipment)
    H->>H: Save Shipment in shipping DB
```

</details>

Sales does not know what a `Shipment` is. Shipping does not know about prices or discounts. The event is the only contract between them.

## Java / Spring example

This example puts two contexts in one Spring Boot app. Each context has its own model. The ACL sits in the Shipping context. In a real system, a broker would carry the event between services.

```java
package demo;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@SpringBootApplication
public class BoundedContextDemo {

    public static void main(String[] args) {
        SpringApplication.run(BoundedContextDemo.class, args);
    }

    @Bean
    CommandLineRunner run(ShippingAcl acl, ShippingService shipping) {
        return args -> {
            // Sales context publishes this event (the published language).
            OrderPlaced event = new OrderPlaced(
                "O-1", "Ana Silva", "Main St 5", "Berlin",
                List.of(new OrderPlaced.Line("book", 2, new BigDecimal("12.50")),
                        new OrderPlaced.Line("pen", 1, new BigDecimal("2.00"))),
                new BigDecimal("27.00"));

            // Shipping context translates and uses its own model.
            shipping.schedule(acl.toShipment(event));
        };
    }
}

// ---------- Published language (shared contract) ----------
record OrderPlaced(String orderId, String customerName, String street,
                   String city, List<Line> lines, BigDecimal total) {
    record Line(String sku, int quantity, BigDecimal price) {}
}

// ---------- Shipping context: its own model ----------
record Shipment(String orderRef, String recipient, String address, int parcels) {}

@Component
class ShippingAcl {
    Shipment toShipment(OrderPlaced e) {
        int parcels = e.lines().stream().mapToInt(OrderPlaced.Line::quantity).sum();
        String address = e.street() + ", " + e.city();
        return new Shipment(e.orderId(), e.customerName(), address, parcels);
    }
}

@Component
class ShippingService {
    void schedule(Shipment s) {
        System.out.println("Shipment for order " + s.orderRef()
            + ": recipient=" + s.recipient()
            + ", to=" + s.address()
            + ", parcels=" + s.parcels());
    }
}
```

**What it prints:**

```text
Shipment for order O-1: recipient=Ana Silva, to=Main St 5, Berlin, parcels=3
```

Notice what Shipping ignores: price and total. It also renames "customer" to "recipient". If Sales changes its internal model, only the ACL changes.

## Common mistakes

- **Sharing one domain library.** A shared `Customer` jar ties all services together. Share only small event contracts.
- **Sharing a database.** Two contexts that read the same tables are not separate contexts.
- **Splitting by technical layer.** "UI service" and "DB service" are not bounded contexts.
- **Making contexts too small.** One context per entity creates many chatty services. Start bigger and split later.
- **Skipping the ACL.** If you use another context's model directly, its changes leak into your code.
- **Ignoring the language.** If the same word has two meanings inside one service, the boundary is wrong.
- **Designing without domain experts.** Boundaries found only by developers often miss the real business split.

## Cheat sheet

- **Bounded context:** a boundary with one model and one language.
- **One context:** usually one team, one service, one database.
- **Same word, different meaning:** a sign you have two contexts.
- **Published language:** small, stable events or APIs between contexts.
- **ACL:** translates foreign models into your own model at the border.
- **Context map:** shows relations such as upstream/downstream, partnership, and customer/supplier.
- **Do not share:** domain classes, databases, or internal models.
- **Start:** find language conflicts, then draw boundaries, then pick service splits.
- **Check:** can a team change its model without asking other teams? If yes, the boundary is good.