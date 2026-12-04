import { Alert, Typography } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import type { EventOptions, EventPage, EventSummary, SavedQuery, SortDirection } from "../../api/types";
import { useAuth, useMe } from "../../auth/AuthContext";
import EventTable from "../../components/dashboard/EventTable";
import FilterChips from "../../components/dashboard/FilterChips";
import SavedQueryPanel from "../../components/dashboard/SavedQueryPanel";
import SearchFilter from "../../components/dashboard/SearchFilter";
import SummaryPanel from "../../components/dashboard/SummaryPanel";
import { useApiError } from "../../hooks/useApiError";
import { filtersToParams, fromSearchCondition, paramsToFilters, toSearchCondition, type DashboardFilters } from "../../utils/conditions";

/**
 * 조회 조건은 URL 쿼리스트링이 단일 기준이다.
 * 필터 조회·저장된 조건 적용·링크 공유 모두 URL 을 바꾸고, 데이터는 URL 변화에 따라 다시 읽는다.
 */
export default function DashboardPage() {
  const { api } = useAuth();
  const { user, accessibleApps } = useMe();
  const handleError = useApiError();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramsKey = searchParams.toString();
  const filters = useMemo(() => paramsToFilters(new URLSearchParams(paramsKey)), [paramsKey]);
  const condition = useMemo(() => toSearchCondition(filters), [filters]);

  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [sort, setSort] = useState<SortDirection>("desc");
  const [events, setEvents] = useState<EventPage | null>(null);
  const [summary, setSummary] = useState<EventSummary | null>(null);
  const [options, setOptions] = useState<EventOptions | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(false);

  useEffect(() => {
    api.events.options().then(setOptions).catch(handleError);
  }, [api, handleError]);

  // 조건이 바뀌면 첫 페이지로
  useEffect(() => setPage(0), [paramsKey]);

  useEffect(() => {
    let cancelled = false;
    setLoadingSummary(true);
    api.events
      .summary(condition)
      .then((result) => !cancelled && setSummary(result))
      .catch((e) => !cancelled && handleError(e))
      .finally(() => !cancelled && setLoadingSummary(false));
    return () => {
      cancelled = true;
    };
  }, [api, condition, handleError]);

  useEffect(() => {
    let cancelled = false;
    setLoadingEvents(true);
    api.events
      .search(condition, page, size, sort)
      .then((result) => !cancelled && setEvents(result))
      .catch((e) => !cancelled && handleError(e))
      .finally(() => !cancelled && setLoadingEvents(false));
    return () => {
      cancelled = true;
    };
  }, [api, condition, page, size, sort, handleError]);

  const applyFilters = (next: DashboardFilters) => setSearchParams(filtersToParams(next));
  const applySavedQuery = (query: SavedQuery) => applyFilters(fromSearchCondition(query.conditions));

  const excluded = events?.excludedAppIds ?? [];
  const noAccess = user.role !== "ADMIN" && accessibleApps.length === 0;

  return (
    <div className="page">
      <div className="page-heading">
        <Typography.Title level={4}>대시보드</Typography.Title>
        <p className="page-subtitle">
          {user.role === "ADMIN"
            ? `전체 앱 ${accessibleApps.length}개의 보안 이벤트`
            : `${user.groupName ?? ""} · 조회 가능한 앱 ${accessibleApps.length}개의 보안 이벤트`}
        </p>
      </div>
      {noAccess && (
        <Alert
          type="warning"
          showIcon
          title="조회할 수 있는 앱이 없습니다."
          description="그룹관리자에게 앱 라이선스 부여를 요청해 주세요."
        />
      )}
      {excluded.length > 0 && (
        <Alert
          type="info"
          showIcon
          title={`조회 권한이 없는 앱 ${excluded.length}개는 결과에서 제외했습니다.`}
          description="공유받은 조회 조건은 내 앱 라이선스 범위 안에서만 실행됩니다."
        />
      )}
      <SavedQueryPanel currentCondition={condition} onApply={applySavedQuery} />
      <SearchFilter filters={filters} apps={accessibleApps} options={options} onSearch={applyFilters} />
      <FilterChips filters={filters} apps={accessibleApps} onChange={applyFilters} />
      <SummaryPanel summary={summary} loading={loadingSummary} />
      <EventTable
        data={events}
        loading={loadingEvents}
        sort={sort}
        onChange={(nextPage, nextSize, nextSort) => {
          setPage(nextPage);
          setSize(nextSize);
          setSort(nextSort);
        }}
        onFocus={(focus) =>
          applyFilters("appId" in focus ? { ...filters, appIds: [focus.appId] } : { ...filters, detectCodes: [focus.detectCode] })
        }
      />
    </div>
  );
}
