package com.example.hiring.group;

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
@RequestMapping("/api/groups")
public class GroupController {
    private final GroupService groupService;

    public GroupController(GroupService groupService) {
        this.groupService = groupService;
    }

    @GetMapping
    public List<GroupDto.Response> list() {
        return groupService.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GroupDto.Response create(@Valid @RequestBody GroupDto.SaveRequest request) {
        return groupService.create(request);
    }

    @PutMapping("/{id}")
    public GroupDto.Response update(@PathVariable Long id, @Valid @RequestBody GroupDto.SaveRequest request) {
        return groupService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        groupService.delete(id);
    }

    @PutMapping("/{id}/licenses")
    public GroupDto.Response setLicenses(@PathVariable Long id, @Valid @RequestBody GroupDto.LicenseRequest request) {
        return groupService.setLicenses(id, request);
    }
}
