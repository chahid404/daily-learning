## Why it matters

Large systems break when one model tries to serve everyone. The word "Customer" means different things to different teams. Sales sees a buyer with a credit limit. Shipping sees a person with an address. Support sees a person with tickets.

If you force one shared `Customer` class on all of them, every change hurts. Teams must agree on each field. Services become tightly coupled. A "small" change needs five teams.

A bounded context is the DDD answer to this problem. DDD means Domain-Driven Design, a way to build software around the business domain. Bounded contexts give you a clear rule for where to cut your microservices.

## Core idea

A **bounded context** is a boundary. Inside it, each word has one clear meaning. The same word can mean something else in another context.

**Everyday example:** Think of a hospital. The word "patient" is used in many departments.

- At the front desk, a patient is a name, an insurance number, and an appointment.
- In the lab, a patient is a sample ID and a list of test results.
- In billing, a patient is an account with open invoices.

Nobody builds one giant "patient file" for all three. Each department keeps its own record. They pass only small, agreed messages, such as "patient 42 was admitted".

Each department is a bounded context. The agreed message is the **published language**. It is the public contract between contexts.

Key terms:

- **Ubiquitous language:** the shared words that developers and business experts use inside one context.
- **Context map:** a diagram that shows how contexts relate to each other.
- **Anti-corruption layer (ACL):** code that translates another context's model into your own model.

## How it works

1. Talk to domain experts. Find where the language changes.
2. Draw a boundary where one word starts to mean something different.
3. Give each context its own model, its own code, and its own data store.
4. Let contexts talk only through contracts: events or APIs.
5. Add an ACL at the edge. It translates incoming data into the local model.

A good rule: one bounded context should belong to one team. Often one context becomes one microservice. A context can also hold several services, but one service should never span two contexts.

![Diagram 1](img/day-019-ddd-bounded-contexts-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Sales Context
    participant B as Message Broker
    participant H as Shipping Context (ACL)

    C->>S: Place order
    S->>S: Save Order (Sales model)
    S->>B: Publish OrderPlaced (public contract)
    B->>H: Deliver OrderPlaced
    H->>H: Translate to Shipment (Shipping model)
    H->>H: Save Shipment
    H-->>B: Acknowledge
    S-->>C: Order confirmed
```

</details>

Sales does not know what a `Shipment` is. Shipping does not know what an `Order` is. They only share the `OrderPlaced` event.

## Java / Spring example

This example uses one Spring Boot app to keep the code small. Events travel inside the JVM. In real microservices, the same event would travel over Kafka or HTTP.

The code has two contexts. Sales publishes `OrderPlaced`. Shipping listens and translates it into its own `Shipment` model.

```java
package demo;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

@SpringBootApplication
public class BoundedContextDemo {

    public static void main(String[] args) {
        SpringApplication.run(BoundedContextDemo.class, args);
    }

    // ---- Published language: the shared contract ----
    record OrderPlaced(String orderId, String buyerName,
                       String street, String city) {}

    // ---- Sales context ----
    @Service
    static class SalesService {
        private final ApplicationEventPublisher events;

        SalesService(ApplicationEventPublisher events) {
            this.events = events;
        }

        void placeOrder(String buyerName, String street, String city) {
            String orderId = "O-1";
            System.out.println("Sales: order " + orderId
                    + " placed for customer " + buyerName);
            events.publishEvent(new OrderPlaced(orderId, buyerName, street, city));
        }
    }

    // ---- Shipping context: its own model ----
    record Shipment(String shipmentId, String recipient, String address) {}

    @Service
    static class ShippingEventHandler {
        @EventListener
        void on(OrderPlaced event) {
            // Anti-corruption layer: translate the contract to the local model
            Shipment shipment = new Shipment(
                    "S-" + event.orderId(),
                    event.buyerName(),
                    event.street() + ", " + event.city());
            System.out.println("Shipping: created " + shipment);
        }
    }

    @Bean
    CommandLineRunner run(SalesService sales) {
        return args -> sales.placeOrder("Ana", "Main St 5", "Berlin");
    }
}
```

**What it prints:**

```text
Sales: order O-1 placed for customer Ana
Shipping: created Shipment[shipmentId=S-O-1, recipient=Ana, address=Main St 5, Berlin]
```

Sales calls the person a "customer" and "buyer". Shipping calls the same person a "recipient". Each context keeps its own words. Only `OrderPlaced` is shared. In a real setup, you would put it in a small contract module or a schema registry.

## Common mistakes

- **One shared domain library.** A shared `Customer` jar brings back the coupling you wanted to remove. Share contracts, not domain models.
- **Cutting by technical layer.** A "database service" or "validation service" is not a bounded context. Cut by business meaning.
- **One database for many contexts.** Shared tables mean shared models. Give each context its own schema or database.
- **Boundaries that are too small.** Many tiny contexts create chatty calls and hard transactions. Start with larger contexts and split later.
- **Skipping the ACL.** If you copy another team's model into your code, their changes break you. Translate at the edge.
- **Ignoring the business.** Developers alone cannot find the right boundaries. Talk to domain experts.

## Cheat sheet

| Term | Short meaning |
|---|---|
| Bounded context | A boundary where one model and one language apply |
| Ubiquitous language | Shared words inside one context |
| Published language | The public contract between contexts |
| Context map | A diagram of context relationships |
| Anti-corruption layer | Code that translates a foreign model to your model |

**Rules to remember:**

- The same word can mean different things in different contexts.
- One context, one model, one team, one data store.
- Share contracts such as events and APIs, not classes.
- Translate at the boundary with an ACL.
- Find boundaries by listening to where the language changes.
- Often, one bounded context maps to one microservice. Never let one service span two contexts.