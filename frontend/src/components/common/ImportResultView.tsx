import { Descriptions, Table } from "antd";

interface Props {
  items: { label: string; value: number }[];
  errors: { line: number; eventId?: string | null; message: string }[];
}

/** JSONL 가져오기 결과(건수 + 줄별 오류) 공통 표시. */
export default function ImportResultView({ items, errors }: Props) {
  return (
    <>
      <Descriptions size="small" bordered column={items.length} className="mb-16">
        {items.map((item) => (
          <Descriptions.Item key={item.label} label={item.label}>
            {item.value}
          </Descriptions.Item>
        ))}
      </Descriptions>
      {errors.length > 0 && (
        <Table
          size="small"
          rowKey={(row) => `${row.line}-${row.eventId ?? ""}`}
          dataSource={errors}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          columns={[
            { title: "줄", dataIndex: "line", width: 70 },
            { title: "이벤트 ID", dataIndex: "eventId", width: 140, render: (v?: string | null) => v ?? "-" },
            { title: "사유", dataIndex: "message" }
          ]}
        />
      )}
    </>
  );
}
