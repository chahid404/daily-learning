## Why it matters

Binary search finds a value in sorted data in O(log n) time. Most real tasks are not "find this exact value". You often need the first match, the last match, or the place to insert a value.

Backend code uses these variants often:

- Find the first log entry after a timestamp.
- Count the events in a time range.
- Find the smallest capacity that meets a limit.

Most bugs here are off-by-one errors. One clear template removes most of them.

## Core idea

Think of a **predicate**. A predicate is a yes/no question about each position. In sorted data, the answers form a pattern: all "no", then all "yes". Binary search finds the border between them.

**Everyday example:** A book has pages numbered 1 to 500. You look for the first page that mentions "Kafka". Pages before it do not mention it. Pages after it do. You open the middle page and check. If the topic has not started yet, you look right. If it has started, you look left, but keep this page as a candidate. You repeat until one page is left.

Two core variants:

- **lowerBound(x):** the first index where `a[i] >= x`.
- **upperBound(x):** the first index where `a[i] > x`.

Everything else comes from these two:

- First occurrence: `lowerBound(x)`, if it matches.
- Last occurrence: `upperBound(x) - 1`, if it matches.
- Count of x: `upperBound(x) - lowerBound(x)`.
- Insert position: `lowerBound(x)`.

## How it works

Use a **half-open range** `[lo, hi)`. This means `lo` is included and `hi` is not. The answer can be `hi` itself, which is `a.length` when no element qualifies.

The template:

1. Set `lo = 0` and `hi = a.length`.
2. While `lo < hi`, compute `mid = lo + (hi - lo) / 2`. This avoids integer overflow.
3. If the predicate is false at `mid`, the border is to the right. Set `lo = mid + 1`.
4. Otherwise, `mid` might be the answer. Set `hi = mid`.
5. When `lo == hi`, that index is the answer.

The only difference between the two variants is the "go right" test:

- lowerBound goes right when `a[mid] < x`.
- upperBound goes right when `a[mid] <= x`.

Trace of `lowerBound(4)` on `[1, 2, 4, 4, 4, 7, 9]`:

```text
index:  0  1  2  3  4  5  6
value:  1  2  4  4  4  7  9

Step 1: lo=0 hi=7 mid=3 a[3]=4
        4 < 4 ? no  -> hi = 3
Step 2: lo=0 hi=3 mid=1 a[1]=2
        2 < 4 ? yes -> lo = 2
Step 3: lo=2 hi=3 mid=2 a[2]=4
        4 < 4 ? no  -> hi = 2
Stop:   lo=2 hi=2 -> answer 2 (first 4)
```

Trace of `upperBound(4)` on the same array:

```text
Step 1: lo=0 hi=7 mid=3 a[3]=4
        4 <= 4 ? yes -> lo = 4
Step 2: lo=4 hi=7 mid=5 a[5]=7
        7 <= 4 ? no  -> hi = 5
Step 3: lo=4 hi=5 mid=4 a[4]=4
        4 <= 4 ? yes -> lo = 5
Stop:   lo=5 hi=5 -> answer 5 (first value > 4)
```

Count of 4 is `5 - 2 = 3`.

The same idea works for "search on answer". You do not search an array. You search a range of numbers, such as "minimum worker count". The predicate is "does this value work?". It must be monotonic. This means once it becomes true, it stays true.

## Java / Spring example

This is plain Java. No Spring is needed for this topic.

```java
public class BinarySearchVariants {

    // First index where a[i] >= target. Returns a.length if none.
    static int lowerBound(int[] a, int target) {
        int lo = 0, hi = a.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] < target) {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        return lo;
    }

    // First index where a[i] > target. Returns a.length if none.
    static int upperBound(int[] a, int target) {
        int lo = 0, hi = a.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] <= target) {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        return lo;
    }

    static int firstIndex(int[] a, int target) {
        int i = lowerBound(a, target);
        return (i < a.length && a[i] == target) ? i : -1;
    }

    static int lastIndex(int[] a, int target) {
        int i = upperBound(a, target) - 1;
        return (i >= 0 && a[i] == target) ? i : -1;
    }

    public static void main(String[] args) {
        int[] a = {1, 2, 4, 4, 4, 7, 9};

        System.out.println("lowerBound(4) = " + lowerBound(a, 4));
        System.out.println("upperBound(4) = " + upperBound(a, 4));
        System.out.println("count of 4 = "
                + (upperBound(a, 4) - lowerBound(a, 4)));
        System.out.println("first index of 4 = " + firstIndex(a, 4));
        System.out.println("last index of 4 = " + lastIndex(a, 4));
        System.out.println("insert position of 5 = " + lowerBound(a, 5));
        System.out.println("lowerBound(10) = " + lowerBound(a, 10));
        System.out.println("first index of 5 = " + firstIndex(a, 5));
    }
}
```

It prints:

```text
lowerBound(4) = 2
upperBound(4) = 5
count of 4 = 3
first index of 4 = 2
last index of 4 = 4
insert position of 5 = 5
lowerBound(10) = 7
first index of 5 = -1
```

Note that `Arrays.binarySearch` in the JDK returns *any* matching index when there are duplicates. If no match exists, it returns `-(insertionPoint) - 1`. It does not guarantee the first or last match, so write your own for duplicates.

## Common mistakes

- **Mixing range styles.** Using `hi = a.length - 1` with `lo < hi` or `hi = mid` causes infinite loops or missed answers. Pick half-open `[lo, hi)` and keep it.
- **Overflow in `mid`.** `(lo + hi) / 2` can overflow for large arrays. Use `lo + (hi - lo) / 2`.
- **Forgetting the bounds check.** `lowerBound` can return `a.length`. Check `i < a.length` before reading `a[i]`.
- **Using `<` and `<=` the wrong way.** `<` gives lowerBound. `<=` gives upperBound. Test with duplicates to be sure.
- **Unsorted input.** Binary search gives wrong answers on unsorted data. It does not throw an error.
- **Non-monotonic predicate.** In "search on answer", the yes/no pattern must switch only once.
- **Trusting `Arrays.binarySearch` with duplicates.** It can return any of the equal elements.

## Cheat sheet

| Goal | Formula |
|---|---|
| First index with `a[i] >= x` | `lowerBound(x)` |
| First index with `a[i] > x` | `upperBound(x)` |
| First occurrence of x | `lowerBound(x)`, check `a[i] == x` |
| Last occurrence of x | `upperBound(x) - 1`, check `a[i] == x` |
| Count of x | `upperBound(x) - lowerBound(x)` |
| Insert position | `lowerBound(x)` |
| Items in range `[a, b]` | `upperBound(b) - lowerBound(a)` |

Template rules:

- Use `lo = 0`, `hi = n`, and loop while `lo < hi`.
- Use `mid = lo + (hi - lo) / 2`.
- Predicate false: `lo = mid + 1`.
- Predicate true: `hi = mid`.
- The answer is `lo`, and it can equal `n`.

Time is O(log n). Extra space is O(1).