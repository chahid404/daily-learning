## Why it matters

A topic is the main unit in Kafka. Every message you send goes to a topic. Every message you read comes from a topic.

Your topic design affects many things:

- **Ordering:** Kafka keeps order only inside one partition.
- **Speed:** More partitions allow more consumers to read in parallel.
- **Safety:** The replication factor decides if you lose data when a broker fails.
- **Cost:** Retention settings decide how much disk you use.

Changing these settings later is hard. You can add partitions, but you cannot remove them. Adding partitions also changes which partition a key maps to.

## Core idea

A **topic** is a named log of messages. Producers append messages to the end. Consumers read from it at their own pace. Kafka does not delete a message when someone reads it. It deletes messages only by retention rules, such as "after 7 days".

A topic is split into **partitions**. A partition is one ordered, append-only log. Each message in a partition has a number called an **offset**.

**Everyday example:** Think of a topic as a newspaper, such as "City News". Each partition is one printed edition line, with numbered pages. Readers keep a bookmark at their page. Reading a page does not remove it. Two readers can have different bookmarks. The newspaper recycles old issues after a fixed time.

## How it works

**Partitions and keys.** The producer picks a partition for each message.

- If the message has a **key**, Kafka hashes the key. The same key always goes to the same partition (while the partition count stays the same).
- If there is no key, Kafka spreads messages across partitions.

**Ordering.** Messages with the same key keep their order. Messages in different partitions have no global order.

**Replication.** Each partition has copies on several brokers (Kafka servers). One copy is the **leader**. The others are **followers**. Producers and consumers talk to the leader. If the leader fails, a follower takes over. A common setup is replication factor 3.

**Consumer groups.** A **consumer group** is a set of consumers that share the work. Kafka gives each partition to only one consumer in the group. So the maximum useful number of consumers in a group is the number of partitions.

**Retention.** Kafka removes old data by time (`retention.ms`) or size (`retention.bytes`). A **compacted** topic keeps only the latest message per key.

![Diagram 1](img/day-020-topics-1.png)

<details>
<summary>Diagram source</summary>

```mermaid
sequenceDiagram
    participant P as Producer
    participant L as Broker (leader of orders-1)
    participant F as Broker (follower of orders-1)
    participant C as Consumer (group billing)

    P->>P: hash(key "user-42") = partition 1
    P->>L: send message to orders, partition 1
    L->>L: append at offset 105
    L->>F: replicate message
    F-->>L: ack
    L-->>P: ack (offset 105)
    C->>L: poll from offset 105
    L-->>C: message
    C->>L: commit offset 106
```

</details>

## Java / Spring example

This example uses Spring Boot with `spring-kafka`. It creates a topic, sends keyed messages, and reads them.

`application.properties`:

```properties
spring.kafka.bootstrap-servers=localhost:9092
spring.kafka.consumer.group-id=billing
spring.kafka.consumer.auto-offset-reset=earliest
spring.kafka.consumer.key-deserializer=org.apache.kafka.common.serialization.StringDeserializer
spring.kafka.consumer.value-deserializer=org.apache.kafka.common.serialization.StringDeserializer
spring.kafka.producer.key-serializer=org.apache.kafka.common.serialization.StringSerializer
spring.kafka.producer.value-serializer=org.apache.kafka.common.serialization.StringSerializer
```

`TopicDemoApplication.java`:

```java
package demo;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Component;

@SpringBootApplication
public class TopicDemoApplication {

    public static void main(String[] args) {
        SpringApplication.run(TopicDemoApplication.class, args);
    }

    // Spring creates the topic at startup if it does not exist.
    @Bean
    NewTopic ordersTopic() {
        return TopicBuilder.name("orders")
                .partitions(3)
                .replicas(1) // use 3 in production
                .config("retention.ms", "604800000") // 7 days
                .build();
    }

    // Sends 6 messages with 2 different keys.
    @Bean
    CommandLineRunner sender(KafkaTemplate<String, String> template) {
        return args -> {
            for (int i = 1; i <= 3; i++) {
                template.send("orders", "user-1", "order-" + i + " from user-1");
                template.send("orders", "user-2", "order-" + i + " from user-2");
            }
        };
    }
}

@Component
class OrderListener {

    @KafkaListener(topics = "orders")
    void onMessage(@Payload String value,
                   @Header(KafkaHeaders.RECEIVED_KEY) String key,
                   @Header(KafkaHeaders.RECEIVED_PARTITION) int partition,
                   @Header(KafkaHeaders.OFFSET) long offset) {
        System.out.println(key + " -> partition " + partition
                + ", offset " + offset + ": " + value);
    }
}
```

**What it prints** (partition numbers can differ on your machine):

```text
user-1 -> partition 2, offset 0: order-1 from user-1
user-1 -> partition 2, offset 1: order-2 from user-1
user-1 -> partition 2, offset 2: order-3 from user-1
user-2 -> partition 0, offset 0: order-1 from user-2
user-2 -> partition 0, offset 1: order-2 from user-2
user-2 -> partition 0, offset 2: order-3 from user-2
```

Each key always lands in one partition. Its messages stay in order. Lines from different keys can appear mixed together.

## Common mistakes

- **Too few partitions.** You cannot add consumers beyond the partition count. Plan for future load.
- **Too many partitions.** Each partition costs memory, file handles, and recovery time. More is not always better.
- **Adding partitions later and expecting order.** The key-to-partition mapping changes. Old and new messages for one key can sit in different partitions.
- **No key when order matters.** Without a key, messages for one entity can go to different partitions. Order is lost.
- **Replication factor 1 in production.** One broker failure can lose data. Use 3 with `min.insync.replicas=2`.
- **Hot keys.** If one key sends most traffic, one partition gets overloaded.
- **Relying on auto topic creation.** A typo in a topic name can silently create a new topic. Create topics in code or in infrastructure tools.
- **Thinking a read deletes a message.** It does not. Only retention or compaction removes data.

## Cheat sheet

| Concept | Key point |
|---|---|
| Topic | Named log of messages |
| Partition | Ordered, append-only log; unit of parallelism |
| Offset | Message position inside one partition |
| Key | Same key goes to same partition |
| Ordering | Guaranteed only inside one partition |
| Replication factor | Number of copies of each partition (use 3) |
| Leader / follower | Clients use the leader; followers copy it |
| Consumer group | Each partition goes to one consumer per group |
| Max consumers per group | Equal to the partition count |
| `retention.ms` | How long Kafka keeps messages |
| `cleanup.policy=compact` | Keep only the latest message per key |
| Partitions | Can add, cannot remove |

**Rule of thumb:** Choose the key by what must stay in order. Choose the partition count by the parallelism you need. Choose replication by how much data loss you can accept.