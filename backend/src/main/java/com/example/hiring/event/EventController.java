package com.example.hiring.event;

import com.example.hiring.common.JsonLines;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequestMapping("/api/events")
public class EventController {
    private final EventService eventService;
    private final ObjectMapper objectMapper;

    public EventController(EventService eventService, ObjectMapper objectMapper) {
        this.eventService = eventService;
        this.objectMapper = objectMapper;
    }

    @GetMapping
    public EventDto.PageResponse search(@ModelAttribute SearchCondition condition,
                                        @RequestParam(defaultValue = "0") int page,
                                        @RequestParam(defaultValue = "20") int size,
                                        @RequestParam(defaultValue = "desc") String sort) {
        return eventService.search(condition, page, size, sort);
    }

    @GetMapping("/summary")
    public EventDto.Summary summary(@ModelAttribute SearchCondition condition) {
        return eventService.summary(condition);
    }

    @GetMapping("/options")
    public EventDto.Options options() {
        return eventService.options();
    }

    @PostMapping("/import")
    public EventDto.ImportResult importEvents(@RequestParam("file") MultipartFile file) throws IOException {
        return eventService.importEvents(JsonLines.read(file.getInputStream(), objectMapper));
    }
}
