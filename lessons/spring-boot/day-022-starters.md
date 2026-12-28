## Why it matters

A real project needs many libraries. A web app needs Spring MVC, Jackson, Tomcat, validation and logging. Each library has its own version, and not every version works with the others.

Starters solve this. You add one dependency, and Spring Boot gives you a set of libraries that work together.

You will meet starters in every Boot project. You also need to understand them when you debug a classpath problem, change the web server, or build a shared starter for your company.

## Core idea

A starter is a dependency that brings a whole group of dependencies. It contains almost no code. It is a list of libraries with tested versions.

**Everyday example:** Think about a meal kit box from a shop. You do not buy each item one by one. You pick "Pasta Dinner" and get pasta, sauce, cheese and herbs in the right amounts. A starter is the box. The libraries are the items inside.

The starter does not configure anything alone. Another part of Boot, called auto-configuration, looks at the libraries on the classpath. It creates beans for you. A bean is an object managed by Spring.

## How it works

Three parts work together:

1. **The starter POM.** It lists the libraries. For example, `spring-boot-starter-web` brings Spring MVC, Jackson, Tomcat and `spring-boot-starter`.
2. **Version management.** The `spring-boot-starter-parent` (or the Boot BOM) sets the versions. A BOM is a file that lists compatible versions. This is why you write no version number for starters.
3. **Auto-configuration.** At startup, Boot reads a list of auto-configuration classes. Each class has conditions, such as "create this bean only if this class is on the classpath".

Your own beans win. Most auto-configured beans use `@ConditionalOnMissingBean`. If you define the bean, Boot skips its own.

![Diagram 1](img/day-022-starters-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
flowchart TD
    A[Add starter to pom.xml] --> B[Maven resolves libraries]
    B --> C[Versions come from Boot BOM]
    C --> D[Jars are on the classpath]
    D --> E[App starts with @SpringBootApplication]
    E --> F[Boot reads AutoConfiguration.imports files]
    F --> G{Conditions match?}
    G -- "Class on classpath, no user bean" --> H[Boot creates the bean]
    G -- "Class missing or user bean exists" --> I[Boot skips the config]
    H --> J[App is ready]
    I --> J
```

</details>

Common starters:

- `spring-boot-starter-web`: REST and MVC apps.
- `spring-boot-starter-data-jpa`: JPA and Hibernate.
- `spring-boot-starter-validation`: Bean Validation.
- `spring-boot-starter-actuator`: health and metrics endpoints.
- `spring-boot-starter-test`: JUnit, Mockito, AssertJ.

## Java / Spring example

This example shows what a starter gives you. It prints the JSON mapper and the web server factory that Boot created.

`pom.xml` (only the important parts):

```xml
<parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.3.0</version>
</parent>

<dependencies>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
</dependencies>
```

`StarterDemoApplication.java`:

```java
package demo;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.web.servlet.server.ServletWebServerFactory;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class StarterDemoApplication {

    public static void main(String[] args) {
        SpringApplication.run(StarterDemoApplication.class, args);
    }

    @Bean
    CommandLineRunner show(ApplicationContext ctx) {
        return args -> {
            int mappers = ctx.getBeansOfType(ObjectMapper.class).size();
            String factory = ctx.getBean(ServletWebServerFactory.class)
                                .getClass().getSimpleName();

            System.out.println("ObjectMapper beans: " + mappers);
            System.out.println("Web server factory: " + factory);
        };
    }
}
```

**What it prints** (after the normal Boot logs):

```text
ObjectMapper beans: 1
Web server factory: TomcatServletWebServerFactory
```

You wrote no config for Jackson or Tomcat. The starter added the jars. Auto-configuration created the beans.

To use Undertow instead, exclude Tomcat and add the Undertow starter:

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-web</artifactId>
    <exclusions>
        <exclusion>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-tomcat</artifactId>
        </exclusion>
    </exclusions>
</dependency>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-undertow</artifactId>
</dependency>
```

Now the second line prints `UndertowServletWebServerFactory`. Your Java code does not change.

## Common mistakes

- **Setting versions on Boot-managed libraries.** A manual version can break the tested set. Let the BOM decide. Override only with a clear reason.
- **Adding a starter "just in case".** Each starter can turn on auto-configuration. For example, adding the JDBC or JPA starter without a datasource makes the app fail at startup.
- **Mixing `web` and `webflux` starters.** Boot then runs in Spring MVC mode. This surprises people who wanted reactive.
- **Not using the debug report.** Run with `--debug` to see which auto-configurations matched and which did not. Many people guess instead.
- **Putting a library into a starter name.** Third-party starters should be named `acme-spring-boot-starter`. The name `spring-boot-starter-acme` belongs to the Spring team.
- **Building a custom starter as one module with logic inside.** The usual way is two modules: an `autoconfigure` module with the code, and a thin `starter` module with the dependencies.
- **Forgetting the imports file in a custom starter.** Since Boot 2.7, list your class in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`. The old `spring.factories` way no longer works for this in Boot 3.

## Cheat sheet

- **Starter** = one dependency that brings many compatible libraries.
- **No versions needed** when you use `spring-boot-starter-parent` or the Boot BOM.
- **Starter alone does not configure.** Auto-configuration creates beans from conditions.
- **Key conditions:** `@ConditionalOnClass`, `@ConditionalOnMissingBean`, `@ConditionalOnProperty`.
- **Your bean wins** over the auto-configured one.
- **Swap parts** with `<exclusions>` plus another starter (Tomcat → Undertow or Jetty).
- **Debug:** run with `--debug` or use the Actuator `conditions` endpoint.
- **Custom starter:** make an `autoconfigure` module and a `starter` module. Register the class in `AutoConfiguration.imports`.
- **Naming:** official is `spring-boot-starter-*`. Third-party is `*-spring-boot-starter`.