# Spring Boot Auto-Configuration

## Why it matters

Spring Boot starts your app with almost no setup. You add a dependency, and a `DataSource` or a web server appears. This is auto-configuration.

You need to understand it when things go wrong. Why did this bean appear? Why did my config not apply? Why do two beans conflict?

If you know the rules, you can debug in minutes. You can also write your own starters for your team.

## Core idea

Auto-configuration means: "Spring Boot creates beans for you, but only if certain conditions are true."

**Everyday example:** Think of a hotel room. The hotel puts a standard desk, lamp and kettle in every room. If you bring your own kettle, the staff takes theirs away. The hotel gives defaults, and your choices win.

Spring Boot works the same way:

- It looks at your classpath (the libraries in your app).
- It looks at your properties and your own beans.
- It adds default beans only when they make sense.
- If you define your own bean, the default backs off.

## How it works

Here are the main steps:

1. You use `@SpringBootApplication`. It includes `@EnableAutoConfiguration`.
2. Spring Boot reads a list of auto-configuration classes. In Boot 3, this list is in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`.
3. Each class is a normal `@Configuration` class with conditions.
4. Spring checks each condition. If all pass, the beans are created.
5. Your own beans are registered first. Conditions like `@ConditionalOnMissingBean` see them and skip the default.

Common conditions:

- `@ConditionalOnClass`: a class is on the classpath.
- `@ConditionalOnMissingBean`: no bean of this type exists yet.
- `@ConditionalOnProperty`: a property has a given value.
- `@ConditionalOnWebApplication`: the app is a web app.

![Diagram 1](img/day-006-auto-configuration-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
flowchart TD
    A[App starts with @SpringBootApplication] --> B[Read AutoConfiguration.imports]
    B --> C[Pick next auto-configuration class]
    C --> D{@ConditionalOnClass passes?}
    D -- No --> H[Skip class]
    D -- Yes --> E{@ConditionalOnProperty passes?}
    E -- No --> H
    E -- Yes --> F{@ConditionalOnMissingBean passes?}
    F -- No: user bean exists --> H
    F -- Yes --> G[Create default bean]
    G --> I{More classes?}
    H --> I
    I -- Yes --> C
    I -- No --> J[Context ready]
```

</details>

## Java / Spring example

This example makes a small auto-configuration. It creates a `Greeter` bean. The bean backs off if you define your own.

```java
// Greeter.java
public class Greeter {
    private final String greeting;

    public Greeter(String greeting) {
        this.greeting = greeting;
    }

    public String greet(String name) {
        return greeting + ", " + name + "!";
    }
}
```

```java
// GreeterAutoConfiguration.java
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;

@AutoConfiguration
@ConditionalOnProperty(prefix = "greeter", name = "enabled",
                       havingValue = "true", matchIfMissing = true)
public class GreeterAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean
    public Greeter greeter() {
        return new Greeter("Hello");
    }
}
```

Register it in this file:

`src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`

```text
com.example.GreeterAutoConfiguration
```

Use it in an app:

```java
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class DemoApp {

    public static void main(String[] args) {
        SpringApplication.run(DemoApp.class, args);
    }

    @Bean
    CommandLineRunner run(Greeter greeter) {
        return args -> System.out.println(greeter.greet("Ana"));
    }
}
```

**What it prints:** `Hello, Ana!`

Now add your own bean in `DemoApp`:

```java
@Bean
Greeter customGreeter() {
    return new Greeter("Hi");
}
```

It now prints `Hi, Ana!`. The default bean backs off because of `@ConditionalOnMissingBean`.

If you set `greeter.enabled=false`, the default bean is not created. Without your own bean, the app fails to start because `Greeter` is missing.

To see what happened, run with `--debug`. Spring prints a condition evaluation report. It lists which configurations matched and which did not.

## Common mistakes

- **Using `@ComponentScan` for auto-configuration classes.** Scanning can load them too early or in the wrong order. Register them in the `.imports` file instead.
- **Forgetting `@ConditionalOnMissingBean`.** Your default then clashes with user beans. This causes `NoUniqueBeanDefinitionException`.
- **Using the old `spring.factories` file in Boot 3.** Boot 3 no longer reads auto-configuration from it. Use the `.imports` file.
- **Defining your bean too late or in a weak way.** A user bean with a different type may not stop the default. Check the bean's return type.
- **Guessing why a bean is missing.** Use `--debug` or the Actuator `conditions` endpoint. Do not guess.
- **Excluding by accident.** `@SpringBootApplication(exclude = ...)` or `spring.autoconfigure.exclude` can turn off a needed feature.

## Cheat sheet

- `@SpringBootApplication` = `@Configuration` + `@EnableAutoConfiguration` + `@ComponentScan`.
- Auto-configuration classes are listed in `AutoConfiguration.imports` (Boot 3).
- Use `@AutoConfiguration` on your own classes.
- Your beans win over defaults.
- Key conditions: `OnClass`, `OnMissingBean`, `OnProperty`, `OnWebApplication`.
- Debug with `--debug` or `/actuator/conditions`.
- Turn off one class: `@SpringBootApplication(exclude = X.class)`.
- Turn off by property: `spring.autoconfigure.exclude=...`.
- Use `matchIfMissing = true` to enable a feature by default.