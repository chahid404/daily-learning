## Why it matters

Object creation leaks into business code fast. You see `new StripeClient(...)` in a service. Later you add PayPal. Now there is an `if/else` chain in five places.

A factory moves the "which class, and how to build it" decision into one place. Callers depend on an interface, not on concrete classes.

In a Spring app you use factories all the time, often without naming them: `@Bean` methods, `FactoryBean`, `ObjectProvider`, and `Map<String, Bean>` injection.

## Core idea

A factory hides **which concrete type** you get and **how it is built**.

Three common flavors:

- **Simple factory**: one class or static method with a `switch`. Not a GoF pattern, but the most common in practice.
- **Factory Method**: a base class defines `create()`. Subclasses decide what to create.
- **Abstract Factory**: creates a *family* of related objects (for example, a cloud provider's `Storage` + `Queue` + `Secrets`).

Use a factory when:

- The concrete type depends on runtime input (config, request, tenant).
- Construction is complex (many dependencies, validation, setup).
- You want to swap implementations in tests.

Do not use one when `new` is fine. A factory for a single class with no variation is noise.

## How it works

1. The client asks the factory for a product, passing a key or context.
2. The factory picks the right implementation.
3. The factory returns it as the **interface type**.
4. The client uses it and never sees the concrete class.

![Diagram 1](img/day-003-factory-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
classDiagram
    class PaymentProcessor {
        <<interface>>
        +type() PaymentType
        +process(Payment) Receipt
    }
    class CardProcessor {
        +type() PaymentType
        +process(Payment) Receipt
    }
    class PaypalProcessor {
        +type() PaymentType
        +process(Payment) Receipt
    }
    class BankTransferProcessor {
        +type() PaymentType
        +process(Payment) Receipt
    }
    class PaymentProcessorFactory {
        -Map~PaymentType, PaymentProcessor~ processors
        +forType(PaymentType) PaymentProcessor
    }
    class CheckoutService {
        -PaymentProcessorFactory factory
        +pay(Payment) Receipt
    }

    PaymentProcessor <|.. CardProcessor
    PaymentProcessor <|.. PaypalProcessor
    PaymentProcessor <|.. BankTransferProcessor
    PaymentProcessorFactory o-- PaymentProcessor : holds
    CheckoutService --> PaymentProcessorFactory : asks
    CheckoutService ..> PaymentProcessor : uses
```

</details>

`CheckoutService` knows only the interface and the factory. Adding a new processor means adding one class. No existing code changes.

## Java / Spring example

First, a plain Java factory method with validation. A static factory on the type itself is the simplest form:

```java
public record Money(BigDecimal amount, Currency currency) {

    public static Money of(String amount, String currencyCode) {
        var value = new BigDecimal(amount).setScale(2, RoundingMode.HALF_EVEN);
        if (value.signum() < 0) {
            throw new IllegalArgumentException("Negative amount");
        }
        return new Money(value, Currency.getInstance(currencyCode));
    }
}
```

Now the Spring version. Each implementation is a bean. The factory collects them by type, so there is no `switch`.

```java
public enum PaymentType { CARD, PAYPAL, BANK_TRANSFER }

public interface PaymentProcessor {
    PaymentType type();
    Receipt process(Payment payment);
}

@Component
class CardProcessor implements PaymentProcessor {
    public PaymentType type() { return PaymentType.CARD; }
    public Receipt process(Payment p) { /* call card gateway */ return new Receipt(...); }
}

@Component
class PaypalProcessor implements PaymentProcessor {
    public PaymentType type() { return PaymentType.PAYPAL; }
    public Receipt process(Payment p) { /* call PayPal */ return new Receipt(...); }
}
```

```java
@Component
public class PaymentProcessorFactory {

    private final Map<PaymentType, PaymentProcessor> processors;

    public PaymentProcessorFactory(List<PaymentProcessor> all) {
        this.processors = all.stream()
            .collect(Collectors.toUnmodifiableMap(
                PaymentProcessor::type,
                Function.identity()));   // throws on duplicate keys: good, fail at startup
    }

    public PaymentProcessor forType(PaymentType type) {
        var processor = processors.get(type);
        if (processor == null) {
            throw new UnsupportedOperationException("No processor for " + type);
        }
        return processor;
    }
}
```

```java
@Service
public class CheckoutService {

    private final PaymentProcessorFactory factory;

    public CheckoutService(PaymentProcessorFactory factory) {
        this.factory = factory;
    }

    public Receipt pay(Payment payment) {
        return factory.forType(payment.type()).process(payment);
    }
}
```

When the object needs config-driven construction, use a `@Bean` method. It is a factory method that Spring calls for you:

```java
@Configuration
class HttpClientConfig {

    @Bean
    HttpClient paymentHttpClient(@Value("${payments.timeout:3s}") Duration timeout) {
        return HttpClient.newBuilder()
            .connectTimeout(timeout)
            .version(HttpClient.Version.HTTP_2)
            .build();
    }
}
```

For prototype-like creation at runtime, inject `ObjectProvider<T>` and call `getObject()`. Spring then acts as the factory.

## Common mistakes

- **Giant `switch` that grows forever.** Register implementations by key (as above) so adding one does not touch the factory.
- **Returning the concrete type.** This defeats the point. Return the interface.
- **Factory that does business logic.** A factory creates. It does not decide discounts or call remote services.
- **Calling `new` on a Spring-managed class inside a factory.** The object skips DI, proxies, `@Transactional`, and AOP. Let Spring create it.
- **Silent fallback to a default.** An unknown type should fail loudly, not quietly pick `CARD`.
- **Static factories holding global state.** They are hard to test and hide dependencies.
- **Over-engineering.** One implementation and no variation? Use a constructor.
- **Duplicate keys unnoticed.** Two beans with the same `type()` should break startup, not cause random behavior.

## Cheat sheet

| Need | Use |
|---|---|
| Validated or named construction | Static factory method (`Money.of`) |
| Pick implementation by key | Simple factory with `Map<Key, Impl>` |
| Subclass decides what to create | Factory Method |
| Create families of related objects | Abstract Factory |
| Config-driven object in Spring | `@Bean` method |
| Complex creation logic in Spring | `FactoryBean<T>` |
| New instance on demand in Spring | `ObjectProvider<T>` |

Rules of thumb:

- Return interfaces, not concrete classes.
- Fail fast on unknown or duplicate keys.
- Keep factories free of business logic.
- In Spring, inject `List<Interface>` and build the map once.
- No variation means no factory.