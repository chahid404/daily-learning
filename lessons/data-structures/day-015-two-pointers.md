## Why it matters

Many array and string problems look like they need two nested loops. That costs O(n²) time. Two pointers often solves them in O(n) time with O(1) extra memory.

You see this pattern in real backend work:

- Merge two sorted lists of IDs or timestamps.
- Remove duplicates from sorted data.
- Find a pair of values that match a target.
- Check if a string reads the same in both directions.

It is also a common interview pattern. Knowing it well saves time.

## Core idea

A **pointer** here means an index into an array. It is not a memory address. The two-pointer technique uses two indexes that move through the data by clear rules. Each move removes some choices, so you never check all pairs.

**Everyday example:** Two people stand at opposite ends of a hallway of numbered doors. They want two doors whose numbers add up to 10. The doors are in order, from small to large. If the sum is too big, the person at the high end steps back. If the sum is too small, the person at the low end steps forward. They meet in the middle after one pass.

Two common shapes:

- **Opposite ends:** One pointer starts at the left, one at the right. They move toward each other.
- **Same direction:** A slow pointer and a fast pointer both move right. The fast one scans. The slow one marks where to write.

## How it works

Take the sorted array `[1, 3, 4, 6, 8, 11]` and the target `10`. This is the opposite-ends shape.

The rule is:

1. Add `nums[left] + nums[right]`.
2. If the sum equals the target, stop.
3. If the sum is too small, move `left` right. This is the only way to make the sum bigger.
4. If the sum is too big, move `right` left. This is the only way to make the sum smaller.

```text
index:   0  1  2  3  4  5
value:   1  3  4  6  8  11

Step 1: left=0 (1), right=5 (11)
        [1  3  4  6  8  11]
         L              R      sum=12 > 10  -> move right left

Step 2: left=0 (1), right=4 (8)
        [1  3  4  6  8  11]
         L           R         sum=9 < 10   -> move left right

Step 3: left=1 (3), right=4 (8)
        [1  3  4  6  8  11]
            L        R         sum=11 > 10  -> move right left

Step 4: left=1 (3), right=3 (6)
        [1  3  4  6  8  11]
            L     R            sum=9 < 10   -> move left right

Step 5: left=2 (4), right=3 (6)
        [1  3  4  6  8  11]
               L  R            sum=10 = 10  -> FOUND
```

Why is it safe to skip pairs? In step 1, `11` is too big even with the smallest number, `1`. So `11` cannot be part of any answer. We drop it without checking the other pairs.

Each step moves one pointer. The pointers can move at most n times in total. So the time is O(n).

## Java / Spring example

This is plain Java. It has no Spring code, because the technique is the same in any service. The example has two methods. One finds a pair in a sorted array. The other removes duplicates in place with the same-direction shape.

```java
import java.util.Arrays;

public class TwoPointersDemo {

    // Opposite ends: find two indexes whose values add up to target.
    // The array must be sorted in ascending order.
    static int[] twoSumSorted(int[] nums, int target) {
        int left = 0;
        int right = nums.length - 1;

        while (left < right) {
            long sum = (long) nums[left] + nums[right]; // long avoids overflow
            if (sum == target) {
                return new int[] {left, right};
            } else if (sum < target) {
                left++;
            } else {
                right--;
            }
        }
        return new int[] {-1, -1}; // no pair found
    }

    // Same direction: remove duplicates from a sorted array in place.
    // Returns the number of unique values.
    static int removeDuplicates(int[] nums) {
        if (nums.length == 0) {
            return 0;
        }
        int slow = 0; // last unique value position
        for (int fast = 1; fast < nums.length; fast++) {
            if (nums[fast] != nums[slow]) {
                slow++;
                nums[slow] = nums[fast];
            }
        }
        return slow + 1;
    }

    public static void main(String[] args) {
        int[] sorted = {1, 3, 4, 6, 8, 11};

        int[] found = twoSumSorted(sorted, 10);
        System.out.println("Pair for 10: " + Arrays.toString(found));

        int[] missing = twoSumSorted(sorted, 100);
        System.out.println("Pair for 100: " + Arrays.toString(missing));

        int[] data = {1, 1, 2, 2, 2, 3, 5, 5};
        int count = removeDuplicates(data);
        System.out.println("Unique count: " + count);
        System.out.println("Unique values: "
                + Arrays.toString(Arrays.copyOf(data, count)));
    }
}
```

**What it prints:**

```text
Pair for 10: [2, 3]
Pair for 100: [-1, -1]
Unique count: 4
Unique values: [1, 2, 3, 5]
```

The first line matches the trace above: index 2 holds `4`, index 3 holds `6`. In `removeDuplicates`, `fast` scans every value. `slow` marks the end of the unique part. It copies a value only when `fast` finds a new one.

## Common mistakes

- **Unsorted input.** The "move left or move right" logic needs sorted data. Sort first, or use a `HashMap` instead.
- **Wrong loop condition.** Use `left < right`. With `left <= right`, you may use the same element twice.
- **Integer overflow.** Adding two large `int` values can wrap to a negative number. Cast to `long` first.
- **Moving the wrong pointer.** If the sum is too big, move `right`. Moving `left` makes the sum bigger.
- **Off-by-one errors.** The last valid index is `length - 1`. Return `slow + 1` as the count, not `slow`.
- **Forgetting duplicates.** To find all unique pairs, skip repeated values after you find a match.
- **Changing the input by surprise.** `removeDuplicates` changes the array. Document this, or copy the array first.

## Cheat sheet

| Item | Detail |
|---|---|
| Idea | Two indexes move by rules. Each move removes choices. |
| Time | O(n) after sorting. Sorting costs O(n log n). |
| Extra space | O(1) |
| Opposite ends | Pair sum, palindrome check, container with most water |
| Same direction | Remove duplicates, move zeroes, merge sorted arrays |
| Needs sorted data? | Pair sum: yes. Palindrome and in-place filter: no. |
| Pair sum rule | Sum too small: `left++`. Sum too big: `right--`. |
| Loop condition | `while (left < right)` |
| Watch out | Overflow, off-by-one, unsorted input |
| Alternative | `HashMap` for unsorted pair sum: O(n) time, O(n) space |