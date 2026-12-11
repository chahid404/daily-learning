## Why it matters

Singleton is the most known and most abused design pattern. As a senior developer, you meet it in three places:

- Legacy code with `getInstance()` calls everywhere.
- Spring beans, which are singletons by default.
- Interview questions about thread safety and the Java Memory Model.

Bad singletons cause hidden global state, hard tests, and race conditions. Good singletons give you one shared, controlled resource, such as a config registry, a connection pool, or a metrics collector.

You need to know how to write one correctly, and when to let a container do it for you.

## Core idea

**Singleton ensures a class has exactly one instance per scope and gives a global access point to it.**

Key points:

- The constructor is private.
- The class holds its own instance.
- A static method returns that instance.
- "One instance" always has a scope. Plain Java: one per **ClassLoader**. Spring: one per **ApplicationContext**.

Singleton is about *lifecycle control*, not about global access. Many problems come from using it as a global variable.

## How it works

Main ways to build a singleton in Java:

| Variant | Lazy | Thread-safe | Notes |
|---|---|---|---|
| Eager static field | No | Yes | Simple. Created at class load. |
| Synchronized method | Yes | Yes | Slow under contention. |
| Double-checked locking | Yes | Yes, with `volatile` | Easy to get wrong. |
| Holder idiom | Yes | Yes | Uses class init guarantees. |
| Enum | No | Yes | Safe against reflection and serialization. |

The class diagram below shows the shape, and how a Spring container replaces the manual version.

![Diagram 1](img/day-004-singleton-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
classDiagram
    class ManualSingleton {
        -static volatile ManualSingleton instance
        -ManualSingleton()
        +static getInstance() ManualSingleton
        +doWork() void
    }

    class HolderSingleton {
        -HolderSingleton()
        +static getInstance() HolderSingleton
    }

    class Holder {
        -static final HolderSingleton INSTANCE
    }

    class EnumSingleton {
        <<enumeration>>
        INSTANCE
        +doWork() void
    }

    class SpringBean {
        <<Component, scope=singleton>>
        +doWork() void
    }

    class ApplicationContext {
        +getBean(Class) T
    }

    HolderSingleton ..> Holder : uses
    Holder --> HolderSingleton : creates once
    ApplicationContext --> SpringBean : manages one instance
    ManualSingleton --> ManualSingleton : holds self
```

</details>

Why the holder idiom works: the JVM initializes a class lazily and exactly once, under a lock. The nested `Holder` class loads only when `getInstance()` first touches it. No explicit synchronization is needed.

Why `volatile` matters in double-checked locking: without it, another thread may see a non-null reference to a partly constructed object. `volatile` forbids that reordering.

## Java / Spring example

**1. Holder idiom (lazy, no locks):**

```java
public final class AppConfig {

    private final Map<String, String> values = new ConcurrentHashMap<>();

    private AppConfig() {
        // load config once
        values.put("env", System.getProperty("env", "dev"));
    }

    private static final class Holder {
        private static final AppConfig INSTANCE = new AppConfig();
    }

    public static AppConfig getInstance() {
        return Holder.INSTANCE;
    }

    public String get(String key) {
        return values.get(key);
    }
}
```

**2. Double-checked locking (only if you need it):**

```java
public final class MetricsRegistry {

    private static volatile MetricsRegistry instance;

    private MetricsRegistry() {}

    public static MetricsRegistry getInstance() {
        MetricsRegistry local = instance;       // one volatile read
        if (local == null) {
            synchronized (MetricsRegistry.class) {
                local = instance;
                if (local == null) {
                    instance = local = new MetricsRegistry();
                }
            }
        }
        return local;
    }
}
```

**3. Enum singleton (safest):**

```java
public enum IdGenerator {
    INSTANCE;

    private final AtomicLong counter = new AtomicLong();

    public long next() {
        return counter.incrementAndGet();
    }
}
```

**4. Spring: let the container do it.**

```java
@Service // scope is singleton by default
public class PricingService {

    private final RateClient rateClient;

    public PricingService(RateClient rateClient) {
        this.rateClient = rateClient;
    }

    public BigDecimal priceFor(String sku) {
        return rateClient.fetch(sku);
    }
}
```

Constructor injection keeps the dependency explicit. In a test, you pass a fake `RateClient`. You cannot do that with a static `getInstance()`.

**Rule for Spring beans:** a singleton bean is shared by all threads. Keep it **stateless**, or make its state thread-safe.

```java
@Service
public class BadCounterService {
    private int count; // shared mutable state: race condition

    public void hit() { count++; }
}
```

Fix it with `AtomicInteger`, or move state out of the bean.

## Common mistakes

- **Double-checked locking without `volatile`.** Broken under the Java Memory Model.
- **Synchronizing the whole `getInstance()`** when the holder idiom is free and faster.
- **Mutable shared state in a singleton.** Races and visibility bugs follow.
- **Hidden dependencies.** Code calling `Foo.getInstance()` deep inside methods is hard to test and mock.
- **Ignoring reflection and serialization.** Both can create a second instance. Enum singletons avoid this. For a serializable class, implement `readResolve()`.
- **Assuming "one per JVM".** It is one per ClassLoader. App servers and OSGi can load the class several times.
- **Confusing Spring singleton with GoF singleton.** Spring's is one per context, not one per JVM. Two contexts mean two instances.
- **Using singleton for convenience.** If you only want easy access, use dependency injection instead.
- **Injecting a prototype bean into a singleton** and expecting a new one each call. It is injected once. Use `ObjectProvider` or `@Lookup`.

## Cheat sheet

- Singleton = one instance per scope + controlled access.
- Prefer **DI container singletons** (Spring) in application code.
- Need a manual one? Use **enum** or the **holder idiom**.
- Use double-checked locking only with `volatile`, and only when needed.
- Keep singletons **stateless** or **thread-safe**.
- Scope in plain Java: per ClassLoader. In Spring: per ApplicationContext.
- Guard against reflection and serialization for classes, not enums.
- Static `getInstance()` hurts testability. Inject the dependency through an interface instead.
- Good fits: config, caches, registries, pools, metrics.
- Bad fits: anything holding per-request or per-user state.