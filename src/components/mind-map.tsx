"use client";

import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import type { TreeNode } from "@/lib/types";

const CATEGORY_COLORS: Record<string, string> = {
  Startups: "#3b82f6",
  "VCs / Investment": "#8b5cf6",
  Accelerators: "#f59e0b",
  Government: "#ef4444",
  Academia: "#10b981",
  NGOs: "#ec4899",
};

function nodeRadius(type: string): number {
  switch (type) {
    case "root":
      return 32;
    case "category":
      return 22;
    case "entity":
      return 16;
    case "person":
      return 8;
    default:
      return 10;
  }
}

// Augmented hierarchy node with collapse support
type AugNode = d3.HierarchyPointNode<TreeNode> & {
  _children?: AugNode[];
};

function nodeColor(d: d3.HierarchyNode<TreeNode>): string {
  let current: d3.HierarchyNode<TreeNode> | null = d;
  while (current) {
    if (current.data.category && CATEGORY_COLORS[current.data.category]) {
      return CATEGORY_COLORS[current.data.category];
    }
    current = current.parent;
  }
  return "#3b82f6";
}

function radialPoint(angle: number, radius: number): [number, number] {
  return [
    radius * Math.cos(angle - Math.PI / 2),
    radius * Math.sin(angle - Math.PI / 2),
  ];
}

function isCollapsed(d: AugNode): boolean {
  return Array.isArray(d._children) && d._children.length > 0;
}

function toggleCollapse(d: AugNode): void {
  if (d.children) {
    d._children = d.children as AugNode[];
    (d as any).children = null;
  } else if (d._children) {
    d.children = d._children;
    d._children = undefined;
  }
}

function nodeKey(d: AugNode): string {
  if (d.data.nodeType === "root") return "root";
  if (d.data.nodeType === "category") return `cat-${d.data.category}`;
  if (d.data.nodeType === "entity") return `ent-${d.data.entityId}`;
  return `per-${d.data.personId}-${d.data.entityId}`;
}

interface MindMapProps {
  onNodeClick: (
    nodeType: string,
    entityId?: number,
    personName?: string
  ) => void;
  refreshKey?: number;
}

