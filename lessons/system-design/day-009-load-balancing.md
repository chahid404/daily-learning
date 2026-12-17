## Why it matters

One server cannot handle all traffic forever. It can fail, or it can become too slow.

A **load balancer** is a component that receives requests and sends them to one of many servers. It gives you three things:

- **Scale:** add servers to handle more traffic.
- **Availability:** if one server dies, others keep working.
- **Safe deploys:** you can take servers out one by one during a release.

In interviews and in real designs, almost every service sits behind a load balancer.

## Core idea

Think about a supermarket with many checkout lanes. One person at the entrance points each customer to a lane. The person avoids closed lanes. The person also tries not to send everyone to the same lane.

The load balancer is that person. The lanes are your servers. A closed lane is an unhealthy server.

The balancer needs two things:

- A **strategy** to pick a server.
- A **health check** to know which servers are alive.

## How it works

Common strategies:

- **Round robin:** send requests to servers in order. Simple and fair when requests cost the same.
- **Weighted round robin:** stronger servers get more requests.
- **Least connections:** pick the server with the fewest active requests. Good when requests have different cost.
- **IP hash or consistent hashing:** the same client or key goes to the same server. Useful for caches.

Common layers:

- **L4** balances by IP and port (TCP). It is fast and simple.
- **L7** reads HTTP data like path and headers. It can route `/api` and `/images` to different server groups.

Other key points:

- **Health checks** call an endpoint like `/actuator/health` every few seconds. Failed servers leave the pool.
- **Sticky sessions** send a user to the same server. Avoid them if you can. Store session data in Redis instead.
- The load balancer itself can fail. Run at least two, or use a managed one.
- **Client-side balancing** means the caller picks the server. Spring Cloud LoadBalancer does this.

![Diagram 1](img/day-009-load-balancing-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
flowchart TD
    C[Clients] --> LB[Load balancer]
    HC[Health checker] -.checks.-> S1
    HC -.checks.-> S2
    HC -.checks.-> S3
    LB -->|round robin| S1[app-1 healthy]
    LB -->|round robin| S2[app-2 down]
    LB -->|round robin| S3[app-3 healthy]
    S1 --> DB[(Database)]
    S3 --> DB
    S2 -. removed from pool .-> LB
```

</details>

## Java / Spring example

This plain Java code shows round robin with a health check. It skips unhealthy servers.

```java
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

public class RoundRobinDemo {

    record Server(String name, boolean healthy) {}

    static class RoundRobinBalancer {
        private final List<Server> servers;
        private final AtomicInteger counter = new AtomicInteger();

        RoundRobinBalancer(List<Server> servers) {
            this.servers = servers;
        }

        Server next() {
            for (int i = 0; i < servers.size(); i++) {
                int index = Math.floorMod(counter.getAndIncrement(), servers.size());
                Server server = servers.get(index);
                if (server.healthy()) {
                    return server;
                }
            }
            throw new IllegalStateException("No healthy server");
        }
    }

    public static void main(String[] args) {
        var balancer = new RoundRobinBalancer(List.of(
                new Server("app-1", true),
                new Server("app-2", false),
                new Server("app-3", true)));

        for (int i = 1; i <= 6; i++) {
            System.out.println("Request " + i + " -> " + balancer.next().name());
        }
    }
}
```

It prints:

```text
Request 1 -> app-1
Request 2 -> app-3
Request 3 -> app-1
Request 4 -> app-3
Request 5 -> app-1
Request 6 -> app-3
```

`app-2` is down, so it never gets traffic. `AtomicInteger` keeps the counter safe when many threads call `next()`.

In a real Spring Boot system, you often use Spring Cloud LoadBalancer. You mark a `RestClient.Builder` or `WebClient.Builder` bean with `@LoadBalanced`. Then you call `http://service-name/path`. Spring picks an instance from service discovery.

## Common mistakes

- **No health checks.** The balancer keeps sending traffic to dead servers.
- **Shallow health checks.** A check that only says "process is up" misses a broken database connection.
- **Sticky sessions by default.** One server gets overloaded, and a crash loses user sessions.
- **Round robin for uneven requests.** Slow requests pile up on one server. Use least connections.
- **One load balancer only.** It becomes a single point of failure.
- **Long timeouts and no retry limits.** Retries can multiply load and cause an outage.
- **Ignoring graceful shutdown.** Remove the server from the pool first. Then finish in-flight requests. Then stop.

## Cheat sheet

- Load balancer: spreads requests across servers, hides failures.
- L4: IP and port, fast. L7: HTTP aware, flexible routing.
- Round robin: simple. Least connections: better for uneven work.
- Hashing: same key goes to the same server.
- Health check: remove bad servers, add them back when healthy.
- Keep services stateless. Store sessions in Redis or a database.
- Run more than one load balancer.
- Server-side: Nginx, HAProxy, cloud load balancers. Client-side: Spring Cloud LoadBalancer.