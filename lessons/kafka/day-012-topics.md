## Why it matters

A topic is the main unit in Kafka. Every design choice starts with it. It decides how you scale, how you keep order, and how long you keep data.

Bad topic settings are hard to fix later. You cannot reduce partitions. Adding partitions changes which partition each key goes to. Short retention can delete data before a slow consumer reads it.

## Core idea

A **topic** is a named, append-only log of records. A **record** is one message with a key, a value, and a timestamp. Producers write to the end of the log. Consumers read from it at their own pace.

A topic is split into **partitions**. A partition is one ordered log inside the topic. Each record in a partition has an **offset**, which is its position number.

**Everyday example:** Think of a shop with three checkout lanes. The shop is the topic. Each lane is a partition. Customers in one lane are served in order. There is no order between different lanes. If a customer always uses the same lane, the shop keeps their purchases in order. Kafka does the same with the record key.

## How it works

- **Partitioning:** The producer hashes the key. The same key always goes to the same partition. Records with no key are spread across partitions.
- **Ordering:** Kafka keeps order only inside one partition. It does not keep order across the whole topic.
- **Replication:** Each partition is copied to several brokers. The **replication factor** is the number of copies. One copy is the **leader**. The others are **followers**.
- **Retention:** Kafka does not delete a record when a consumer reads it. It deletes by time or size. The default is 7 days. Many consumers can read the same data.
- **Consumer groups:** A consumer group shares the work of a topic. Each partition goes to only one consumer in the group. More consumers than partitions means some consumers sit idle.
- **Offsets:** Each group stores its own offset per partition. Groups do not affect each other.

![Diagram 1](img/day-012-topics-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
sequenceDiagram
    participant P as Producer
    participant T0 as Topic orders - partition 0
    participant T1 as Topic orders - partition 1
    participant C1 as Consumer A (group billing)
    participant C2 as Consumer B (group billing)

    P->>T0: send key=customer-1, offset 0
    P->>T1: send key=customer-2, offset 0
    P->>T0: send key=customer-1, offset 1
    C1->>T0: poll from last committed offset
    T0-->>C1: offset 0, offset 1 (in order)
    C2->>T1: poll from last committed offset
    T1-->>C2: offset 0
    C1->>T0: commit offset 2
    C2->>T1: commit offset 1
```

</details>

## Java / Spring example

This example uses Spring Boot with `spring-kafka`. It creates a topic, sends four records, and reads them.

`application.properties`:

```properties
spring.kafka.bootstrap-servers=localhost:9092
spring.kafka.consumer.group-id=billing
spring.kafka.consumer.auto-offset-reset=earliest
```

Spring Boot uses String serializers and deserializers by default, so we do not set them.

```java
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.common.config.TopicConfig;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaTemplate;

@SpringBootApplication
public class OrdersApp {

    public static void main(String[] args) {
        SpringApplication.run(OrdersApp.class, args);
    }

    // Spring creates this topic at startup if it does not exist.
    @Bean
    NewTopic ordersTopic() {
        return TopicBuilder.name("orders")
                .partitions(3)
                .replicas(1) // use 3 in production
                .config(TopicConfig.RETENTION_MS_CONFIG, "604800000") // 7 days
                .build();
    }

    // Send four records when the app starts.
    @Bean
    ApplicationRunner sender(KafkaTemplate<String, String> template) {
        return args -> {
            template.send("orders", "customer-1", "order-100 created");
            template.send("orders", "customer-2", "order-101 created");
            template.send("orders", "customer-1", "order-100 paid");
            template.send("orders", "customer-1", "order-100 shipped");
        };
    }

    @KafkaListener(topics = "orders")
    void onOrder(ConsumerRecord<String, String> record) {
        System.out.printf("key=%s partition=%d offset=%d value=%s%n",
                record.key(), record.partition(), record.offset(), record.value());
    }
}
```

**What it prints:** The partition numbers can differ on your machine. The pattern is always the same.

```text
key=customer-1 partition=2 offset=0 value=order-100 created
key=customer-1 partition=2 offset=1 value=order-100 paid
key=customer-1 partition=2 offset=2 value=order-100 shipped
key=customer-2 partition=0 offset=0 value=order-101 created
```

All `customer-1` records land in one partition. They arrive in the order they were sent. The `customer-2` record may arrive before or after them, because it is in another partition.

## Common mistakes

- **Expecting order across the topic.** Order exists only inside one partition. Pick a key that groups records that must stay in order.
- **Too few partitions.** Partitions limit your consumer parallelism. Plan for future load.
- **Adding partitions later without thought.** The key-to-partition mapping changes. Order for existing keys can break.
- **Replication factor 1 in production.** One broker failure then loses data. Use 3 with `min.insync.replicas=2`.
- **Relying on auto topic creation.** A typo in a topic name creates a new empty topic. Create topics on purpose, in code or with infrastructure tools.
- **Thinking retention depends on consumers.** Kafka deletes by time or size. A slow consumer can lose data that expired.
- **Using a bad key.** One very common key sends most traffic to one partition. This is called a hot partition.

## Cheat sheet

- **Topic:** a named log of records, split into partitions.
- **Partition:** an ordered log. It is the unit of parallelism and ordering.
- **Offset:** the position of a record in one partition.
- **Key:** the same key goes to the same partition.
- **Replication factor:** copies per partition. Use 3 in production.
- **Retention:** delete by time or size, not by reading. Default is 7 days.
- **Consumer group:** each partition goes to one consumer in the group.
- **Max parallelism:** the number of partitions in the topic.
- **Spring:** use `TopicBuilder` to define topics and `@KafkaListener` to read.
- **Rule:** you can add partitions, but you cannot remove them.