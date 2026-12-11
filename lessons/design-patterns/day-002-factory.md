## Why it matters

Object creation spreads fast. One `new StripeGateway(...)` in a service becomes ten. Then you add PayPal and edit ten places.

A factory puts creation in one place. Callers ask for what they need and get an interface back. They don't know the concrete class.

As a senior dev you already use factories daily: `List.of`, `Calendar.getInstance`, `LoggerFactory.getLogger`, Spring's `BeanFactory`. Knowing the pattern helps you decide when to write one and when Spring already gives you one.

## Core idea

A **factory** hides which concrete class is created and how.

Three flavors, from simplest to heaviest:

- **Simple factory** (static or instance method): one method with a `switch` or map that returns an implementation. Not a GoF pattern, but the most common one.
- **Factory Method**: a base class defines `create()`. Subclasses decide what to build.
- **Abstract Factory**: an interface that creates a *family* of related objects (for example, `UiFactory` makes `Button` and `Checkbox` for one theme).

Rule of thumb: use a factory when the choice of class depends on runtime data, or when construction is complex. If the constructor is enough, use the constructor.

## How it works

The caller depends on a product interface and a factory. Only the factory knows the concrete classes.

![Diagram 1](img/day-002-factory-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
classDiagram
    class Notifier {
        <<interface>>
        +send(to, message)
        +channel() Channel
    }
    class EmailNotifier {
        +send(to, message)
        +channel() Channel
    }
    class SmsNotifier {
        +send(to, message)
        +channel() Channel
    }
    class PushNotifier {
        +send(to, message)
        +channel() Channel
    }
    class NotifierFactory {
        -Map~Channel, Notifier~ registry
        +NotifierFactory(List~Notifier~)
        +forChannel(Channel) Notifier
    }
    class AlertService {
        -NotifierFactory factory
        +alert(user, Channel, text)
    }

    Notifier <|.. EmailNotifier
    Notifier <|.. SmsNotifier
    Notifier <|.. PushNotifier
    NotifierFactory o-- Notifier : creates / returns
    AlertService --> NotifierFactory : asks
    AlertService --> Notifier : uses
```

</details>

Flow:

1. `AlertService` gets a `Channel` from the request.
2. It calls `factory.forChannel(channel)`.
3. The factory returns a `Notifier`.
4. `AlertService` calls `send` and never sees the concrete type.

Adding a channel means adding one class. The caller and the factory logic stay unchanged.

## Java / Spring example

In Spring, don't write a `switch` with `new`. Let the container build the objects. Your factory just selects them.

```java
public enum Channel { EMAIL, SMS, PUSH }

public interface Notifier {
    Channel channel();
    void send(String to, String message);
}

@Component
class EmailNotifier implements Notifier {
    private final JavaMailSender mailSender;

    EmailNotifier(JavaMailSender mailSender) { this.mailSender = mailSender; }

    public Channel channel() { return Channel.EMAIL; }

    public void send(String to, String message) {
        // build and send mail
    }
}

@Component
class SmsNotifier implements Notifier {
    public Channel channel() { return Channel.SMS; }

    public void send(String to, String message) {
        // call SMS provider
    }
}
```

The factory collects every `Notifier` bean and indexes it:

```java
@Component
public class NotifierFactory {

    private final Map<Channel, Notifier> registry;

    public NotifierFactory(List<Notifier> notifiers) {
        this.registry = notifiers.stream()
            .collect(Collectors.toUnmodifiableMap(
                Notifier::channel,
                Function.identity()));   // fails fast on duplicates
    }

    public Notifier forChannel(Channel channel) {
        Notifier n = registry.get(channel);
        if (n == null) {
            throw new IllegalArgumentException("No notifier for " + channel);
        }
        return n;
    }
}
```

Usage:

```java
@Service
public class AlertService {

    private final NotifierFactory factory;

    public AlertService(NotifierFactory factory) { this.factory = factory; }

    public void alert(String user, Channel channel, String text) {
        factory.forChannel(channel).send(user, text);
    }
}
```

Why this works well:

- Beans are fully wired and proxied (`@Transactional`, `@Async` still work).
- A new `@Component` is picked up with no factory change.
- Duplicate channels fail at startup, not in production.

When you need a new instance each call with runtime parameters, use a plain factory with a constructor call:

```java
public sealed interface Shape permits Circle, Rect {}
record Circle(double r) implements Shape {}
record Rect(double w, double h) implements Shape {}

final class ShapeFactory {
    static Shape of(String type, double... dims) {
        return switch (type) {
            case "circle" -> new Circle(dims[0]);
            case "rect"   -> new Rect(dims[0], dims[1]);
            default -> throw new IllegalArgumentException(type);
        };
    }
}
```

For complex third-party object setup, Spring offers `@Bean` methods (they *are* factory methods) and `FactoryBean<T>` for custom creation logic.

## Common mistakes

- **Factory for everything.** If there is one implementation and a simple constructor, skip it.
- **Giant `switch` that grows forever.** Use a registry (map of beans) so new types need no edits.
- **Using `new` inside a factory for Spring-managed types.** You lose DI, proxies, and AOP. Inject beans instead.
- **Returning `null`** for unknown types. Throw a clear exception or return `Optional`.
- **Static factory holding state.** It is hard to test and hides dependencies.
- **Leaking the concrete type.** If callers cast the result to `EmailNotifier`, the factory has no value.
- **Duplicate keys ignored.** Two beans for one key lead to random behavior. Fail fast at startup.
- **Mixing up Factory with Strategy.** The factory picks and creates. The strategy is the behavior you call. They often work together, as above.

## Cheat sheet

- **Goal:** hide concrete classes and creation details from callers.
- **Simple factory:** one method returns an interface. Most common.
- **Factory Method:** subclass decides what to create.
- **Abstract Factory:** creates families of related objects.
- **In Spring:** inject `List<Interface>` or `Map<String, Interface>`, then index it.
- **Spring built-ins:** `@Bean` methods, `FactoryBean<T>`, `ObjectProvider<T>`, `BeanFactory`.
- **JDK examples:** `List.of`, `Optional.of`, `LocalDate.of`, `Executors.newFixedThreadPool`.
- **Prefer:** a registry over `switch` when types grow.
- **Fail fast:** on duplicates at startup, on unknown types at call time.
- **Skip it when:** there is one implementation and a plain constructor does the job.