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

function nodeColor(d: d3.HierarchyPointNode<TreeNode>): string {
  let current: d3.HierarchyPointNode<TreeNode> | null = d;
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

interface MindMapProps {
  onNodeClick: (
    nodeType: string,
    entityId?: number,
    personName?: string
  ) => void;
}

export function MindMap({ onNodeClick }: MindMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [data, setData] = useState<TreeNode | null>(null);

  useEffect(() => {
    fetch("/api/entities")
      .then((res) => res.json())
      .then(setData);
  }, []);

  useEffect(() => {
    if (!data || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) / 2 - 120;

    // Clear previous render
    svg.selectAll("*").remove();

    const g = svg.append("g");

    // Tree layout: x = angle [0..2PI], y = distance from center
    const tree = d3
      .tree<TreeNode>()
      .size([2 * Math.PI, radius])
      .separation((a, b) => (a.parent === b.parent ? 1 : 2) / a.depth);

    const root = d3.hierarchy(data);
    tree(root);

    // --- Links ---
    const linkGenerator = d3
      .linkRadial<any, any>()
      .angle((d: any) => d.x)
      .radius((d: any) => d.y);

    g.append("g")
      .attr("fill", "none")
      .selectAll("path")
      .data(root.links())
      .join("path")
      .attr("d", linkGenerator as any)
      .attr("stroke", (d) =>
        nodeColor(d.target as d3.HierarchyPointNode<TreeNode>)
      )
      .attr("stroke-width", (d) =>
        (d.target as d3.HierarchyPointNode<TreeNode>).data.nodeType ===
        "category"
          ? 1.5
          : 1
      )
      .attr("stroke-opacity", (d) =>
        (d.target as d3.HierarchyPointNode<TreeNode>).data.nodeType ===
        "person"
          ? 0.3
          : 0.5
      );

    // --- Nodes ---
    const node = g
      .append("g")
      .selectAll<SVGGElement, d3.HierarchyPointNode<TreeNode>>("g")
      .data(root.descendants())
      .join("g")
      .attr("transform", (d) => {
        if (d.data.nodeType === "root") return "translate(0, 0)";
        const [x, y] = radialPoint(d.x, d.y);
        return `translate(${x},${y})`;
      })
      .style("cursor", (d) =>
        d.data.nodeType === "entity" || d.data.nodeType === "person"
          ? "pointer"
          : "default"
      );

    // Circles
    node
      .append("circle")
      .attr("r", (d) => nodeRadius(d.data.nodeType))
      .attr("fill", (d) =>
        d.data.nodeType === "category" ? nodeColor(d) : "#1e293b"
      )
      .attr("stroke", (d) => nodeColor(d))
      .attr("stroke-width", (d) => (d.data.nodeType === "root" ? 2 : 1.5))
      .attr("opacity", (d) => (d.data.nodeType === "person" ? 0.7 : 0.9));

    // Tooltips (native browser tooltip via SVG title element)
    node.append("title").text((d) => d.data.name);

    // Root label (centered, two lines)
    node
      .filter((d) => d.data.nodeType === "root")
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "-0.2em")
      .attr("fill", "#e0e0e0")
      .attr("font-size", "10px")
      .attr("font-weight", "600")
      .attr("pointer-events", "none")
      .text("Armenia");

    node
      .filter((d) => d.data.nodeType === "root")
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "1em")
      .attr("fill", "#e0e0e0")
      .attr("font-size", "10px")
      .attr("font-weight", "600")
      .attr("pointer-events", "none")
      .text("Innovation");

    // Non-root labels (positioned to the side of node)
    node
      .filter((d) => d.data.nodeType !== "root")
      .append("text")
      .attr("dy", "0.31em")
      .attr("x", (d) => {
        const r = nodeRadius(d.data.nodeType);
        return d.x < Math.PI ? r + 4 : -(r + 4);
      })
      .attr("text-anchor", (d) => (d.x < Math.PI ? "start" : "end"))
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

    // --- Hover glow on interactive nodes ---
    node
      .filter(
        (d) => d.data.nodeType === "entity" || d.data.nodeType === "person"
      )
      .on("mouseenter", function (_event, d) {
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

    // --- Click handler ---
    node.on("click", (event, d) => {
      event.stopPropagation();
      if (d.data.nodeType === "entity") {
        onNodeClick("entity", d.data.entityId);
      } else if (d.data.nodeType === "person") {
        onNodeClick("person", d.data.entityId, d.data.name);
      } else if (d.data.nodeType === "root") {
        svg
          .transition()
          .duration(750)
          .call(zoom.transform, d3.zoomIdentity.translate(cx, cy));
      }
    });

    // --- Zoom and Pan ---
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 5])
      .on("zoom", (event) => {
        g.attr("transform", event.transform.toString());
      });

    svg.call(zoom);
    // Center the tree initially
    svg.call(zoom.transform, d3.zoomIdentity.translate(cx, cy));
  }, [data, onNodeClick]);

  return (
    <svg
      ref={svgRef}
      className="w-full h-full"
      style={{ background: "#0f1117" }}
    />
  );
}
