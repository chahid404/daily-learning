# Day 004 · Singleton Pattern: Scope, Safety and Spring

2/3 correct

### 1. ✅ `C`

In plain Java, a hand-built singleton is unique within which scope?

- **A.** Per thread
- **B.** Per HTTP request
- **C.** Per ClassLoader
- **D.** Per method call

Answer: `C`

A plain Java singleton is unique per ClassLoader, not per thread or per request. App servers and OSGi can load the same class more than once, which creates more instances.

### 2. ✅ `A`

Why does the holder idiom avoid the need for explicit synchronization?

- **A.** The JVM initializes a class lazily and only once, under a lock
- **B.** It uses a volatile field for the instance
- **C.** It copies the instance on every call to getInstance()
- **D.** The instance is created at application startup

Answer: `A`

The nested Holder class is loaded only when getInstance() first touches it. The JVM guarantees that class initialization happens exactly once, so no extra locking is needed.

### 3. ⏭️ Skipped

A serializable singleton class must prevent a second instance on deserialization. You do this by implementing a method named ____ that returns the existing instance.

Answer: `readResolve`

Java calls readResolve() after deserializing an object and uses its return value instead. Returning the existing singleton prevents a second instance from being exposed.
