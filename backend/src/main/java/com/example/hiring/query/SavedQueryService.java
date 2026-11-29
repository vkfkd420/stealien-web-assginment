package com.example.hiring.query;

import com.example.hiring.common.ApiException;
import com.example.hiring.event.SearchCondition;
import com.example.hiring.security.CurrentUserProvider;
import com.example.hiring.user.Role;
import com.example.hiring.user.User;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

/**
 * 조회 조건 저장·공유.
 * - 공유(shared) 조건은 작성자와 같은 그룹 사용자에게 보인다. ADMIN 이 공유한 조건은 모든 사용자에게, ADMIN 은 모든 공유 조건을 본다.
 * - 수정·삭제는 작성자만 할 수 있다.
 * - 조건 실행은 항상 보는 사람의 권한으로 한다(EventService), 그래서 공유로 권한이 넓어지지 않는다.
 */
@Service
public class SavedQueryService {
    private final SavedQueryRepository savedQueryRepository;
    private final CurrentUserProvider currentUserProvider;
    private final ObjectMapper objectMapper;

    public SavedQueryService(SavedQueryRepository savedQueryRepository, CurrentUserProvider currentUserProvider,
                             ObjectMapper objectMapper) {
        this.savedQueryRepository = savedQueryRepository;
        this.currentUserProvider = currentUserProvider;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<SavedQueryDto.Response> list() {
        User me = currentUserProvider.require();
        return savedQueryRepository.findVisible(me.getId(), me.getGroupId(), me.getRole() == Role.ADMIN).stream()
            .map(query -> toResponse(query, me))
            .toList();
    }

    @Transactional
    public SavedQueryDto.Response create(SavedQueryDto.SaveRequest request) {
        User me = currentUserProvider.require();
        SavedQuery query = savedQueryRepository.save(
            new SavedQuery(request.name(), me, write(request.conditions()), request.shared()));
        return toResponse(query, me);
    }

    @Transactional
    public SavedQueryDto.Response update(Long id, SavedQueryDto.SaveRequest request) {
        User me = currentUserProvider.require();
        SavedQuery query = findOwned(id, me);
        query.update(request.name(), write(request.conditions()), request.shared());
        return toResponse(query, me);
    }

    @Transactional
    public void delete(Long id) {
        User me = currentUserProvider.require();
        savedQueryRepository.delete(findOwned(id, me));
    }

    private SavedQuery findOwned(Long id, User me) {
        SavedQuery query = savedQueryRepository.findById(id)
            .orElseThrow(() -> ApiException.notFound("조회 조건을 찾을 수 없습니다."));
        if (!Objects.equals(query.getOwner().getId(), me.getId())) {
            throw ApiException.forbidden("작성자만 수정하거나 삭제할 수 있습니다.");
        }
        return query;
    }

    private SavedQueryDto.Response toResponse(SavedQuery query, User me) {
        User owner = query.getOwner();
        return new SavedQueryDto.Response(
            query.getId(),
            query.getName(),
            read(query.getConditionsJson()),
            query.isShared(),
            owner.getId(),
            owner.getName(),
            Objects.equals(owner.getId(), me.getId()),
            query.getCreatedAt(),
            query.getUpdatedAt()
        );
    }

    private String write(SearchCondition conditions) {
        try {
            return objectMapper.writeValueAsString(conditions);
        } catch (JsonProcessingException e) {
            throw ApiException.badRequest("조회 조건 형식이 올바르지 않습니다.");
        }
    }

    private SearchCondition read(String json) {
        try {
            return objectMapper.readValue(json, SearchCondition.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("저장된 조회 조건을 읽을 수 없습니다.", e);
        }
    }
}
