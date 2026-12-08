/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CADLine, CADPoint, CADPolygon, CADPolyline, Point2D, SnapPoint, SnapType } from '../types/cad';

export function distance2D(p1: Point2D, p2: Point2D): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function midpoint2D(p1: Point2D, p2: Point2D): Point2D {
  return {
    x: (p1.x + p2.x) / 2,
    y: (p1.y + p2.y) / 2
  };
}

/**
 * Computes the geometric center (area centroid, falling back to bounding-box center)
 * for a closed polygon/polyline vertex ring.
 */
export function getClosedPolygonCenter(pts: Point2D[]): Point2D | null {
  if (!Array.isArray(pts) || pts.length < 3) return null;

  const last = pts[pts.length - 1];
  const first = pts[0];
  const unique =
    pts.length > 3 && distance2D(first, last) < 1e-4
      ? pts.slice(0, -1)
      : pts;
  const n = unique.length;
  if (n < 3) return null;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const p = unique[i];
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  let area2 = 0;
  let cxSum = 0;
  let cySum = 0;
  for (let i = 0; i < n; i++) {
    const p0 = unique[i];
    const p1 = unique[(i + 1) % n];
    const cross = p0.x * p1.y - p1.x * p0.y;
    area2 += cross;
    cxSum += (p0.x + p1.x) * cross;
    cySum += (p0.y + p1.y) * cross;
  }

  if (Math.abs(area2) > 1e-6) {
    const cx = cxSum / (3 * area2);
    const cy = cySum / (3 * area2);
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      return { x: cx, y: cy };
    }
  }

  return {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2
  };
}

/**
 * Returns the selectable/snappable center point and descriptive label for closed shapes
 * (circles, rectangles, ellipses, closed polylines) and DXF arcs.
 */
export function getPolylineCenter(pl: CADPolyline): { center: Point2D; label: string } | null {
  if (!pl || !Array.isArray(pl.points) || pl.points.length < 2) return null;

  const dxfType = String(pl.attributes?.DXF_TYPE || '').toUpperCase();
  if (!pl.isClosed && dxfType === 'ARC' && pl.points.length >= 4) {
    const origCx = Number(pl.attributes?.CIR_CX);
    const origCy = Number(pl.attributes?.CIR_CY);
    const r = Number(pl.attributes?.CIR_R);
    const sAng = Number(pl.attributes?.ARC_SANG);
    if (Number.isFinite(origCx) && Number.isFinite(origCy) && Number.isFinite(r) && r > 0 && Number.isFinite(sAng)) {
      const sRad = (sAng * Math.PI) / 180;
      const dx = pl.points[0].x - (origCx + Math.cos(sRad) * r);
      const dy = pl.points[0].y - (origCy + Math.sin(sRad) * r);
      const cx = origCx + dx;
      const cy = origCy + dy;
      const tol = Math.max(0.02, r * 0.02);
      if (pl.points.every(p => Math.abs(Math.hypot(p.x - cx, p.y - cy) - r) <= tol)) {
        return { center: { x: cx, y: cy }, label: '호 중심 (Center)' };
      }
    }
  }

  if (pl.points.length < 3) return null;
  const isClosedShape =
    !!pl.isClosed ||
    distance2D(pl.points[0], pl.points[pl.points.length - 1]) < 1e-4;
  if (!isClosedShape) return null;

  const center = getClosedPolygonCenter(pl.points);
  if (!center) return null;

  if (pl.id.startsWith('circle-') || dxfType === 'CIRCLE' || pl.name?.startsWith('원')) {
    return { center, label: '원 중심 (Center)' };
  }
  if (pl.id.startsWith('rect-') || pl.name?.startsWith('사각형')) {
    return { center, label: '사각 중심 (Center)' };
  }
  if (pl.id.startsWith('ellipse-') || pl.name?.startsWith('타원')) {
    return { center, label: '타원 중심 (Center)' };
  }
  return { center, label: '도형 중심 (Center)' };
}

