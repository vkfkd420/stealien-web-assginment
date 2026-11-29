package com.example.hiring.query;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/saved-queries")
public class SavedQueryController {
    private final SavedQueryService savedQueryService;

    public SavedQueryController(SavedQueryService savedQueryService) {
        this.savedQueryService = savedQueryService;
    }

    @GetMapping
    public List<SavedQueryDto.Response> list() {
        return savedQueryService.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SavedQueryDto.Response create(@Valid @RequestBody SavedQueryDto.SaveRequest request) {
        return savedQueryService.create(request);
    }

    @PutMapping("/{id}")
    public SavedQueryDto.Response update(@PathVariable Long id, @Valid @RequestBody SavedQueryDto.SaveRequest request) {
        return savedQueryService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        savedQueryService.delete(id);
    }
}
