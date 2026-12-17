# Day 008 · Sorting basics: merge sort and stability

3/3 correct

### 1. ✅ `C`

What does it mean that a sort is **stable**?

- **A.** The sort uses only O(1) extra memory
- **B.** The sort never uses recursion
- **C.** Equal items keep their original order after sorting
- **D.** The sort works only on numbers

Answer: `C`

A stable sort keeps equal items in the order they had before sorting. For example, two orders with priority 1 stay in their input order.

### 2. ✅ `C`

A teammate writes this comparator for `int` values:

```java
Comparator<Integer> c = (a, b) -> a - b;
```

What is the main risk, and how would you fix it?

- **A.** It is not allowed in Java, so use `equals`
- **B.** It makes the sort slower than quicksort, so use a loop instead
- **C.** It can overflow for large values, so use `Integer.compare(a, b)`
- **D.** It sorts in reverse order, so swap a and b

Answer: `C`

If a is a large positive number and b is a large negative number, a - b can overflow. Integer.compare(a, b) avoids this problem and gives the right sign.

### 3. ✅ `Left`

In merge sort, when two items are equal, take the ____ item first. This keeps the sort stable.

Answer: `left`

Merge sort compares the front items of two sorted halves. On a tie, taking the left item first keeps equal items in their original order.
