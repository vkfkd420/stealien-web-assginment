package com.example.hiring.app;

import com.example.hiring.common.JsonLines;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/apps")
public class AppController {
    private final AppService appService;
    private final ObjectMapper objectMapper;

    public AppController(AppService appService, ObjectMapper objectMapper) {
        this.appService = appService;
        this.objectMapper = objectMapper;
    }

    @GetMapping
    public List<AppDto.Response> list() {
        return appService.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AppDto.Response create(@Valid @RequestBody AppDto.CreateRequest request) {
        return appService.create(request);
    }

    @PutMapping("/{id}")
    public AppDto.Response update(@PathVariable Long id, @Valid @RequestBody AppDto.UpdateRequest request) {
        return appService.update(id, request);
    }

    @PostMapping("/import")
    public AppDto.ImportResult importApps(@RequestParam("file") MultipartFile file) throws IOException {
        return appService.importApps(JsonLines.read(file.getInputStream(), objectMapper));
    }
}