export function getPolygonCenter(pg: CADPolygon): { center: Point2D; label: string } | null {
  if (!pg || !Array.isArray(pg.points) || pg.points.length < 3) return null;
  const center = getClosedPolygonCenter(pg.points);
  if (!center) return null;
  return { center, label: '도형 중심 (Center)' };
}

/**
 * Returns closest point on segment p1-p2 to point p, and the distance
 */
export function closestPointOnSegment(p: Point2D, p1: Point2D, p2: Point2D): { point: Point2D; distance: number; t: number } {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) {
    return { point: { ...p1 }, distance: distance2D(p, p1), t: 0 };
  }
  let t = ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const proj = {
    x: p1.x + t * dx,
    y: p1.y + t * dy
  };
  return { point: proj, distance: distance2D(p, proj), t };
}

/**
 * Line segment intersection test
 */
export function lineIntersection(
  p1: Point2D, p2: Point2D,
  p3: Point2D, p4: Point2D
): Point2D | null {
  const d = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  if (Math.abs(d) < 1e-9) return null;

  const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / d;
  const u = -((p1.x - p2.x) * (p1.y - p3.y) - (p1.y - p2.y) * (p1.x - p3.x)) / d;

  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return {
      x: p1.x + t * (p2.x - p1.x),
      y: p1.y + t * (p2.y - p1.y)
    };
  }
  return null;
}

export interface FindSnapOptions {
  worldCursor: Point2D;
  worldRadius: number; // Search radius in CAD world units (meters)
  points: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  polygons: CADPolygon[];
  texts?: import('../types/cad').CADText[];
  activePoints?: Point2D[]; // currently being drawn
  enabledSnapTypes?: Partial<Record<SnapType, boolean>>;
}

/**
 * Find highest priority snap point near cursor
 * Priority: Node / Vertex Point > Endpoint > Midpoint > Intersection > Nearest
 */
