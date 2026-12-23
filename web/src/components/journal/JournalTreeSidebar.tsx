import { ChevronDown, ChevronRight, FileText, ListTree, X } from "lucide";
import { Icon } from "../ui/Icon";
import { useMemo, useState } from "react";
import type { JournalTreeNode } from "@dnd-manager/shared";
import { EmptyState } from "../ui/EmptyState";
import { normalizeSearch } from "../../lib/text";

interface JournalTreeSidebarProps {
  title: string;
  nodes: JournalTreeNode[];
  selectedId: string | null;
  onSelect: (pageId: string) => void;
}

// Mantiene una sección si su título coincide, o si alguna descendiente
// coincide (en cuyo caso solo se conservan las descendientes que coinciden,
// a modo de "camino" hasta el resultado). Si la propia sección coincide, se
// conservan todas sus hijas tal cual para poder seguir navegando por ella.
function filterTree(nodes: JournalTreeNode[], query: string): JournalTreeNode[] {
  if (!query) return nodes;
  const result: JournalTreeNode[] = [];
  for (const node of nodes) {
    const selfMatch = normalizeSearch(node.title).includes(query);
    const filteredChildren = filterTree(node.children, query);
    if (selfMatch || filteredChildren.length > 0) {
      result.push({ ...node, children: selfMatch ? node.children : filteredChildren });
    }
  }
  return result;
}

export function JournalTreeSidebar({
  title,
  nodes,
  selectedId,
  onSelect,
}: JournalTreeSidebarProps) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const normalizedQuery = normalizeSearch(query.trim());
  const filteredNodes = useMemo(() => filterTree(nodes, normalizedQuery), [nodes, normalizedQuery]);

  return (
    <aside className="panel journal-index min-w-0">
      <button
        type="button"
        className="flex w-full items-center gap-2 p-4 text-sm font-medium md:hidden"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <Icon icon={ListTree} size={17} className="text-accent" /> Índice de páginas{" "}
        <Icon icon={ChevronDown} size={16} className="ml-auto" />
      </button>
      <div
        className={`max-h-[55vh] overflow-y-auto p-4 md:block md:max-h-[75vh] ${expanded ? "block" : "hidden"}`}
      >
        <h2 className="mb-3 truncate font-display text-base font-medium" title={title}>
          {title}
        </h2>

        {nodes.length > 0 && (
          <div className="relative mb-4">
            <label htmlFor="journal-tree-search" className="sr-only">
              Buscar sección
            </label>
            <input
              id="journal-tree-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar página…"
              className="field pr-8 text-sm [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-layer/60 hover:text-ink"
              >
                <Icon icon={X} size={12} />
              </button>
            )}
          </div>
        )}

        {nodes.length === 0 ? (
          <EmptyState title="Sin páginas todavía." />
        ) : filteredNodes.length === 0 ? (
          <p className="px-1.5 py-2 text-sm text-ink-muted">
            Sin resultados para «{query.trim()}».
          </p>
        ) : (
          <ul className="space-y-0.5">
            {filteredNodes.map((node) => (
              <TreeNode
                key={node.id}
                node={node}
                selectedId={selectedId}
                onSelect={(id) => {
                  onSelect(id);
                  setExpanded(false);
                }}
                depth={0}
              />
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

function TreeNode({
  node,
  selectedId,
  onSelect,
  depth,
}: {
  node: JournalTreeNode;
  selectedId: string | null;
  onSelect: (pageId: string) => void;
  depth: number;
}) {
  const [open, setOpen] = useState(true);
  const hasChildren = node.children.length > 0;
  const isSelected = node.id === selectedId;

  return (
    <li>
      <div
        className={`flex items-center gap-2 rounded-sm px-1.5 py-2 text-sm ${
          isSelected ? "bg-layer text-accent" : "text-ink hover:bg-layer/60"
        }`}
        style={{ paddingLeft: `${depth * 14 + 6}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="text-ink-muted hover:text-ink"
            aria-expanded={open}
            aria-label={open ? "Colapsar" : "Expandir"}
          >
            <Icon icon={open ? ChevronDown : ChevronRight} size={15} />
          </button>
        ) : (
          <Icon icon={FileText} size={14} className="opacity-70" />
        )}
        <button
          type="button"
          aria-current={isSelected ? "page" : undefined}
          onClick={() => onSelect(node.id)}
          className="flex-1 truncate text-left"
        >
          {node.title}
        </button>
      </div>
      {hasChildren && (
        <div
          className={`grid transition-[grid-template-rows] duration-150 ease-out ${
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          }`}
        >
          <ul inert={!open} className="overflow-hidden">
            {node.children.map((child) => (
              <TreeNode
                key={child.id}
                node={child}
                selectedId={selectedId}
                onSelect={onSelect}
                depth={depth + 1}
              />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
