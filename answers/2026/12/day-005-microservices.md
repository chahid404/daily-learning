# Day 005 · Microservices: Service Boundaries Quiz

3/3 correct

### 1. ✅ `C`

What should a service boundary follow in microservices?

- **A.** Technical layers such as controllers and repositories
- **B.** Database tables, one table for each service
- **C.** Business capabilities such as take payments or manage stock
- **D.** The size of the team that writes the code

Answer: `C`

A boundary should follow a business capability, which is something the company does. For example, "take payments" can be one service with its own data and rules.

### 2. ✅ `B`

Two services always change and deploy together. What does this most likely mean?

- **A.** The team should add more network calls between them
- **B.** The boundary is wrong, so the two parts may belong in one service
- **C.** The two services should share one database
- **D.** The boundary is correct, so keep both services as they are

Answer: `B`

When two services always change together, they are tightly coupled. Keeping those parts in one service lets one team change and deploy them alone.

### 3. ✅ `Each service should own its data to maintain loose coupling, encapsulate its internal state, and allow teams to independently evolve, scale, and deploy the service without impacting others. When two services share one database, schema changes in one service can unexpectedly break the other, creating tight coupling that forces coordinated deployments. Additionally, shared tables can lead to data contention, conflicting updates, and blurred business logic, making it unclear which service is responsible for maintaining data integrity.`

Explain in 2–3 sentences why a service should own its data. What goes wrong when two services share one database?

Answer: A service should own its data so it can change its tables without breaking others. If two services share one database, a change for one service can break the other. Other services should ask the owner through its API instead.