export function findSnapPoint(opts: FindSnapOptions): SnapPoint | null {
  const {
    worldCursor,
    worldRadius,
    points,
    lines,
    polylines,
    polygons,
    texts = [],
    activePoints = [],
    enabledSnapTypes = { node: true, endpoint: true, center: true, midpoint: true, intersection: true, nearest: true }
  } = opts;

  let bestSnap: SnapPoint | null = null;
  let minDistance = worldRadius;

  // 1. Survey Points & Nodes
  if (enabledSnapTypes.node !== false) {
    for (const pt of points) {
      if (Math.abs(pt.x - worldCursor.x) > minDistance || Math.abs(pt.y - worldCursor.y) > minDistance) continue;
      const d = distance2D(worldCursor, pt);
      if (d < minDistance) {
        minDistance = d;
        bestSnap = {
          point: { x: pt.x, y: pt.y, z: pt.z },
          type: 'node',
          sourceId: pt.id,
          label: pt.name ? `측점 [${pt.name}]` : '점 (Node)'
        };
      }
    }

    // Text anchor nodes (user requirement: "우리 도면은 텍스트가 노드점이 돼")
    for (const txt of texts) {
      if (Math.abs(txt.x - worldCursor.x) > minDistance || Math.abs(txt.y - worldCursor.y) > minDistance) continue;
      const d = distance2D(worldCursor, { x: txt.x, y: txt.y });
      if (d < minDistance) {
        minDistance = d;
        bestSnap = {
          point: { x: txt.x, y: txt.y },
          type: 'node',
          sourceId: txt.id,
          label: txt.text ? `측점/텍스트 [${txt.text}]` : '텍스트 노드'
        };
      }
    }
  }

  // Active polyline points (e.g. closing polygon back to first vertex)
  if (activePoints.length > 0) {
    for (let i = 0; i < activePoints.length; i++) {
      const pt = activePoints[i];
      if (Math.abs(pt.x - worldCursor.x) > minDistance || Math.abs(pt.y - worldCursor.y) > minDistance) continue;
      const d = distance2D(worldCursor, pt);
      if (d < minDistance) {
        minDistance = d;
        bestSnap = {
          point: { x: pt.x, y: pt.y },
          type: 'endpoint',
          label: i === 0 ? '시작점 (폐합)' : `버텍스 #${i + 1}`
        };
      }
    }
  }

  // 2. Endpoints & Vertices of lines & polylines
  if (enabledSnapTypes.endpoint !== false) {
    for (const line of lines) {
      if (Math.abs(line.start.x - worldCursor.x) <= minDistance && Math.abs(line.start.y - worldCursor.y) <= minDistance) {
        const d1 = distance2D(worldCursor, line.start);
        if (d1 < minDistance) {
          minDistance = d1;
          bestSnap = { point: { ...line.start }, type: 'endpoint', label: '선 끝점' };
        }
      }
      if (Math.abs(line.end.x - worldCursor.x) <= minDistance && Math.abs(line.end.y - worldCursor.y) <= minDistance) {
        const d2 = distance2D(worldCursor, line.end);
        if (d2 < minDistance) {
          minDistance = d2;
          bestSnap = { point: { ...line.end }, type: 'endpoint', label: '선 끝점' };
        }
      }
    }

    // Check ALL vertices of polylines
    for (const pl of polylines) {
      for (let i = 0; i < pl.points.length; i++) {
        const pt = pl.points[i];
        if (Math.abs(pt.x - worldCursor.x) <= minDistance && Math.abs(pt.y - worldCursor.y) <= minDistance) {
          const d = distance2D(worldCursor, pt);
          if (d < minDistance) {
            minDistance = d;
            const isEnd = i === 0 || i === pl.points.length - 1;
            bestSnap = {
              point: { ...pt },
              type: 'endpoint',
              label: isEnd ? (i === 0 ? '선 시작점' : '선 끝점') : `선 굴절점 #${i + 1}`
            };
          }
        }
      }
    }

    for (const poly of polygons) {
      for (let i = 0; i < poly.points.length; i++) {
        const pt = poly.points[i];
        if (Math.abs(pt.x - worldCursor.x) > minDistance || Math.abs(pt.y - worldCursor.y) > minDistance) continue;
        const d = distance2D(worldCursor, pt);
        if (d < minDistance) {
          minDistance = d;
          bestSnap = { point: { ...pt }, type: 'endpoint', label: `꼭짓점 #${i + 1}` };
        }
      }
    }
  }

  // 2.5 Center points of circles, rectangles, ellipses, arcs, and closed polygons
  if (enabledSnapTypes.center !== false) {
    for (const pl of polylines) {
      const info = getPolylineCenter(pl);
      if (!info) continue;
      if (Math.abs(info.center.x - worldCursor.x) > minDistance || Math.abs(info.center.y - worldCursor.y) > minDistance) continue;
      const d = distance2D(worldCursor, info.center);
      if (d < minDistance) {
        minDistance = d;
        bestSnap = {
          point: info.center,
          type: 'center',
          sourceId: pl.id,
          label: info.label
        };
      }
    }

    for (const poly of polygons) {
      const info = getPolygonCenter(poly);
      if (!info) continue;
      if (Math.abs(info.center.x - worldCursor.x) > minDistance || Math.abs(info.center.y - worldCursor.y) > minDistance) continue;
      const d = distance2D(worldCursor, info.center);
      if (d < minDistance) {
        minDistance = d;
        bestSnap = {
          point: info.center,
          type: 'center',
          sourceId: poly.id,
          label: info.label
        };
      }
    }
  }

  // 3. Intersections between nearby lines / polylines / polygons
  if (enabledSnapTypes.intersection !== false) {
    const segs: { p1: Point2D; p2: Point2D; ownerId: string }[] = [];
    for (const line of lines) {
      const lMinX = Math.min(line.start.x, line.end.x) - minDistance;
      const lMaxX = Math.max(line.start.x, line.end.x) + minDistance;
      const lMinY = Math.min(line.start.y, line.end.y) - minDistance;
      const lMaxY = Math.max(line.start.y, line.end.y) + minDistance;
      if (worldCursor.x < lMinX || worldCursor.x > lMaxX || worldCursor.y < lMinY || worldCursor.y > lMaxY) continue;
      segs.push({ p1: line.start, p2: line.end, ownerId: line.id });
    }
    for (const pl of polylines) {
      const pts = pl.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i];
        const p2 = pts[i + 1];
        if (
          worldCursor.x < Math.min(p1.x, p2.x) - minDistance ||
          worldCursor.x > Math.max(p1.x, p2.x) + minDistance ||
          worldCursor.y < Math.min(p1.y, p2.y) - minDistance ||
          worldCursor.y > Math.max(p1.y, p2.y) + minDistance
        ) continue;
        segs.push({ p1, p2, ownerId: pl.id });
      }
      if (pl.isClosed && pts.length >= 2) {
        const p1 = pts[pts.length - 1];
        const p2 = pts[0];
        if (
          (p1.x !== p2.x || p1.y !== p2.y) &&
          worldCursor.x >= Math.min(p1.x, p2.x) - minDistance &&
          worldCursor.x <= Math.max(p1.x, p2.x) + minDistance &&
          worldCursor.y >= Math.min(p1.y, p2.y) - minDistance &&
          worldCursor.y <= Math.max(p1.y, p2.y) + minDistance
        ) {
          segs.push({ p1, p2, ownerId: pl.id });
        }
      }
    }
    for (const pg of polygons) {
      const pts = pg.points;
      for (let i = 0; i < pts.length; i++) {
        const p1 = pts[i];
        const p2 = pts[(i + 1) % pts.length];
        if (
          worldCursor.x < Math.min(p1.x, p2.x) - minDistance ||
          worldCursor.x > Math.max(p1.x, p2.x) + minDistance ||
          worldCursor.y < Math.min(p1.y, p2.y) - minDistance ||
          worldCursor.y > Math.max(p1.y, p2.y) + minDistance
        ) continue;
        segs.push({ p1, p2, ownerId: pg.id });
      }
    }

    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        if (segs[i].ownerId === segs[j].ownerId) continue;
        const hit = lineIntersection(segs[i].p1, segs[i].p2, segs[j].p1, segs[j].p2);
        if (hit) {
          const d = distance2D(worldCursor, hit);
          if (d < minDistance) {
            minDistance = d;
            bestSnap = { point: hit, type: 'intersection', label: '교차점 (Intersection)' };
          }
        }
      }
    }
  }

  // 4. Midpoints
  if (enabledSnapTypes.midpoint !== false) {
    for (const line of lines) {
      const mid = midpoint2D(line.start, line.end);
      if (Math.abs(mid.x - worldCursor.x) > minDistance || Math.abs(mid.y - worldCursor.y) > minDistance) continue;
      const d = distance2D(worldCursor, mid);
      if (d < minDistance) {
        minDistance = d;
        bestSnap = { point: mid, type: 'midpoint', label: '중간점 (Midpoint)' };
      }
    }

    for (const pl of polylines) {
      for (let i = 0; i < pl.points.length - 1; i++) {
        const p1 = pl.points[i];
        const p2 = pl.points[i + 1];
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        if (Math.abs(midX - worldCursor.x) > minDistance || Math.abs(midY - worldCursor.y) > minDistance) continue;
        const mid = { x: midX, y: midY };
        const d = distance2D(worldCursor, mid);
        if (d < minDistance) {
          minDistance = d;
          bestSnap = { point: mid, type: 'midpoint', label: '중간점 (Midpoint)' };
        }
      }
      if (pl.isClosed && pl.points.length >= 2) {
        const p1 = pl.points[pl.points.length - 1];
        const p2 = pl.points[0];
        if (p1.x !== p2.x || p1.y !== p2.y) {
          const midX = (p1.x + p2.x) / 2;
          const midY = (p1.y + p2.y) / 2;
          if (Math.abs(midX - worldCursor.x) <= minDistance && Math.abs(midY - worldCursor.y) <= minDistance) {
            const mid = { x: midX, y: midY };
            const d = distance2D(worldCursor, mid);
            if (d < minDistance) {
              minDistance = d;
              bestSnap = { point: mid, type: 'midpoint', label: '중간점 (Midpoint)' };
            }
          }
        }
      }
    }
  }

  // 5. Nearest along segments (lines & polylines within bounding box)
  if (!bestSnap && enabledSnapTypes.nearest !== false) {
    for (const line of lines) {
      const minX = Math.min(line.start.x, line.end.x) - minDistance;
      const maxX = Math.max(line.start.x, line.end.x) + minDistance;
      const minY = Math.min(line.start.y, line.end.y) - minDistance;
      const maxY = Math.max(line.start.y, line.end.y) + minDistance;
      if (worldCursor.x < minX || worldCursor.x > maxX || worldCursor.y < minY || worldCursor.y > maxY) continue;

      const { point, distance } = closestPointOnSegment(worldCursor, line.start, line.end);
      if (distance < minDistance) {
        minDistance = distance;
        bestSnap = { point, type: 'nearest', label: '선 상의 점 (Nearest)' };
      }
    }

    for (const pl of polylines) {
      const pts = pl.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i];
        const p2 = pts[i + 1];
        if (
          worldCursor.x < Math.min(p1.x, p2.x) - minDistance ||
          worldCursor.x > Math.max(p1.x, p2.x) + minDistance ||
          worldCursor.y < Math.min(p1.y, p2.y) - minDistance ||
          worldCursor.y > Math.max(p1.y, p2.y) + minDistance
        ) continue;
        const { point, distance } = closestPointOnSegment(worldCursor, p1, p2);
        if (distance < minDistance) {
          minDistance = distance;
          bestSnap = { point, type: 'nearest', label: '선 상의 점 (Nearest)' };
        }
      }
      if (pl.isClosed && pts.length >= 2) {
        const p1 = pts[pts.length - 1];
        const p2 = pts[0];
        if (p1.x !== p2.x || p1.y !== p2.y) {
          const { point, distance } = closestPointOnSegment(worldCursor, p1, p2);
          if (distance < minDistance) {
            minDistance = distance;
            bestSnap = { point, type: 'nearest', label: '선 상의 점 (Nearest)' };
          }
        }
      }
    }
  }

  return bestSnap;
}

