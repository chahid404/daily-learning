## Why it matters

Most systems read data far more often than they write it. A database call can take 5 to 50 ms. A memory read takes microseconds.

A cache keeps copies of hot data close to the code. It gives you three things:

- Lower latency.
- Less load on the database.
- Better handling of traffic spikes.

A cache also adds a new problem: the copy can be wrong. Good caching is mostly about managing that risk.

## Core idea

A cache is a small, fast store that holds copies of data from a slower, bigger store.

**Everyday example:** You cook dinner every night. Your spices live on a shelf near the stove, and the full supply is in the basement. You keep the salt and pepper on the shelf because you use them daily. This is the cache. When the shelf is empty, you walk to the basement, which is slow. If someone changes the recipe, the shelf may hold the wrong spice. This is stale data.

Three questions define every cache design:

- **What** do you store?
- **How long** do you keep it?
- **When** do you remove or refresh it?

## How it works

The most common pattern is **cache-aside**. The application owns the logic. It checks the cache first and only calls the database on a miss.

![Diagram 1](img/day-017-caching-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
flowchart TD
    A[Request for data] --> B{In cache?}
    B -- Yes, cache hit --> C[Return cached value]
    B -- No, cache miss --> D[Read from database]
    D --> E[Store value in cache with TTL]
    E --> F[Return value]
    G[Write or update data] --> H[Update database]
    H --> I[Evict or update cache entry]
```

</details>

Key terms:

- **Cache hit:** The data is in the cache.
- **Cache miss:** The data is not in the cache.
- **TTL (time to live):** The time an entry stays valid. After that, it expires.
- **Eviction:** Removing entries when the cache is full. LRU (least recently used) removes the entry that was used longest ago.
- **Invalidation:** Removing or updating an entry when the source data changes.

Other write strategies:

- **Write-through:** Every write goes to the cache and the database together. Reads are fresh, but writes are slower.
- **Write-behind:** Writes go to the cache first. The database is updated later. This is fast, but you can lose data if the cache fails.

Common cache locations:

- **In-process** (Caffeine): Very fast, but each instance has its own copy.
- **Distributed** (Redis): Shared by all instances, but each read costs a network call.

## Java / Spring example

Spring has a cache abstraction. You add annotations, and Spring handles the cache logic through a proxy.

Dependency: `spring-boot-starter-cache`.

**ProductService.java**

```java
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

@Service
public class ProductService {

    @Cacheable("products")
    public String findName(long id) {
        System.out.println("Loading product " + id + " from database...");
        return "Product-" + id;
    }

    @CacheEvict("products")
    public void update(long id) {
        System.out.println("Updating product " + id + " in database...");
    }
}
```

**CacheDemoApplication.java**

```java
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
@EnableCaching
public class CacheDemoApplication {

    public static void main(String[] args) {
        SpringApplication.run(CacheDemoApplication.class, args);
    }

    @Bean
    CommandLineRunner run(ProductService service) {
        return args -> {
            System.out.println(service.findName(1));
            System.out.println(service.findName(1));
            System.out.println(service.findName(2));
            service.update(1);
            System.out.println(service.findName(1));
        };
    }
}
```

**What it prints:**

```text
Loading product 1 from database...
Product-1
Product-1
Loading product 2 from database...
Product-2
Updating product 1 in database...
Loading product 1 from database...
Product-1
```

The second call for product 1 is a hit, so there is no "Loading" line. After `update(1)`, the entry is evicted, so the next read goes to the database again.

Note: With no extra setup, Spring uses a simple in-memory map. It has no TTL and no size limit. For production, use Caffeine or Redis and set a TTL.

## Common mistakes

- **No TTL.** Entries never expire, so stale data stays forever and memory grows.
- **Forgetting invalidation.** The database changes, but the cache still returns the old value.
- **Calling a cached method from the same class.** Spring annotations work through a proxy. A call inside the same class skips the proxy, so there is no caching.
- **Cache stampede.** A popular key expires, and many requests hit the database at once. Use locking, request coalescing, or random TTL jitter.
- **Caching null or errors by accident.** A temporary failure can then stay in the cache.
- **Caching mutable objects.** Callers can change the cached object and break other users.
- **Ignoring hit ratio.** If few requests hit the cache, it adds cost and complexity for no gain. Measure it.
- **Treating the cache as the source of truth.** A cache can lose data at any time. Your system must still work on a miss.

## Cheat sheet

- **Cache-aside:** Check cache, then database on a miss, then fill the cache. This is the default choice.
- **Write-through:** Write to the cache and database together. Reads are fresh, writes are slower.
- **Write-behind:** Write to the cache first, then the database later. It is fast but risky.
- **TTL:** Always set one. It limits how stale data can get.
- **Eviction:** LRU is a good default when the cache is full.
- **Invalidate on write:** Use `@CacheEvict` or `@CachePut`.
- **In-process cache:** Fastest, but copies differ across instances.
- **Distributed cache:** Shared and consistent, but adds network latency.
- **Stampede protection:** Use locks, TTL jitter, or one loader per key.
- **Watch:** Hit ratio, latency, evictions, and memory use.
- **Rule:** Cache data that is read often, changes rarely, and can be slightly stale.