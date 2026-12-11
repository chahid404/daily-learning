package daily.day001;

import java.util.*;
import java.util.stream.*;

public class QueryBuilder {
public static String buildQuery(String path, Map<String, String> params) {
    String query = new TreeMap<>(params).entrySet().stream()
            .filter(e -> e.getValue() != null)
            .map(e -> e.getKey() + "=" + e.getValue())
            .collect(Collectors.joining("&"));
    return query.isEmpty() ? path : path + "?" + query;
}
}
