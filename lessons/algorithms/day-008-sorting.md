## Why it matters

Sorting is everywhere in backend work. You sort query results, merge event streams, rank search hits, and prepare data for binary search.

Most of the time you call `list.sort(...)`. But you still need to know what it does. Then you can pick the right comparator, keep results stable, and predict cost on large data.

Sorting also shows a key idea: divide and conquer. Merge sort is the cleanest example.

## Core idea

Comparison sorts cannot beat **O(n log n)** in the worst case. Merge sort reaches that limit. It splits the data in half, sorts each half, and merges the two sorted halves.

**Everyday example:** Two friends each have a sorted pile of exam papers. You want one sorted pile. You look at the top paper of each pile and take the lower score. You repeat until both piles are empty. That is the merge step.

Another term matters here: a sort is **stable** if equal items keep their original order. Imagine a list already sorted by name. You then sort it by city. A stable sort keeps names in order inside each city.

## How it works

Merge sort has two phases:

1. **Split** the array until each part has 0 or 1 items. Such a part is already sorted.
2. **Merge** neighbor parts. Compare the front items and copy the smaller one.

Cost:

- There are about log n levels of splitting.
- Each level does O(n) work in merging.
- Total time is O(n log n). Extra memory is O(n).

For equal items, take the left one first. That keeps the sort stable.

Trace for `[5, 2, 9, 1, 5, 6]`:

```text
SPLIT
[5, 2, 9, 1, 5, 6]
[5, 2, 9]        [1, 5, 6]
[5] [2, 9]       [1] [5, 6]
[5] [2] [9]      [1] [5] [6]

MERGE
[2] + [9]            -> [2, 9]
[5] + [2, 9]         -> [2, 5, 9]
[5] + [6]            -> [5, 6]
[1] + [5, 6]         -> [1, 5, 6]

FINAL MERGE: [2, 5, 9] + [1, 5, 6]
 left  right  take
  2     1      1      (1 < 2)
  2     5      2      (2 < 5)
  5     5      5(L)   (equal: take left, stable)
  9     5      5(R)
  9     6      6
  9     -      9      (right side is empty)

Result: [1, 2, 5, 5, 6, 9]
```

What Java uses:

- `Arrays.sort(int[])` and other primitive arrays use dual-pivot quicksort. It is fast, but stability does not matter for primitives.
- `Arrays.sort(Object[])`, `List.sort`, and `Collections.sort` use **TimSort**. TimSort is a stable merge sort that is fast on data that is already partly sorted.

## Java / Spring example

This program has two parts. First, a small merge sort for `int[]`. Second, a stability check with `List.sort`.

```java
import java.util.*;

public class SortingDemo {

    record Order(String customer, int priority) {}

    static void mergeSort(int[] a) {
        if (a.length < 2) return;
        int[] tmp = new int[a.length];
        sort(a, tmp, 0, a.length);
    }

    // sorts the range [from, to)
    private static void sort(int[] a, int[] tmp, int from, int to) {
        if (to - from < 2) return;
        int mid = (from + to) >>> 1;
        sort(a, tmp, from, mid);
        sort(a, tmp, mid, to);
        merge(a, tmp, from, mid, to);
    }

    private static void merge(int[] a, int[] tmp, int from, int mid, int to) {
        int i = from, j = mid, k = from;
        while (i < mid && j < to) {
            if (a[i] <= a[j]) tmp[k++] = a[i++]; // <= keeps it stable
            else tmp[k++] = a[j++];
        }
        while (i < mid) tmp[k++] = a[i++];
        while (j < to)  tmp[k++] = a[j++];
        System.arraycopy(tmp, from, a, from, to - from);
    }

    public static void main(String[] args) {
        int[] data = {5, 2, 9, 1, 5, 6};
        mergeSort(data);
        System.out.println(Arrays.toString(data));

        List<Order> orders = new ArrayList<>(List.of(
            new Order("Ana", 2),
            new Order("Ben", 1),
            new Order("Cara", 2),
            new Order("Dev", 1)));

        orders.sort(Comparator.comparingInt(Order::priority));
        orders.forEach(System.out::println);
    }
}
```

It prints:

```text
[1, 2, 5, 5, 6, 9]
Order[customer=Ben, priority=1]
Order[customer=Dev, priority=1]
Order[customer=Ana, priority=2]
Order[customer=Cara, priority=2]
```

Look at the orders. Ben came before Dev in the input, and he still does. Ana still comes before Cara. This is the stable behavior of `List.sort`.

In Spring, you often get the same effect from the database with `ORDER BY`. Add a unique tie-breaker such as `id`. Then paging gives the same order every time.

## Common mistakes

- **Subtracting in a comparator.** `(a, b) -> a - b` can overflow for large ints. Use `Integer.compare(a, b)` or `Comparator.comparingInt`.
- **A broken comparator.** If it is not consistent, TimSort may throw `Comparison method violates its general contract!`.
- **Using `==` on boxed values.** Compare `Integer` and `Long` with `equals` or `compare`, not `==`.
- **Changing the sort key while the item is in a sorted structure.** A `TreeSet` or `TreeMap` then breaks.
- **Sorting everything to get the top few.** For top-k, use a `PriorityQueue` of size k. That costs O(n log k).
- **Assuming a database page order is stable.** Without a tie-breaker, `ORDER BY` on equal values can return rows in any order.

## Cheat sheet

| Item | Value |
|---|---|
| Merge sort time | O(n log n) in all cases |
| Merge sort memory | O(n) extra |
| Merge sort stable? | Yes, if you take the left item on ties |
| Quicksort time | O(n log n) on average, O(n²) worst case |
| `Arrays.sort(int[])` | Dual-pivot quicksort, not stable |
| `List.sort`, `Arrays.sort(Object[])` | TimSort, stable |
| Best for nearly sorted data | TimSort, close to O(n) |
| Safe int comparison | `Integer.compare(a, b)` |
| Multi-key sort | `comparing(A).thenComparing(B)` |
| Top-k items | `PriorityQueue`, O(n log k) |
| Stable means | Equal items keep their input order |