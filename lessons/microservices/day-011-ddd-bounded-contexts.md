## Why it matters

Large systems grow many models of the same thing. "Customer" means one thing to Sales and another to Support. If you force one shared model, every team blocks the others.

Bounded contexts give each model a clear border. This helps you pick microservice boundaries that match the business.

Bad boundaries cause problems you know well:
- Many services change together for every feature.
- A shared database ties services to one schema.
- One huge `Customer` class has 80 fields.

## Core idea

A **bounded context** is a border around one domain model. Inside the border, every word has one clear meaning. This shared vocabulary is called the **ubiquitous language**.

**Everyday example:** think about the word "bank". A fishing guide means a river bank. A loan officer means a financial bank. Both are right, but only inside their own group. Nobody argues, because each group knows which meaning applies.

Software works the same way:
- In **Sales**, a `Product` has a price and a discount.
- In **Shipping**, a `Product` has a weight and a size.
- In **Catalog**, a `Product` has a description and photos.

These are three models, not one. Each context owns its model and its data. Contexts talk to each other through small, explicit contracts.

Two terms to know:
- **Context map**: a diagram of how contexts relate to each other.
- **Anti-corruption layer (ACL)**: code that translates another context's model into yours. It keeps foreign ideas out of your model.

## How it works

1. Talk to domain experts. Find where the same word has different meanings.
2. Draw a border where the language changes. That is a context.
3. Give each context its own model, code and database.
4. Share only a small contract, such as an event like `OrderPlaced`.
5. Translate the contract at the border. Do not leak internal classes.

A context often maps to one microservice. It can also map to a few. It should never be split across teams that must change it together.

![Diagram 1](img/day-011-ddd-bounded-contexts-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Sales Service
    participant K as Kafka
    participant SH as Shipping Service

    C->>S: POST /orders
    S->>S: Save Order (Sales model)
    S->>K: Publish OrderPlaced
    K->>SH: Deliver OrderPlaced
    SH->>SH: Translate to Shipment (Shipping model)
    SH->>SH: Save Shipment
```

</details>

Sales never calls Shipping directly. Shipping never reads the Sales database. The event is the only contract.

## Java / Spring example

This example shows two contexts in one Spring Boot app. Spring events stand in for Kafka. In real microservices, the same event travels through a broker.

```java
package demo;

import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@SpringBootApplication
public class BoundedContextDemo {

    public static void main(String[] args) {
        SpringApplication.run(BoundedContextDemo.class, args);
    }

    @Bean
    CommandLineRunner run(SalesService sales) {
        return args -> sales.placeOrder();
    }
}

// ---- Shared contract (published language) ----
record Line(String sku, int quantity) {}

record OrderPlaced(String orderId, String customerName,
                   String street, String city, List<Line> lines) {}

// ---- Sales context ----
@Component
class SalesService {
    private final ApplicationEventPublisher events;

    SalesService(ApplicationEventPublisher events) {
        this.events = events;
    }

    void placeOrder() {
        System.out.println("[Sales] Order O-1 placed, total 59.90");
        events.publishEvent(new OrderPlaced(
            "O-1", "Ana Silva", "Main St 1", "Lisbon",
            List.of(new Line("BOOK-1", 2))));
    }
}

// ---- Shipping context ----
record Shipment(String reference, String recipient, String address, int parcels) {}

@Component
class ShippingTranslator {   // acts as an anti-corruption layer

    @EventListener
    void on(OrderPlaced event) {
        int parcels = event.lines().stream().mapToInt(Line::quantity).sum();
        Shipment shipment = new Shipment(
            event.orderId(),
            event.customerName(),
            event.street() + ", " + event.city(),
            parcels);
        System.out.println("[Shipping] " + shipment);
    }
}
```

After the Spring startup logs, it prints:

```text
[Sales] Order O-1 placed, total 59.90
[Shipping] Shipment[reference=O-1, recipient=Ana Silva, address=Main St 1, Lisbon, parcels=2]
```

What to notice:
- Sales knows prices. Shipping does not receive the price.
- Shipping has its own `Shipment` model. It has no `Order` class.
- Only `OrderPlaced` crosses the border.
- In a real system, put each context in its own module or service. Add a Kafka producer and consumer instead of Spring events.

## Common mistakes

- **One shared model library.** A shared `Customer` jar couples all services. Each context should own its own class.
- **Shared database.** If two services read the same tables, the border is not real.
- **Splitting by technical layer.** Services like "UI service" or "DB service" are not contexts. Split by business meaning.
- **Contexts that are too small.** One context per entity creates chatty calls and hard transactions.
- **Leaking internal events.** Publish stable, business-level events. Do not publish your database rows.
- **Skipping the translation.** Without an ACL, foreign terms spread into your model.
- **Designing without domain experts.** Borders found only in code often follow the wrong lines.

## Cheat sheet

- **Bounded context:** a border where one model and one language apply.
- **Ubiquitous language:** the shared words used by developers and domain experts.
- **Context map:** a diagram of contexts and their relations.
- **ACL:** a translator that protects your model from another model.
- **Rule of thumb:** one context, one team, one data store.
- **Contract:** small, stable events or APIs. No shared internal classes.
- **Find borders:** look for words that change meaning, and for data that changes together.
- **Microservice link:** a context is a good candidate for a service. A service should not span many contexts.
- **Test:** if a change in one service forces changes in another, the border may be wrong.