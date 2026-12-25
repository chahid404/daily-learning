## Why it matters

Real services need extra behavior around a core call. Examples are logging, retry, caching, metrics, and security checks.

If you put all of this inside one class, the class grows fast. It becomes hard to test and hard to change.

If you use inheritance, you get a class explosion. You end up with `LoggingRetrySender`, `RetryCachingSender`, and so on.

The Decorator pattern solves this. You add behavior by wrapping an object. You can pick and order the wrappers at runtime.

You already use it in Java:
- `BufferedInputStream` wraps `InputStream`.
- `Collections.unmodifiableList` wraps a list.
- Spring proxies, such as `@Transactional` and `@Cacheable`, work in a similar way.

## Core idea

A decorator is an object that has the same interface as the object it wraps. It holds a reference to the wrapped object. It calls it and adds its own work before or after.

**Everyday example:** Think of a plain coffee. You ask for milk, and the barista adds milk. You ask for sugar, and the barista adds sugar. It is still a coffee, and you can add things in any order.

Each addition wraps the drink and changes the result. The cup you hold is still "a coffee".

The key points:
- The decorator and the real object share one interface.
- The caller does not know if it talks to a decorator.
- Decorators can be stacked.

## How it works

The parts are:
- **Component:** the shared interface.
- **Concrete component:** the real object that does the core work.
- **Decorator:** implements the interface and holds a Component.
- **Concrete decorators:** add one extra behavior each.

![Diagram 1](img/day-018-decorator-1.png)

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
        -int maxAttempts
        +send(String message)
    }

    MessageSender <|.. SmtpSender
    MessageSender <|.. SenderDecorator
    SenderDecorator <|-- LoggingSender
    SenderDecorator <|-- RetrySender
    SenderDecorator o-- MessageSender : wraps
```

</details>

The call flows from the outside in, then back out:

1. The caller calls `send` on the outermost decorator.
2. That decorator does its pre-work.
3. It calls `delegate.send`.
4. The next layer repeats this, until the real object runs.
5. The result returns back through each layer.

The order of wrappers matters. Logging outside retry logs once. Logging inside retry logs every attempt.

## Java / Spring example

This example is plain Java, so you can run it directly. It wraps an unreliable sender with retry and logging.

```java
public class DecoratorDemo {

    interface MessageSender {
        void send(String message);
    }

    // Real object. It fails on the first call to simulate a network error.
    static class SmtpSender implements MessageSender {
        private int calls = 0;

        @Override
        public void send(String message) {
            calls++;
            if (calls < 2) {
                throw new IllegalStateException("SMTP down");
            }
            System.out.println("Sent: " + message);
        }
    }

    // Base decorator. It only holds the wrapped object.
    static abstract class SenderDecorator implements MessageSender {
        protected final MessageSender delegate;

        SenderDecorator(MessageSender delegate) {
            this.delegate = delegate;
        }
    }

    static class LoggingSender extends SenderDecorator {
        LoggingSender(MessageSender delegate) {
            super(delegate);
        }

        @Override
        public void send(String message) {
            System.out.println("Log: sending '" + message + "'");
            delegate.send(message);
            System.out.println("Log: done");
        }
    }

    static class RetrySender extends SenderDecorator {
        private final int maxAttempts;

        RetrySender(MessageSender delegate, int maxAttempts) {
            super(delegate);
            this.maxAttempts = maxAttempts;
        }

        @Override
        public void send(String message) {
            for (int attempt = 1; attempt <= maxAttempts; attempt++) {
                try {
                    delegate.send(message);
                    return;
                } catch (RuntimeException e) {
                    System.out.println("Retry: attempt " + attempt
                            + " failed: " + e.getMessage());
                    if (attempt == maxAttempts) {
                        throw e;
                    }
                }
            }
        }
    }

    public static void main(String[] args) {
        MessageSender sender =
                new LoggingSender(new RetrySender(new SmtpSender(), 3));
        sender.send("Hello");
    }
}
```

**Output:**

```text
Log: sending 'Hello'
Retry: attempt 1 failed: SMTP down
Sent: Hello
Log: done
```

The first call fails, and `RetrySender` tries again. `LoggingSender` logs once, because it is the outer layer.

**In Spring**, you build the chain in a configuration class. Mark the outermost bean as `@Primary`. Inject the real sender by its type or name.

```java
@Configuration
class SenderConfig {

    @Bean
    SmtpSender smtpSender() {
        return new SmtpSender();
    }

    @Bean
    @Primary
    MessageSender messageSender(SmtpSender smtpSender) {
        return new LoggingSender(new RetrySender(smtpSender, 3));
    }
}
```

Services that inject `MessageSender` now get the full chain. They do not change.

## Common mistakes

- **Changing the interface in a decorator.** A decorator must keep the same contract. Do not add surprise behavior or change meaning.
- **Wrong wrapper order.** Retry outside a timeout is not the same as a timeout outside retry. Think about the order on purpose.
- **Forgetting to call the delegate.** The wrapped object never runs. Tests catch this, so write them.
- **Too many layers.** A deep stack is hard to debug. Stack traces become long and hard to read.
- **Hiding state in decorators.** A caching decorator needs thread safety. Use a concurrent map or a real cache library.
- **Using it when a simple option is enough.** For cross-cutting work across many beans, Spring AOP may be a better fit.
- **Confusing it with Proxy.** Both wrap an object. A proxy controls access. A decorator adds behavior.

## Cheat sheet

- **Goal:** add behavior to an object without changing its class.
- **Structure:** decorator implements interface X and holds an X.
- **Method flow:** pre-work, call `delegate`, post-work.
- **Stacking:** `new A(new B(new C()))`. The outer layer runs first.
- **Prefer it over:** subclass combinations such as `LoggingRetrySender`.
- **Good uses:** logging, retry, caching, metrics, validation, auth.
- **JDK examples:** `BufferedReader`, `DataInputStream`, `Collections.synchronizedList`.
- **Spring:** build the chain in `@Configuration` and mark the outer bean `@Primary`.
- **Watch out for:** wrapper order, deep stacks, and thread safety.
- **Test tip:** test each decorator alone with a fake delegate.