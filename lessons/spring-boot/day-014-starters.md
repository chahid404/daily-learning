## Why it matters

A Spring app needs many libraries. A web app needs Spring MVC, Jackson, Tomcat, validation and logging. Each library has its own version, and the versions must work together.

Starters solve this. You add one dependency and get a tested set of libraries. Spring Boot also configures them for you.

This gives you:

- Fewer lines in `pom.xml` or `build.gradle`.
- No version conflicts between Spring libraries.
- Working defaults from the first run.
- A clear way to see what your app can do, because the starter list shows it.

## Core idea

A **starter** is a dependency that pulls in a group of libraries for one purpose. Examples are web, JPA, security and testing. A starter holds almost no code. It lists other dependencies.

**Everyday example:** Think of a meal kit box. You can buy flour, eggs, milk and sugar one by one and check each recipe. Or you can order one "pancake box" with all the parts in the right amounts. A starter is the pancake box for your project.

Starters work together with **auto-configuration**. This is Spring Boot code that creates beans for you when it finds certain libraries on the classpath. The starter brings the libraries. Auto-configuration sets them up.

## How it works

Three parts work together:

1. **Version management.** `spring-boot-starter-parent` (or the `spring-boot-dependencies` BOM) sets the versions of many libraries. A BOM is a "bill of materials", a list of tested versions. You skip the `<version>` tag for these libraries.
2. **Transitive dependencies.** The starter lists the libraries it needs. Maven or Gradle downloads them for you.
3. **Auto-configuration.** Spring Boot reads a list of auto-configuration classes. In Boot 3 the list is in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`. Each class has conditions. If the conditions match, Boot creates the beans.

![Diagram 1](img/day-014-starters-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
flowchart TD
    A[Add spring-boot-starter-web to build file] --> B[Build tool downloads Spring MVC, Jackson, Tomcat]
    B --> C[App starts with @SpringBootApplication]
    C --> D[Boot reads the auto-configuration list]
    D --> E{ConditionalOnClass: library on classpath?}
    E -- No --> F[Skip this auto-configuration]
    E -- Yes --> G{ConditionalOnMissingBean: did you define your own bean?}
    G -- Yes --> H[Use your bean, back off]
    G -- No --> I[Create the default bean]
    H --> J[Application context is ready]
    I --> J
    F --> J
```

</details>

The key point is the "back off" rule. Your own bean always wins over the default one.

## Java / Spring example

This app uses only `spring-boot-starter-web`. It checks which beans Boot created.

`pom.xml` (short version):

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

Notice that the starter has no `<version>`. The parent sets it.

`StarterDemoApplication.java`:

```java
package demo;

import javax.sql.DataSource;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.web.servlet.DispatcherServlet;

@SpringBootApplication
public class StarterDemoApplication {

    public static void main(String[] args) {
        SpringApplication.run(StarterDemoApplication.class, args);
    }

    @Bean
    CommandLineRunner showBeans(ApplicationContext ctx) {
        return args -> {
            System.out.println("DispatcherServlet present: " + has(ctx, DispatcherServlet.class));
            System.out.println("ObjectMapper present: " + has(ctx, ObjectMapper.class));
            System.out.println("DataSource present: " + has(ctx, DataSource.class));
        };
    }

    private static boolean has(ApplicationContext ctx, Class<?> type) {
        return ctx.getBeanNamesForType(type).length > 0;
    }
}
```

**What it prints** (after the normal Spring log lines):

```text
DispatcherServlet present: true
ObjectMapper present: true
DataSource present: false
```

Tomcat also starts on port 8080. The web starter brought Spring MVC and Jackson, so those beans exist. No database library is on the classpath, so Boot skips the `DataSource`.

Now add `spring-boot-starter-data-jpa` and the H2 database driver. Run the app again. The last line changes to `DataSource present: true`. You wrote no configuration. Only the classpath changed.

## Common mistakes

- **Adding a version to a managed library.** This can break the tested set. Remove the version unless you have a reason.
- **Mixing `starter-web` and `starter-webflux`.** Spring MVC wins and the app runs as a servlet app. This often surprises people.
- **Adding starters you do not use.** Each starter adds jars and auto-configuration. Your app starts slower and has a larger attack surface.
- **Using `starter-test` without test scope.** It must not go into your production jar. The parent already sets the scope when you use the normal setup.
- **Changing the web server the wrong way.** To use Jetty, exclude `spring-boot-starter-tomcat` and add `spring-boot-starter-jetty`. Adding Jetty alone is not enough.
- **Guessing why a bean is missing.** Run the app with `--debug`. Boot prints a conditions report. It shows which auto-configurations matched and which did not.
- **Naming a custom starter `spring-boot-starter-*`.** This prefix is for the Spring team. Use `yourname-spring-boot-starter`.

## Cheat sheet

- **Starter** = one dependency that brings a set of matched libraries.
- **Auto-configuration** = Boot creates default beans based on the classpath.
- **Parent or BOM** = sets library versions. Skip `<version>` for managed libraries.
- **Common starters:** `web`, `data-jpa`, `security`, `validation`, `actuator`, `test`.
- **Back off rule:** your own bean replaces the default bean (`@ConditionalOnMissingBean`).
- **Auto-config list (Boot 3):** `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`.
- **Debug tool:** start with `--debug` or set `debug=true` to see the conditions report.
- **Exclude a class:** `@SpringBootApplication(exclude = SomeAutoConfiguration.class)`.
- **Custom starter:** one starter module (dependencies only) plus one autoconfigure module (code and conditions).
- **Rule of thumb:** add only the starters you need, and let the parent manage versions.