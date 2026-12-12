## Why it matters

Service boundaries are the hardest part of microservices. Code is easy to change. Boundaries are not.

A wrong boundary causes real pain:

- Two services must change and deploy together.
- Every request needs five network calls.
- Teams wait on each other.

This is called a distributed monolith. It has the cost of microservices and none of the benefits.

A good boundary lets one team change its service alone. It also keeps failures local.

## Core idea

A service boundary should follow a **business capability**, not a technical layer. A business capability is something the company does, such as "take payments" or "manage stock".

Each service owns its data and its rules. Other services can only ask through a public API.

**Everyday example:** Think of a restaurant.

- The kitchen owns recipes and food stock.
- The waiter owns the table and the customer's order.
- The waiter does not walk into the fridge. The waiter asks the kitchen: "Do we have fish?"

The kitchen can change its fridge, its recipes, or its staff. The waiter does not care, as long as the question and answer stay the same.

A useful guide is **Bounded Context** from Domain-Driven Design (DDD). A bounded context is an area where each word has one clear meaning. "Product" means a catalog item in Catalog. In Inventory, it means a stock count. Different meanings often show a boundary.

## How it works

Use these steps to find a boundary:

1. **Find the business capabilities.** Ask the business what they do, not what tables exist.
2. **Look for words that change meaning.** "Customer" in Billing is not "customer" in Support.
3. **Group things that change together.** If two parts always change in one release, keep them together.
4. **Give each service its own data.** No other service reads or writes its database.
5. **Keep the API small.** Share only what others need.
6. **Check the call pattern.** Many calls between two services mean the boundary is wrong.

In this flow, Order owns orders and Inventory owns stock:

![Diagram 1](img/day-005-service-boundaries-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
sequenceDiagram
    participant C as Client
    participant O as Order Service
    participant OD as Order DB
    participant I as Inventory Service
    participant ID as Inventory DB

    C->>O: POST /orders (sku, quantity)
    O->>I: POST /reservations (sku, quantity)
    I->>ID: Check and reduce stock
    ID-->>I: OK
    I-->>O: 200 reserved
    O->>OD: Save order as ACCEPTED
    O-->>C: 201 order accepted
```

</details>

Order never touches the Inventory DB. It only uses the Inventory API.

## Java / Spring example

Here, the Order service depends on a small interface, `InventoryClient`. This interface is the boundary. Order does not know how Inventory stores stock.

In production, the implementation would call Inventory over HTTP. This demo uses an in-memory fake so you can run it alone.

```java
package demo;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;

@SpringBootApplication
public class OrderApp {

    public static void main(String[] args) {
        SpringApplication.run(OrderApp.class, args);
    }

    @Bean
    CommandLineRunner demo(OrderService orders) {
        return args -> {
            System.out.println(orders.placeOrder("book-1", 2));
            System.out.println(orders.placeOrder("book-1", 50));
        };
    }
}

// The boundary: the only thing Order knows about Inventory.
interface InventoryClient {
    boolean reserve(String sku, int quantity);
}

// Stand-in for a real HTTP client (for example, Spring RestClient).
@Component
class FakeInventoryClient implements InventoryClient {

    private final Map<String, Integer> stock =
            new HashMap<>(Map.of("book-1", 10));

    @Override
    public synchronized boolean reserve(String sku, int quantity) {
        int have = stock.getOrDefault(sku, 0);
        if (have < quantity) {
            return false;
        }
        stock.put(sku, have - quantity);
        return true;
    }
}

@Service
class OrderService {

    private final InventoryClient inventory;
    private final AtomicInteger ids = new AtomicInteger();

    OrderService(InventoryClient inventory) {
        this.inventory = inventory;
    }

    String placeOrder(String sku, int quantity) {
        int id = ids.incrementAndGet();
        boolean reserved = inventory.reserve(sku, quantity);
        return reserved
                ? "order-" + id + " ACCEPTED: " + sku + " x" + quantity
                : "order-" + id + " REJECTED: not enough stock for " + sku;
    }
}
```

**What it prints:**

```text
order-1 ACCEPTED: book-1 x2
order-2 REJECTED: not enough stock for book-1
```

Order stores only the `sku` and the quantity. It does not copy the product table or the stock table. If Inventory changes its database, Order does not change.

## Common mistakes

- **Sharing a database.** Two services on one schema are one service in disguise. Any table change can break both.
- **Splitting by technical layer.** A "controller service" and a "database service" force every feature to touch both.
- **Making services too small.** A service per entity creates many network calls. Start bigger and split later.
- **Chatty calls.** If one request needs ten calls between two services, merge them or change the API.
- **Sharing one domain model library.** A shared `Customer` class couples all services. Each context should have its own model.
- **Ignoring data consistency.** A request across services has no single database transaction. Plan for failure, retries, and events.
- **Splitting too early.** If you do not know the domain yet, start with a modular monolith. Move a module out when the boundary is clear.

## Cheat sheet

- Draw boundaries around **business capabilities**, not layers.
- One service owns **its data**. No shared database.
- Other services use **APIs or events** only.
- A word with different meanings in two places shows a **bounded context**.
- Things that change together should **stay together**.
- Many calls between two services means **a wrong boundary**.
- Keep APIs **small and stable**.
- Do not share domain classes across services.
- Not sure yet? Start with a **modular monolith**.
- Test: can one team change and deploy this service **alone**? If not, check the boundary.