package daily.day001;

import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

public class QueryBuilderTest {
    @Test
    void noParamsReturnsPathOnly() {
        assertEquals("/orders", QueryBuilder.buildQuery("/orders", new HashMap<>()));
    }

    @Test
    void sortsKeysAndSkipsNulls() {
        Map<String, String> p = new HashMap<>();
        p.put("sort", "date");
        p.put("coupon", null);
        p.put("customer", "u7");
        assertEquals("/orders?customer=u7&sort=date", QueryBuilder.buildQuery("/orders", p));
    }

    @Test
    void allNullValuesReturnsPathOnly() {
        Map<String, String> p = new HashMap<>();
        p.put("x", null);
        assertEquals("/a", QueryBuilder.buildQuery("/a", p));
    }
}