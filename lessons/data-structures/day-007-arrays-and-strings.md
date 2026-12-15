## Why it matters

Arrays and strings appear in almost every backend task. You parse request bodies, build keys, and read files. You also compare tokens and process batches.

Two facts decide your performance:

- Reading an array element by index is fast.
- Java strings never change after you create them.

If you forget these, you write slow loops. You also create extra garbage for the JVM to clean up.

## Core idea

An **array** is a fixed-size block of memory. All elements sit side by side. Each element has the same type. A **String** is an object that holds an array of characters. You cannot change it after you create it. This is called **immutability**.

**Everyday example:** Think of a row of numbered mailboxes in an apartment building. Every box is the same size. The boxes are in one straight line. If you know the number, you walk straight to the box. You do not check the other boxes. But you cannot add a new box in the middle. You would need to build a new row.

A String is like a printed name plate. To change one letter, you make a new plate.

## How it works

**Arrays**

- Size is fixed when you create the array.
- Access by index is O(1). This means the time does not grow with the array size.
- Search without a sorted order is O(n). You must check each element.
- Insert or delete in the middle is O(n). You must shift the other elements.
- Elements are close together in memory, so the CPU cache works well.

**Strings**

- `charAt(i)` is O(1).
- Methods like `toUpperCase()` or `substring()` return a new String.
- Using `+` in a loop creates a new String each time. This makes the loop O(n²).
- `StringBuilder` is a mutable buffer. Use it to build a String in a loop.
- Use `equals()` to compare content. Do not use `==`. The `==` operator compares object references.

**Two pointers** is a common technique. You keep one index at the left and one at the right. You move them toward each other. You solve many problems in one pass with no extra memory.

Here is the memory layout and a two-pointer trace for `"race a car"`:

```text
Array layout (int[5], each int = 4 bytes)

index:    0     1     2     3     4
        +-----+-----+-----+-----+-----+
value:  | 10  | 20  | 30  | 40  | 50  |
        +-----+-----+-----+-----+-----+
address: 100   104   108   112   116
arr[3] -> start + 3 * 4 = 112   (one step, O(1))


Two pointers on "race a car" (palindrome check)

index:  0 1 2 3 4 5 6 7 8 9
char:   r a c e _ a _ c a r

Step 1: L=0 'r'  R=9 'r'  -> match, move both
Step 2: L=1 'a'  R=8 'a'  -> match, move both
Step 3: L=2 'c'  R=7 'c'  -> match, move both
Step 4: L=3 'e'  R=6 ' '  -> R skips the space
        L=3 'e'  R=5 'a'  -> no match
Result: false
```

## Java / Spring example

This is plain Java. It needs no Spring. The same code works inside any Spring service.

The program checks a palindrome with two pointers. It checks an anagram with a count array. It also shows that a String does not change.

```java
public class ArraysAndStrings {

    // Two pointers: O(n) time, O(1) extra memory
    static boolean isPalindrome(String s) {
        int left = 0;
        int right = s.length() - 1;
        while (left < right) {
            while (left < right && !Character.isLetterOrDigit(s.charAt(left))) {
                left++;
            }
            while (left < right && !Character.isLetterOrDigit(s.charAt(right))) {
                right--;
            }
            if (Character.toLowerCase(s.charAt(left))
                    != Character.toLowerCase(s.charAt(right))) {
                return false;
            }
            left++;
            right--;
        }
        return true;
    }

    // Count array for lowercase a-z: O(n) time, O(1) extra memory
    static boolean isAnagram(String a, String b) {
        if (a.length() != b.length()) {
            return false;
        }
        int[] counts = new int[26];
        for (int i = 0; i < a.length(); i++) {
            counts[a.charAt(i) - 'a']++;
            counts[b.charAt(i) - 'a']--;
        }
        for (int c : counts) {
            if (c != 0) {
                return false;
            }
        }
        return true;
    }

    public static void main(String[] args) {
        System.out.println(isPalindrome("A man, a plan, a canal: Panama"));
        System.out.println(isPalindrome("race a car"));
        System.out.println(isAnagram("listen", "silent"));
        System.out.println(isAnagram("rat", "car"));

        String original = "hi";
        String upper = original.toUpperCase();
        System.out.println(original + " " + upper);

        StringBuilder sb = new StringBuilder();
        for (int i = 1; i <= 3; i++) {
            sb.append(i).append(',');
        }
        sb.setLength(sb.length() - 1); // remove last comma
        System.out.println(sb);
    }
}
```

**Output:**

```
true
false
true
false
hi HI
1,2,3
```

What happens:

- The first palindrome ignores spaces, commas, and case, so it returns `true`.
- `"race a car"` fails at step 4 of the trace above.
- The anagram check adds one for each letter in `a` and subtracts one for each letter in `b`. If all counts return to zero, the words are anagrams.
- `original` stays `"hi"`. `toUpperCase()` returned a new String.
- `StringBuilder` changes one buffer. It does not create a new String on each append.

## Common mistakes

- **Comparing Strings with `==`.** It may work for literals and fail for other Strings. Use `equals()`.
- **Using `+` in a loop.** Each step copies the whole String. Use `StringBuilder`.
- **Off-by-one errors.** The last valid index is `length - 1`. A wrong bound gives `ArrayIndexOutOfBoundsException` or `StringIndexOutOfBoundsException`.
- **Thinking `char` is a full character.** Java uses UTF-16. Some symbols, like emoji, use two `char` values. Use `codePoints()` when you need full Unicode.
- **Ignoring that `Arrays.asList(int[])` is a trap.** It gives a list with one element, the array. Use `Integer[]` or `Arrays.stream`.
- **Printing an array directly.** `System.out.println(arr)` prints a reference like `[I@1b6d3586`. Use `Arrays.toString(arr)`.
- **Forgetting that `substring()` copies.** Since Java 7u6, it creates a new array. It does not share the old one.

## Cheat sheet

| Operation | Array | String |
|---|---|---|
| Read by index | O(1) | O(1) with `charAt` |
| Search, unsorted | O(n) | O(n) with `indexOf` |
| Insert or delete in middle | O(n) | O(n), makes a new String |
| Change one element | O(1) | Not possible |
| Size | Fixed | Fixed |

- Use `equals()` for Strings, never `==`.
- Use `StringBuilder` when you build text in a loop.
- Use `Arrays.toString()`, `Arrays.sort()`, and `Arrays.equals()` for arrays.
- Use two pointers for palindromes, reversing, and sorted-array pair problems.
- Use a count array like `int[26]` for small, known alphabets.
- Remember that `char` is a UTF-16 unit, not always a full character.