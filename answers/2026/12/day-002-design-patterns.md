# Day 002 · Factory Pattern in Java and Spring: Quiz

Score: 5/5

### 1. ✅

What is the main purpose of a factory according to the lesson?

- **A.** To make object creation faster at runtime
- **B.** To hide which concrete class is created and how
- **C.** To replace all constructors in the codebase
- **D.** To guarantee that objects are immutable

Your answer: `B` · Correct: `B`

A factory centralizes creation so callers ask for what they need and receive an interface, without knowing the concrete class. Speed and immutability are not its goals.

### 2. ✅

When is a factory usually worth writing, according to the rule of thumb?

- **A.** Whenever you create any object at all
- **B.** When the class to create depends on runtime data or construction is complex
- **C.** Only when you need the Abstract Factory pattern
- **D.** When there is exactly one implementation and a simple constructor

Your answer: `B` · Correct: `B`

The lesson says to use a factory when the choice of class depends on runtime data or construction is complex. If the constructor is enough, use the constructor.

### 3. ✅

In the Spring example, why does NotifierFactory build its registry with Collectors.toUnmodifiableMap instead of a plain loop?

- **A.** It makes the beans lazy-loaded
- **B.** It fails fast at startup when two notifiers share the same channel
- **C.** It allows null values for unknown channels
- **D.** It creates new Notifier instances for each call

Your answer: `B` · Correct: `B`

toUnmodifiableMap throws on duplicate keys, so two beans for one channel are caught at startup rather than causing random behavior in production. The map itself does not create or lazy-load beans.

### 4. ✅

In the Spring example, the factory receives all Notifier beans through its constructor parameter `List<Notifier> ____`. Fill in the parameter name used in the constructor.

Your answer: `notifiers` · Correct: `notifiers`

The constructor is written as NotifierFactory(List<Notifier> notifiers), and the stream is built from that parameter. Spring injects every Notifier bean into this list.

### 5. ✅

A factory method in a plain factory creates a record from runtime data, like this:

```java
return switch (type) {
    case "circle" -> new ____(dims[0]);
    ...
};
```

Fill in the class name created for "circle".

Your answer: `Circle` · Correct: `Circle`

The switch returns a new Circle record built from dims[0], which is the concrete type hidden behind the Shape interface. The caller only ever sees Shape.
