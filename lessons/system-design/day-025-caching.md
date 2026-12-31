## Why it matters

Most systems read data far more often than they write it. A database call can take 5 to 50 ms. A memory cache can answer in under 1 ms.

A cache gives you three things:

- Lower latency for users.
- Less load on the database.
- Better handling of traffic spikes.

A cache also adds a new problem. The cached copy can be different from the real data. Good caching means choosing how much old data you accept.

## Core idea

A cache keeps a copy of data in a place that is faster to reach than the original source.

**Everyday example:** You cook dinner often. You keep salt and oil on the kitchen shelf, not in the shop across town. The shelf is the cache. The shop is the database. If the salt runs out, you go to the shop and bring more. If the shop changes the recipe of a product, your shelf still holds the old one until you replace it.

Three questions define every cache design:

1. **What do we cache?** Pick data that is read often and changes rarely.
2. **When does it expire?** Use a TTL (time to live), which is the time after which an entry is removed.
3. **How does it update?** Choose a write strategy.

Common strategies:

- **Cache-aside:** The application reads the cache first. On a miss, it reads the database and fills the cache. This is the most common one.
- **Read-through:** The cache itself loads data from the database on a miss.
- **Write-through:** Each write goes to the cache and the database together.
- **Write-behind:** Each write goes to the cache first. The database is updated later.

## How it works

This is the cache-aside flow:

![Diagram 1](img/day-025-caching-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
flowchart TD
    A[Client request] --> B[Application]
    B --> C{Key in cache?}
    C -- Hit --> D[Return cached value]
    C -- Miss --> E[Read from database]
    E --> F[Store value in cache with TTL]
    F --> G[Return value]
    H[Write or update] --> I[Update database]
    I --> J[Evict or update cache key]
```

</details>

Key points:

- A **hit** means the data is in the cache. A **miss** means it is not.
- The **hit ratio** is hits divided by all requests. A high ratio means the cache works well.
- **Eviction** removes entries when the cache is full. LRU (least recently used) is a common rule.
- **Invalidation** removes or updates an entry when the source data changes. It is the hard part of caching.
- A **cache stampede** happens when a popular key expires. Many requests then hit the database at the same time. Fix it with a lock per key, a random TTL offset, or early refresh.
- A **local cache** (such as Caffeine) lives inside one JVM. It is very fast but each instance has its own copy.
- A **distributed cache** (such as Redis) is shared by all instances. It is slower than local memory but consistent across instances.

## Java / Spring example

This example uses Spring's cache abstraction with the default in-memory cache. It needs `spring-boot-starter-cache`.

```java
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Service;

@SpringBootApplication
@EnableCaching
public class CacheDemoApplication {

    public static void main(String[] args) {
        SpringApplication.run(CacheDemoApplication.class, args);
    }

    @Bean
    CommandLineRunner run(ProductService service) {
        return args -> {
            System.out.println(service.findPrice("A1")); // miss
            System.out.println(service.findPrice("A1")); // hit
            service.evict("A1");                         // invalidate
            System.out.println(service.findPrice("A1")); // miss again
        };
    }
}

@Service
class ProductService {

    @Cacheable(value = "prices", key = "#id")
    public String findPrice(String id) {
        System.out.println("Loading from database: " + id);
        return "Price of " + id + " = 10.00";
    }

    @CacheEvict(value = "prices", key = "#id")
    public void evict(String id) {
        // The annotation removes the key. No code needed.
    }
}
```

**What it prints:**

```text
Loading from database: A1
Price of A1 = 10.00
Price of A1 = 10.00
Loading from database: A1
Price of A1 = 10.00
```

The second call does not print "Loading from database". The cache answered it. After the eviction, the next call loads from the "database" again.

The default cache has no TTL and no size limit. In production, use Caffeine or Redis. Set `maximumSize` and `expireAfterWrite` there.

## Common mistakes

- **No TTL.** Entries stay forever and the data becomes old. Always set an expiry.
- **Caching data that changes often.** The hit ratio is low and you get stale data.
- **Forgetting invalidation on writes.** Users then see old values after an update.
- **Calling a `@Cacheable` method from the same class.** Spring uses proxies. A call inside the same class skips the proxy, so there is no caching.
- **No size limit on a local cache.** It can fill the heap and cause `OutOfMemoryError`.
- **Ignoring stampedes.** One expired hot key can overload the database.
- **Not caching misses.** Requests for missing keys always hit the database. Cache "not found" for a short time.
- **Caching mutable objects.** One caller can change the shared object and break others. Use immutable values.
- **Not measuring.** Track hit ratio, latency, and evictions. Without numbers, you do not know if the cache helps.

## Cheat sheet

| Topic | Rule of thumb |
|---|---|
| Default strategy | Cache-aside |
| Good candidates | Read-heavy, slow to compute, changes rarely |
| Bad candidates | Write-heavy, user-specific secrets, strict real-time data |
| Expiry | Always set a TTL |
| Eviction | LRU or LFU with a max size |
| Local cache | Caffeine: fastest, but one copy per instance |
| Distributed cache | Redis: shared, but adds network cost |
| Stampede fix | Per-key lock, random TTL offset, early refresh |
| Spring annotations | `@Cacheable`, `@CacheEvict`, `@CachePut`, `@EnableCaching` |
| Spring trap | Self-invocation skips the cache proxy |
| Metrics | Hit ratio, miss count, eviction count, load time |
| Core trade-off | Speed against freshness |