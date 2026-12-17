# Day 006 · Spring Boot Auto-Configuration Daily Quiz

3/3 correct

### 1. ✅ `C`

What does `@ConditionalOnMissingBean` do on a default bean method?

- **A.** It deletes the user beans of that type.
- **B.** It always creates the bean.
- **C.** It creates the bean only if no bean of that type exists.
- **D.** It loads the class from the classpath.

Answer: `C`

This condition checks for an existing bean of the same type. If you already defined one, Spring Boot skips the default. It is like a hotel that skips its own kettle when you bring yours.

### 2. ✅ `A`

Your app defines its own bean with the same type as an auto-configured bean. What happens?

- **A.** The default bean is skipped and your bean is used.
- **B.** Both beans are created with no problem.
- **C.** The default bean replaces your bean.
- **D.** The app always fails to start.

Answer: `A`

Your beans are registered first. The default bean has `@ConditionalOnMissingBean`, so it does not create a second bean. Your bean is the one that the app uses.

### 3. ✅ `exclude`

To turn off one auto-configuration class, write this on your main class:

```java
@SpringBootApplication(____ = SomeAutoConfig.class)
```

Fill in the gap with the attribute name.

Answer: `exclude`

The `exclude` attribute removes one auto-configuration class from the startup. Use it when a default feature is not needed. Be careful, because excluding by accident can break a feature you need.
