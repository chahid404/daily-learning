## Why it matters

Many array and string problems look like they need two nested loops. That costs O(n²) time. Two pointers often solves them in O(n) time with O(1) extra memory.

You will see this pattern in:

- Interview questions.
- Merging sorted data.
- Removing duplicates in place.
- Checking palindromes.
- Finding pairs in sorted data.

It also helps in real backend code. You can merge two sorted result lists or compare two sorted ID streams without extra memory.

## Core idea

A **pointer** here is just an index into an array or string. Two pointers means you keep two indexes and move them by simple rules. Each move removes some choices you no longer need to check.

Everyday example: two people look for a book in a library shelf sorted by title. One starts at the left end. The other starts at the right end. They walk toward each other and compare titles. When a title is too early in the alphabet, the left person steps right. When a title is too late, the right person steps left. They never go back, and they meet in the middle.

There are three common shapes:

- **Opposite ends:** one pointer starts left, one starts right. They move toward each other. Use this for sorted pairs and palindromes.
- **Fast and slow:** both start at the left. One moves faster. Use this for removing duplicates or finding a cycle.
- **Two sequences:** one pointer per array. Use this for merging sorted arrays.

## How it works

Take the sorted array `[1, 3, 4, 6, 8, 11]` and the target sum `10`. We want two numbers that add up to 10.

The rule is simple:

1. Add the two values.
2. If the sum is too big, move the right pointer left. This makes the sum smaller.
3. If the sum is too small, move the left pointer right. This makes the sum bigger.
4. If the sum equals the target, stop.

The array must be sorted. Sorting is what makes these moves safe.

```text
Array:  index  0  1  2  3  4   5
        value  1  3  4  6  8  11
Target = 10

Step 1: L=0 (1), R=5 (11)  -> sum 12 > 10 -> R--
        [1] 3  4  6  8 [11]
         L              R

Step 2: L=0 (1), R=4 (8)   -> sum 9 < 10  -> L++
        [1] 3  4  6 [8] 11
         L           R

Step 3: L=1 (3), R=4 (8)   -> sum 11 > 10 -> R--
         1 [3] 4  6 [8] 11
            L        R

Step 4: L=1 (3), R=3 (6)   -> sum 9 < 10  -> L++
         1 [3] 4 [6] 8  11
            L     R

Step 5: L=2 (4), R=3 (6)   -> sum 10 = 10 -> found
         1  3 [4][6] 8  11
               L  R
```

Why is it safe to skip values? In step 1, 11 is too big even with the smallest number, 1. So 11 cannot be part of any answer. We drop it and never look at it again.

Each step moves one pointer. The pointers meet after at most n steps. That gives O(n) time.

## Java / Spring example

This is plain Java. The pattern needs no Spring. The code has two methods: a pair search on a sorted array, and a palindrome check.

```java
public class TwoPointersDemo {

    // Returns the indexes of two values that add up to target.
    // The array must be sorted. Returns null if no pair exists.
    static int[] findPair(int[] sorted, int target) {
        int left = 0;
        int right = sorted.length - 1;

        while (left < right) {
            long sum = (long) sorted[left] + sorted[right];
            if (sum == target) {
                return new int[] {left, right};
            }
            if (sum < target) {
                left++;   // need a bigger sum
            } else {
                right--;  // need a smaller sum
            }
        }
        return null;
    }

    // A palindrome reads the same forward and backward.
    static boolean isPalindrome(String text) {
        int left = 0;
        int right = text.length() - 1;

        while (left < right) {
            if (text.charAt(left) != text.charAt(right)) {
                return false;
            }
            left++;
            right--;
        }
        return true;
    }

    public static void main(String[] args) {
        int[] data = {1, 3, 4, 6, 8, 11};

        int[] pair = findPair(data, 10);
        if (pair != null) {
            System.out.println("Pair found at indices " + pair[0] + " and " + pair[1]
                    + ": " + data[pair[0]] + " + " + data[pair[1]] + " = 10");
        }

        if (findPair(data, 100) == null) {
            System.out.println("No pair found for 100");
        }

        System.out.println("\"level\" is palindrome: " + isPalindrome("level"));
        System.out.println("\"stream\" is palindrome: " + isPalindrome("stream"));
    }
}
```

It prints:

```text
Pair found at indices 2 and 3: 4 + 6 = 10
No pair found for 100
"level" is palindrome: true
"stream" is palindrome: false
```

The loop condition is `left < right`. It stops the search when the pointers meet, so we never use the same element twice.

## Common mistakes

- **Using unsorted data.** The "too big, too small" logic only works on sorted input. Sort first, or use a `HashSet` instead.
- **Wrong loop condition.** Use `left < right` when you need two different elements. Use `left <= right` only when one element may count alone.
- **Integer overflow.** Adding two large `int` values can wrap around to a negative number. Cast to `long`, as the example does.
- **Moving the wrong pointer.** Check which direction changes the sum. A swapped move can cause an infinite loop.
- **Forgetting empty input.** An empty array gives `right = -1`. The loop does not run, which is correct. Still, test this case.
- **Losing original indexes after sorting.** If the problem needs original positions, store them before you sort.
- **Skipping duplicates incorrectly.** In problems like 3Sum, you must skip repeated values carefully. Otherwise you return duplicate answers.

## Cheat sheet

- **Two pointers:** two indexes that move by simple rules. Each step removes options.
- **Opposite ends:** `left = 0`, `right = n - 1`. Move inward. Use for sorted pairs and palindromes.
- **Fast and slow:** both start left. Use for in-place duplicate removal and cycle detection.
- **Two sequences:** one pointer per array. Use for merging sorted data.
- **Sorted pair sum:**
  - Sum too small: `left++`.
  - Sum too big: `right--`.
  - Sum equals target: done.
- **Time:** usually O(n). **Space:** O(1).
- **Check first:** is the data sorted? Can one pass remove choices safely?
- **Watch for:** overflow, wrong loop condition, unsorted input.