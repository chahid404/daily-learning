# Day 009 · Load Balancing Basics Quiz

3/3 correct

### 1. ✅ `D`

Some requests take much longer than others. Which strategy is the best fit for spreading this traffic?

- **A.** Weighted round robin, giving strong servers more requests
- **B.** Round robin, sending requests in order
- **C.** IP hash, sending each client to the same server
- **D.** Least connections, picking the server with the fewest active requests

Answer: `D`

Least connections sends new work to the least busy server. Slow requests then do not pile up on one server. Round robin ignores how much work each server already has.

### 2. ✅ `B`

Why would you choose L7 load balancing instead of L4?

- **A.** It does not need health checks.
- **B.** It can route requests by HTTP path, such as /api and /images.
- **C.** It is faster because it skips the TCP layer.
- **D.** It works without reading any HTTP data.

Answer: `B`

L7 reads HTTP data like the URL path and headers. It can send /api and /images to different server groups. L4 only sees IP and port, so it cannot make that choice.

### 3. ✅ `Shallow`

A health check that only confirms the process is running can miss a broken database connection. This kind of check is called a ____ health check.

Answer: `shallow`

A shallow health check only tests that the process is up. A deeper check can also test the database and other needed parts. Use a deeper check when the server depends on them.
