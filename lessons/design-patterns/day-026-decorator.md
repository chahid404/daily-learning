## Why it matters

You often need to add behavior to a class. Examples are logging, caching, retry, metrics, and validation.

The simple way is to edit the class or make many subclasses. Both ways get messy fast.

The Decorator pattern adds behavior without changing the original class. You can also combine behaviors in any order.

You already use it in Java:

- `BufferedInputStream` wraps another `InputStream`.
- `Collections.unmodifiableList` wraps a list.
- Many Spring features, such as caching and transactions, wrap your beans in a similar way.

## Core idea

A **decorator** is an object that wraps another object with the same interface. It adds work before or after it calls the wrapped object.

**Everyday example:** Think of a plain coffee. You add milk, and it is still a coffee. You add sugar on top, and it is still a coffee. Each add-on changes the price and taste. You can pick any add-ons in any order. The cup is always "a coffee" to the customer.

In code, the "coffee" is an interface. Each add-on is a class that holds another coffee.

![Diagram 1](img/day-026-decorator-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
classDiagram
    class MessageSender {
        <<interface>>
        +send(String message)
    }
    class SmtpSender {
        +send(String message)
    }
    class SenderDecorator {
        <<abstract>>
        #MessageSender delegate
        +send(String message)
    }
    class LoggingSender {
        +send(String message)
    }
    class RetrySender {
        +send(String message)
    }
    MessageSender <|.. SmtpSender
    MessageSender <|.. SenderDecorator
    SenderDecorator <|-- LoggingSender
    SenderDecorator <|-- RetrySender
    SenderDecorator o--> MessageSender : wraps
```

</details>

## How it works

1. Define one interface, here `MessageSender`.
2. Write the real class that does the core work.
3. Write a decorator class that implements the same interface.
4. The decorator keeps a reference to another `MessageSender`. This reference is called the **delegate**.
5. In each method, the decorator does its extra work and calls the delegate.
6. The client only knows the interface. It cannot tell if it has a real object or a wrapped one.

Order matters. With `Logging(Retry(Real))`, the log shows one call, even if retry runs three times. With `Retry(Logging(Real))`, the log shows each attempt.

Decorators follow the **Open/Closed Principle**. This rule says code is open for extension and closed for change.

## Java / Spring example

This example has one sender that fails on the first call. A retry decorator fixes that. A logging decorator wraps the retry decorator.

```java
interface MessageSender {
    void send(String message);
}

class FlakySmtpSender implements MessageSender {
    private int calls = 0;

    @Override
    public void send(String message) {
        if (calls++ == 0) {
            throw new IllegalStateException("network error");
        }
        System.out.println("SMTP sent: " + message);
    }
}

abstract class SenderDecorator implements MessageSender {
    protected final MessageSender delegate;

    protected SenderDecorator(MessageSender delegate) {
        this.delegate = delegate;
    }
}

class LoggingSender extends SenderDecorator {
    LoggingSender(MessageSender delegate) {
        super(delegate);
    }

    @Override
    public void send(String message) {
        System.out.println("LOG: before send");
        delegate.send(message);
        System.out.println("LOG: after send");
    }
}

class RetrySender extends SenderDecorator {
    private final int maxAttempts;

    RetrySender(MessageSender delegate, int maxAttempts) {
        super(delegate);
        this.maxAttempts = maxAttempts;
    }

    @Override
    public void send(String message) {
        for (int attempt = 1; ; attempt++) {
            try {
                delegate.send(message);
                return;
            } catch (RuntimeException e) {
                System.out.println("RETRY: attempt " + attempt + " failed");
                if (attempt >= maxAttempts) {
                    throw e;
                }
            }
        }
    }
}

public class DecoratorDemo {
    public static void main(String[] args) {
        MessageSender sender =
            new LoggingSender(new RetrySender(new FlakySmtpSender(), 3));

        sender.send("Hello");
    }
}
```

**Output:**

```text
LOG: before send
RETRY: attempt 1 failed
SMTP sent: Hello
LOG: after send
```

The first call fails. `RetrySender` catches the error and tries again. The second call works. `LoggingSender` only sees one call.

**In Spring**, you can build the chain in a configuration class:

```java
@Configuration
class SenderConfig {
    @Bean
    @Primary
    MessageSender messageSender() {
        return new LoggingSender(new RetrySender(new FlakySmtpSender(), 3));
    }
}
```

`@Primary` tells Spring to inject this bean when code asks for a `MessageSender`. For logging or retry across many beans, Spring AOP is often better. It creates proxies for you, and a proxy works like a decorator.

## Common mistakes

- **Changing the interface.** If the decorator adds new public methods, clients must know the concrete type. That breaks the idea.
- **Forgetting to call the delegate.** The real work never runs.
- **Wrong order.** Caching outside of retry behaves differently from caching inside it. Think about the order.
- **Too many layers.** Long chains are hard to debug. Stack traces get deep.
- **Using it for a fat interface.** If the interface has 20 methods, each decorator must forward all of them. Keep interfaces small.
- **Mixing up Decorator and Proxy.** Both wrap an object. A decorator adds behavior. A proxy controls access, such as lazy loading or security.
- **Hidden state.** A decorator with shared mutable state can break with many threads.

## Cheat sheet

- **Goal:** add behavior without changing the class or using many subclasses.
- **Structure:** interface, real class, decorator that holds a delegate of the same interface.
- **Rule:** the decorator is-a interface and has-a interface.
- **Order:** the outer decorator runs first. Choose the order with care.
- **Java examples:** `BufferedReader`, `InputStream` wrappers, `Collections.unmodifiableX`.
- **Spring:** use `@Primary` for manual chains, or AOP for cross-cutting work.
- **Use when:** you need optional, combinable features such as logging, retry, cache, or metrics.
- **Avoid when:** the interface is large or you only need one fixed behavior.
- **Compare:** Decorator adds behavior. Proxy controls access. Adapter changes the interface.