export function MindMap({ onNodeClick, refreshKey }: MindMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [data, setData] = useState<TreeNode | null>(null);

  useEffect(() => {
    fetch("/api/entities")
      .then((res) => res.json())
      .then(setData);
  }, [refreshKey]);

  useEffect(() => {
    if (!data || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) / 2 - 120;
    const duration = 400;

    svg.selectAll("*").remove();

    const g = svg.append("g");
    const linkGroup = g.append("g").attr("fill", "none");
    const nodeGroup = g.append("g");

    const treeLayout = d3
      .tree<TreeNode>()
      .size([2 * Math.PI, radius])
      .separation((a, b) => (a.parent === b.parent ? 1 : 2) / a.depth);

    const root = d3.hierarchy(data) as AugNode;

    const linkGen = d3
      .linkRadial<any, any>()
      .angle((d: any) => d.x)
      .radius((d: any) => d.y);

    function update(source: AugNode) {
      treeLayout(root as any);

      const nodes = root.descendants() as AugNode[];
      const links = root.links();

      // Animation origin: where entering/exiting nodes converge
      const srcX = source.x ?? 0;
      const srcY = source.y ?? 0;
      const srcPoint =
        source.data.nodeType === "root"
          ? [0, 0]
          : radialPoint(srcX, srcY);
      const collapsedAnchor = { x: srcX, y: srcY };

      // ── Links ──
      const link = linkGroup
        .selectAll<SVGPathElement, any>("path")
        .data(links, (d: any) => nodeKey(d.target));

      link
        .enter()
        .append("path")
        .attr(
          "d",
          linkGen({ source: collapsedAnchor, target: collapsedAnchor }) as string
        )
        .attr("stroke-opacity", 0)
        .merge(link)
        .transition()
        .duration(duration)
        .attr("d", linkGen as any)
        .attr("stroke", (d: any) => nodeColor(d.target))
        .attr("stroke-width", (d: any) =>
          d.target.data.nodeType === "category" ? 1.5 : 1
        )
        .attr("stroke-opacity", (d: any) =>
          d.target.data.nodeType === "person" ? 0.3 : 0.5
        );

      link
        .exit()
        .transition()
        .duration(duration)
        .attr(
          "d",
          linkGen({ source: collapsedAnchor, target: collapsedAnchor }) as string
        )
        .attr("stroke-opacity", 0)
        .remove();

      // ── Nodes ──
      const node = nodeGroup
        .selectAll<SVGGElement, AugNode>("g.node")
        .data(nodes, (d: any) => nodeKey(d));

      // Enter
      const nodeEnter = node
        .enter()
        .append("g")
        .attr("class", "node")
        .attr(
          "transform",
          `translate(${srcPoint[0]},${srcPoint[1]})`
        )
        .attr("opacity", 0);

      nodeEnter.append("circle");
      nodeEnter.append("title");
      nodeEnter.append("text").attr("class", "label");
      // Second line only for root
      nodeEnter
        .filter((d) => d.data.nodeType === "root")
        .append("text")
        .attr("class", "label2");

      // Merge enter + update
      const nodeAll = nodeEnter.merge(node);

      // Transition positions
      nodeAll
        .transition()
        .duration(duration)
        .attr("transform", (d) => {
          if (d.data.nodeType === "root") return "translate(0,0)";
          const [px, py] = radialPoint(d.x, d.y);
          return `translate(${px},${py})`;
        })
        .attr("opacity", 1);

      // Cursor
      nodeAll.style("cursor", (d) =>
        d.data.nodeType === "root" ? "default" : "pointer"
      );

      // Update circles
      nodeAll
        .select("circle")
        .attr("r", (d) => nodeRadius(d.data.nodeType))
        .attr("fill", (d) => {
          if (d.data.nodeType === "category")
            return isCollapsed(d) ? "#1e293b" : nodeColor(d);
          return "#1e293b";
        })
        .attr("stroke", (d) => nodeColor(d))
        .attr("stroke-width", (d) => {
          if (d.data.nodeType === "root") return 2;
          if (isCollapsed(d)) return 2.5;
          return 1.5;
        })
        .attr("stroke-dasharray", (d) =>
          isCollapsed(d) ? "4,2" : null
        )
        .attr("opacity", (d) =>
          d.data.nodeType === "person" ? 0.7 : 0.9
        );

      // Tooltips
      nodeAll.select("title").text((d) => {
        if (isCollapsed(d))
          return `${d.data.name} (click to expand)`;
        if (d.children && d.data.nodeType === "category")
          return `${d.data.name} (click to collapse)`;
        return d.data.name;
      });

      // Root labels
      nodeAll
        .filter((d) => d.data.nodeType === "root")
        .select(".label")
        .attr("text-anchor", "middle")
        .attr("dy", "-0.2em")
        .attr("fill", "#e0e0e0")
        .attr("font-size", "10px")
        .attr("font-weight", "600")
        .attr("pointer-events", "none")
        .text("Armenia");

      nodeAll
        .filter((d) => d.data.nodeType === "root")
        .select(".label2")
        .attr("text-anchor", "middle")
        .attr("dy", "1em")
        .attr("fill", "#e0e0e0")
        .attr("font-size", "10px")
        .attr("font-weight", "600")
        .attr("pointer-events", "none")
        .text("Innovation");

      // Non-root labels
      nodeAll
        .filter((d) => d.data.nodeType !== "root")
        .select(".label")
        .attr("dy", "0.31em")
        .attr("x", (d) => {
          const r = nodeRadius(d.data.nodeType);
          return d.x < Math.PI ? r + 4 : -(r + 4);
        })
        .attr("text-anchor", (d) =>
          d.x < Math.PI ? "start" : "end"
        )
        .attr("fill", (d) => {
          switch (d.data.nodeType) {
            case "category":
              return "#fff";
            case "person":
              return "#888";
            default:
              return "#e0e0e0";
          }
        })
        .attr("font-size", (d) => {
          switch (d.data.nodeType) {
            case "category":
              return "11px";
            case "entity":
              return "10px";
            case "person":
              return "8px";
            default:
              return "10px";
          }
        })
        .attr("font-weight", (d) =>
          d.data.nodeType === "category" ? "600" : "400"
        )
        .attr("pointer-events", "none")
        .text((d) => d.data.name);

      // Hover glow on interactive nodes
      nodeAll
        .on("mouseenter", function (_event, d) {
          if (d.data.nodeType === "root") return;
          d3.select(this)
            .select("circle")
            .transition()
            .duration(200)
            .attr("filter", `drop-shadow(0 0 8px ${nodeColor(d)})`);
        })
        .on("mouseleave", function () {
          d3.select(this)
            .select("circle")
            .transition()
            .duration(200)
            .attr("filter", null);
        });

      // Click handlers
      nodeAll.on("click", (event, d) => {
        event.stopPropagation();
        if (d.data.nodeType === "category") {
          toggleCollapse(d);
          update(d);
        } else if (d.data.nodeType === "entity") {
          onNodeClick("entity", d.data.entityId);
        } else if (d.data.nodeType === "person") {
          onNodeClick("person", d.data.entityId, d.data.name);
        } else if (d.data.nodeType === "root") {
          svg
            .transition()
            .duration(750)
            .call(
              zoom.transform,
              d3.zoomIdentity.translate(cx, cy)
            );
        }
      });

      // Exit
      node
        .exit()
        .transition()
        .duration(duration)
        .attr(
          "transform",
          `translate(${srcPoint[0]},${srcPoint[1]})`
        )
        .attr("opacity", 0)
        .remove();
    }

    // ── Zoom & Pan ──
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 5])
      .on("zoom", (event) => {
        g.attr("transform", event.transform.toString());
      });

    svg.call(zoom);
    svg.call(zoom.transform, d3.zoomIdentity.translate(cx, cy));

    // Initial render
    update(root);
  }, [data, onNodeClick]);

  return (
    <svg
      ref={svgRef}
      className="w-full h-full"
      style={{ background: "#0f1117" }}
    />
  );
}
