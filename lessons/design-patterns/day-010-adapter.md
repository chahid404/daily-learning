## Why it matters

Real systems use code you do not own. Examples are a payment SDK, a legacy SOAP client, or another team's library.

Their method names, types, and errors rarely match your design. If you call them directly, their API spreads through your code.

When the vendor changes or you switch vendors, you edit many files. The Adapter pattern keeps that change in one place.

## Core idea

An **Adapter** is a class that converts one interface into another. Your code calls the interface it expects. The adapter translates the call for the class that does the work.

**Everyday example:** You travel from the US to Germany. Your laptop charger has a US plug. The wall socket is European.

You do not rebuild the charger or the wall. You use a small travel plug. The laptop still works the same way. The wall still works the same way. Only the plug changes the shape.

In code, your app is the laptop. The vendor library is the wall. The adapter is the travel plug.

Key terms:
- **Target**: the interface your code wants to use.
- **Adaptee**: the existing class with the wrong interface.
- **Client**: the code that uses the target.

## How it works

1. Define the target interface in your own domain words.
2. Keep the adaptee as it is. You often cannot change it.
3. Write an adapter that implements the target.
4. The adapter holds a reference to the adaptee. This is called composition.
5. Each adapter method converts input, calls the adaptee, and converts the result.
6. The client only knows the target interface.

![Diagram 1](img/day-010-adapter-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
classDiagram
    class OrderService {
        -PaymentGateway gateway
        +checkout(orderId, amount)
    }
    class PaymentGateway {
        <<interface>>
        +pay(orderId, amount, currency) PaymentResult
    }
    class AcmeBankAdapter {
        -AcmeBankClient client
        +pay(orderId, amount, currency) PaymentResult
    }
    class AcmeBankClient {
        +makePayment(account, amountInCents, ccy) AcmeResponse
    }
    OrderService --> PaymentGateway : uses
    AcmeBankAdapter ..|> PaymentGateway : implements
    AcmeBankAdapter --> AcmeBankClient : wraps
```

</details>

`OrderService` never sees `AcmeBankClient`. To change vendor, write a new adapter and swap the bean.

## Java / Spring example

The example uses Spring Boot and Java 17. It shows all files together. In a real project, put each type in its own file.

```java
import java.math.BigDecimal;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;

// ---------- Target: what our app wants ----------
interface PaymentGateway {
    PaymentResult pay(String orderId, BigDecimal amount, String currency);
}

record PaymentResult(boolean success, String reference) {}

// ---------- Adaptee: third-party code, we cannot change it ----------
record AcmeResponse(int statusCode, String txId) {}

class AcmeBankClient {
    public AcmeResponse makePayment(String account, long amountInCents, String ccy) {
        System.out.println("Acme called: account=" + account
                + ", cents=" + amountInCents + ", ccy=" + ccy);
        return new AcmeResponse(0, "TX-" + account); // 0 means OK
    }
}

// ---------- Adapter ----------
@Component
class AcmeBankAdapter implements PaymentGateway {

    private final AcmeBankClient client;

    AcmeBankAdapter(AcmeBankClient client) {
        this.client = client;
    }

    @Override
    public PaymentResult pay(String orderId, BigDecimal amount, String currency) {
        long cents = amount.movePointRight(2).longValueExact(); // BigDecimal -> cents
        AcmeResponse response = client.makePayment(orderId, cents, currency);
        return new PaymentResult(response.statusCode() == 0, response.txId());
    }
}

// ---------- Client ----------
@Service
class OrderService {

    private final PaymentGateway gateway;

    OrderService(PaymentGateway gateway) {
        this.gateway = gateway;
    }

    PaymentResult checkout(String orderId, BigDecimal amount) {
        return gateway.pay(orderId, amount, "EUR");
    }
}

// ---------- Wiring and demo ----------
@SpringBootApplication
public class AdapterDemoApplication {

    @Bean
    AcmeBankClient acmeBankClient() {
        return new AcmeBankClient();
    }

    @Bean
    CommandLineRunner demo(OrderService orderService) {
        return args -> {
            PaymentResult result = orderService.checkout("ORD-1", new BigDecimal("25.99"));
            System.out.println("Result: " + result);
        };
    }

    public static void main(String[] args) {
        SpringApplication.run(AdapterDemoApplication.class, args);
    }
}
```

**What it prints** (after the Spring startup logs):

```text
Acme called: account=ORD-1, cents=2599, ccy=EUR
Result: PaymentResult[success=true, reference=TX-ORD-1]
```

The adapter does three conversions:
- It changes `BigDecimal` to cents.
- It changes the order ID into the vendor's account field.
- It changes a status code into a `boolean`.

`OrderService` knows none of this. Spring injects `AcmeBankAdapter` because it is the only `PaymentGateway` bean.

## Common mistakes

- **Leaking vendor types.** If `PaymentGateway` returns `AcmeResponse`, the adapter has no value. Return your own types.
- **Putting business rules in the adapter.** The adapter only translates. Keep discounts, limits, and retries in your services.
- **Skipping error mapping.** Vendors throw their own exceptions. Convert them to your domain exceptions inside the adapter.
- **Making one huge adapter.** If the target interface grows too large, split it into smaller interfaces.
- **Confusing it with Facade or Decorator.** Adapter changes an interface to match another. Facade simplifies a complex subsystem. Decorator adds behavior and keeps the same interface.
- **Using `double` for money in the conversion.** Use `BigDecimal` and exact conversion, as in the example. Rounding errors cost real money.
- **Not testing the adapter.** Write a unit test with a fake or mocked adaptee. Check each conversion and error case.

## Cheat sheet

- **Goal:** make an incompatible class fit the interface your code expects.
- **Parts:** client, target interface, adapter, adaptee.
- **Style:** prefer composition. The adapter holds the adaptee.
- **Adapter does:** convert input, call the adaptee, convert output and errors.
- **Adapter does not:** hold business logic.
- **Spring:** make the adapter a `@Component`. Inject the target interface into clients.
- **Use it for:** third-party SDKs, legacy systems, and vendor changes.
- **Benefit:** a vendor change touches one class.
- **Test:** mock the adaptee and verify the translation.
- **Compare:** Facade simplifies. Decorator adds behavior. Adapter converts.