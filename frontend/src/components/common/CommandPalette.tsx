import { EnterOutlined, SearchOutlined } from "@ant-design/icons";
import { Input, Modal } from "antd";
import { useEffect, useMemo, useState, type ReactNode } from "react";

export interface CommandItem {
  key: string;
  label: string;
  icon: ReactNode;
  group: string;
  run(): void;
}

interface Props {
  open: boolean;
  items: CommandItem[];
  onClose(): void;
}

/** Ctrl/⌘ + K 로 여는 빠른 이동 메뉴. 방향키로 고르고 Enter 로 실행한다. */
export default function CommandPalette({ open, items, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)) : items;
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);

  useEffect(() => setActive(0), [query]);

  const run = (item: CommandItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const groups = [...new Set(filtered.map((item) => item.group))];

  return (
    <Modal open={open} onCancel={onClose} footer={null} closable={false} width={520} className="command-palette" destroyOnHidden>
      <Input
        autoFocus
        variant="borderless"
        size="large"
        prefix={<SearchOutlined />}
        placeholder="이동할 화면이나 동작을 검색하세요"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, filtered.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            run(filtered[active]);
          }
        }}
      />
      <div className="command-list">
        {filtered.length === 0 && <div className="command-empty">검색 결과가 없습니다.</div>}
        {groups.map((group) => (
          <div key={group}>
            <div className="command-group">{group}</div>
            {filtered
              .filter((item) => item.group === group)
              .map((item) => {
                const index = filtered.indexOf(item);
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={index === active ? "command-item active" : "command-item"}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => run(item)}
                  >
                    <span className="command-item-icon">{item.icon}</span>
                    <span className="command-item-label">{item.label}</span>
                    {index === active && <EnterOutlined className="command-item-enter" />}
                  </button>
                );
              })}
          </div>
        ))}
      </div>
      <div className="command-footer">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> 이동
        </span>
        <span>
          <kbd>Enter</kbd> 실행
        </span>
        <span>
          <kbd>Esc</kbd> 닫기
        </span>
      </div>
    </Modal>
  );
}
