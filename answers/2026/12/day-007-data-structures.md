# Day 007 · Arrays and Strings: Daily Quiz

3/3 correct

### 1. ✅ `C`

How does reading `arr[3]` from an array work?

- **A.** It checks every element until it reaches index 3.
- **B.** It sorts the array first, then reads index 3.
- **C.** It jumps straight to the address start + 3 × element size.
- **D.** It copies the whole array first, then reads index 3.

Answer: `C`

Array elements sit side by side and have the same size. The computer calculates the address directly, so the time does not grow with array size.

### 2. ✅ `D`

What does the `==` operator compare when you use it on two String objects?

- **A.** The text inside the two Strings.
- **B.** The hash codes of the two Strings.
- **C.** The length of the two Strings.
- **D.** The object references, meaning whether they are the same object.

Answer: `D`

The == operator checks if both variables point to the same object. Use equals() to compare the text, for example `a.equals(b)`.

### 3. ✅ `two`

Java `char` uses UTF-16. An emoji needs ____ `char` values.

Answer: `two`

UTF-16 stores some symbols as two code units. Emoji are one example. Use codePoints() when you need the full Unicode character.