export interface BoundingBox2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function isPointInBox(p: Point2D, box: BoundingBox2D): boolean {
  return p.x >= box.minX && p.x <= box.maxX && p.y >= box.minY && p.y <= box.maxY;
}

export function isLineInOrIntersectBox(p1: Point2D, p2: Point2D, box: BoundingBox2D): boolean {
  // If either point is inside the box
  if (isPointInBox(p1, box) || isPointInBox(p2, box)) return true;

  // Box bounds check
  const lineMinX = Math.min(p1.x, p2.x);
  const lineMaxX = Math.max(p1.x, p2.x);
  const lineMinY = Math.min(p1.y, p2.y);
  const lineMaxY = Math.max(p1.y, p2.y);
  if (lineMaxX < box.minX || lineMinX > box.maxX || lineMaxY < box.minY || lineMinY > box.maxY) {
    return false;
  }

  // Check 4 edges of the box
  const tl: Point2D = { x: box.minX, y: box.maxY };
  const tr: Point2D = { x: box.maxX, y: box.maxY };
  const bl: Point2D = { x: box.minX, y: box.minY };
  const br: Point2D = { x: box.maxX, y: box.minY };

  if (lineIntersection(p1, p2, tl, tr)) return true;
  if (lineIntersection(p1, p2, tr, br)) return true;
  if (lineIntersection(p1, p2, br, bl)) return true;
  if (lineIntersection(p1, p2, bl, tl)) return true;

  return false;
}

export function isPolylineInOrIntersectBox(pts: Point2D[], box: BoundingBox2D, isClosed?: boolean): boolean {
  for (let i = 0; i < pts.length; i++) {
    if (isPointInBox(pts[i], box)) return true;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    if (isLineInOrIntersectBox(pts[i], pts[i + 1], box)) return true;
  }
  if (isClosed && pts.length >= 2) {
    if (isLineInOrIntersectBox(pts[pts.length - 1], pts[0], box)) return true;
  }
  return false;
}
