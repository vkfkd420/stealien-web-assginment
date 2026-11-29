package com.example.hiring.common;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** JSON Lines 파일을 줄 단위로 파싱한다. 파싱 실패한 줄은 error 로 표시하고 나머지는 계속 읽는다. */
public final class JsonLines {
    private JsonLines() {
    }

    public record Line(int lineNumber, JsonNode node, String error) {
        public boolean isValid() {
            return error == null;
        }
    }

    public static List<Line> read(InputStream input, ObjectMapper objectMapper) {
        List<Line> lines = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8))) {
            String raw;
            int lineNumber = 0;
            while ((raw = reader.readLine()) != null) {
                lineNumber++;
                if (raw.isBlank()) {
                    continue;
                }
                try {
                    JsonNode node = objectMapper.readTree(raw);
                    if (node == null || !node.isObject()) {
                        lines.add(new Line(lineNumber, null, "JSON 객체가 아닙니다."));
                    } else {
                        lines.add(new Line(lineNumber, node, null));
                    }
                } catch (IOException e) {
                    lines.add(new Line(lineNumber, null, "JSON 형식이 올바르지 않습니다."));
                }
            }
        } catch (IOException e) {
            throw ApiException.badRequest("파일을 읽을 수 없습니다.");
        }
        return lines;
    }

    /** 문자열 필드만 허용한다. 숫자로 들어온 값은 앞자리 0 등이 이미 손실됐을 수 있어 거부한다. */
    public static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || !value.isTextual() || value.asText().isBlank()) {
            return null;
        }
        return value.asText().trim();
    }
}
