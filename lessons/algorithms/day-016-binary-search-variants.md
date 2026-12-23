## Why it matters

Binary search finds a value in a sorted array in O(log n) steps. Real work is rarely "find any match". You often need the first match, the last match, or the place to insert a new value.

These cases appear in many places:
- Range queries on sorted timestamps or IDs.
- Pagination with a sorted key.
- Counting how many items fall in a range.
- Finding the smallest value that meets a rule.

Most bugs here come from off-by-one errors. If you learn one clear template, you avoid most of them.

## Core idea

Do not ask "where is the target?". Ask "where is the first position where a condition is true?"

**Everyday example:** Think of a row of light switches. Switches on the left are off and switches on the right are on. You want the first switch that is on. You check the middle one. If it is on, the answer is here or to the left. If it is off, the answer is to the right. You repeat until one spot is left.

The two main variants are:
- **Lower bound:** the first index where `a[i] >= target`.
- **Upper bound:** the first index where `a[i] > target`.

From these two you get everything else:
- First occurrence: `lowerBound`, if `a[i] == target`.
- Last occurrence: `upperBound - 1`.
- Count of a value: `upperBound - lowerBound`.
- Insertion point: `lowerBound`.

## How it works

Use a half-open range `[lo, hi)`. This means `lo` is included and `hi` is not.

1. Start with `lo = 0` and `hi = a.length`.
2. Compute `mid = lo + (hi - lo) / 2`. This avoids integer overflow.
3. If the condition is true at `mid`, the answer is at `mid` or left of it. Set `hi = mid`.
4. If the condition is false, the answer is right of `mid`. Set `lo = mid + 1`.
5. Stop when `lo == hi`. That index is the answer. It can be `a.length` if no value qualifies.

Trace for `a = [1, 2, 4, 4, 4, 7, 9]` and `target = 4`:

```text
Index:   0  1  2  3  4  5  6
Value:   1  2  4  4  4  7  9

lowerBound(4): condition is a[i] >= 4
 step  lo  hi  mid  a[mid]  condition  action
  1    0   7   3    4       true       hi = 3
  2    0   3   1    2       false      lo = 2
  3    2   3   2    4       true       hi = 2
  lo == hi == 2  -> answer 2

upperBound(4): condition is a[i] > 4
 step  lo  hi  mid  a[mid]  condition  action
  1    0   7   3    4       false      lo = 4
  2    4   7   5    7       true       hi = 5
  3    4   5   4    4       false      lo = 5
  lo == hi == 5  -> answer 5

count of 4 = upperBound - lowerBound = 5 - 2 = 3
```

## Java / Spring example

This is plain Java. No Spring is needed for this topic.

```java
import java.util.Arrays;

public class BinarySearchVariants {

    // First index where a[i] >= target. Returns a.length if none.
    static int lowerBound(int[] a, int target) {
        int lo = 0, hi = a.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] >= target) {
                hi = mid;
            } else {
                lo = mid + 1;
            }
        }
        return lo;
    }

    // First index where a[i] > target. Returns a.length if none.
    static int upperBound(int[] a, int target) {
        int lo = 0, hi = a.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] > target) {
                hi = mid;
            } else {
                lo = mid + 1;
            }
        }
        return lo;
    }

    static int count(int[] a, int target) {
        return upperBound(a, target) - lowerBound(a, target);
    }

    public static void main(String[] args) {
        int[] a = {1, 2, 4, 4, 4, 7, 9};

        System.out.println("lowerBound(4) = " + lowerBound(a, 4));
        System.out.println("upperBound(4) = " + upperBound(a, 4));
        System.out.println("count of 4 = " + count(a, 4));
        System.out.println("insertion point for 5 = " + lowerBound(a, 5));
        System.out.println("insertion point for 10 = " + lowerBound(a, 10));
        System.out.println("Arrays.binarySearch(4) = " + Arrays.binarySearch(a, 4));
        System.out.println("Arrays.binarySearch(5) = " + Arrays.binarySearch(a, 5));
    }
}
```

It prints:

```text
lowerBound(4) = 2
upperBound(4) = 5
count of 4 = 3
insertion point for 5 = 5
insertion point for 10 = 7
Arrays.binarySearch(4) = 3
Arrays.binarySearch(5) = -6
```

Note that `Arrays.binarySearch` returns index 3 for the value 4. That is a valid match, but it is not the first one. For a missing value it returns `-(insertion point) - 1`. For 5 the insertion point is 5, so the result is -6.

## Common mistakes

- **Using `(lo + hi) / 2`.** This can overflow with large indexes. Use `lo + (hi - lo) / 2`.
- **Mixing range styles.** Do not mix `[lo, hi)` with `[lo, hi]`. Pick one. Half-open is easier to get right.
- **Infinite loops.** With `hi = mid` you must use `lo < hi`. With `hi = mid - 1` you need a different loop shape. Keep them paired.
- **Trusting `Arrays.binarySearch` with duplicates.** It returns any matching index, not the first or last.
- **Forgetting the "not found" case.** `lowerBound` can return `a.length`. Check the range before you read `a[result]`.
- **Using it on unsorted data.** The result is wrong, and no error is thrown.
- **Comparing with subtraction.** `a[mid] - target` can overflow. Use `<`, `>` or `Integer.compare`.

## Cheat sheet

| Goal | How to get it |
|---|---|
| First index with `a[i] >= x` | `lowerBound(a, x)` |
| First index with `a[i] > x` | `upperBound(a, x)` |
| First occurrence of x | `i = lowerBound`; valid if `i < n && a[i] == x` |
| Last occurrence of x | `upperBound(a, x) - 1`, check `a[i] == x` |
| Count of x | `upperBound - lowerBound` |
| Insertion point | `lowerBound(a, x)` |
| Values in range `[x, y]` | `upperBound(y) - lowerBound(x)` |

Template to remember:

```text
lo = 0, hi = n
while lo < hi:
    mid = lo + (hi - lo) / 2
    if condition(mid): hi = mid
    else:              lo = mid + 1
return lo
```

- The same template works for "search on the answer". For example, find the smallest speed or capacity that passes a check. The condition must flip from false to true once.
- Time is O(log n). Extra space is O(1).